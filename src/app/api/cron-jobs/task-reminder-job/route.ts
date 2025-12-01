import { db } from "@/db/db";
import { tasks, user, notifications } from "@/db/schema";
import TaskReminderEmail from "@/emails/task-reminder";
import { sendEmail } from "@/lib/email";
import { notifyFewDaysToOverDue } from "@/lib/services/notifications/task-notifications";
import { and, lt, gt, not, isNull, eq, gte, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { headers } from "next/headers";
import { env } from "@/env";
import { NotificationEntityType } from "@/constants/notification-entity-type";
import { NOTIFICATION_CONFIG } from "@/config/notification-config";

export async function GET(request: Request) {
  const headersList = await headers();
  const authHeader = headersList.get("authorization");
  const cronSecret = env.CRON_SECRET;

  if (!cronSecret) {
    return new Response("Cron secret not configured", { status: 500 });
  }

  if (authHeader !== `Bearer ${cronSecret}`) {
    return new Response("Unauthorized", { status: 401 });
  }

  const now = new Date().toISOString();
  const threeDaysFromNow = new Date(
    Date.now() +
      NOTIFICATION_CONFIG.CRON.REMINDER_DAYS_BEFORE_DUE * 24 * 60 * 60 * 1000
  ).toISOString();

  const assignedToUser = alias(user, "user2");
  const almostDueTasks = await db
    .select({
      taskId: tasks.id,
      title: tasks.title,
      assignedTo: tasks.assignedTo,
      assignedById: tasks.assignedBy,
      assignedByFirstName: user.firstName,
      assignedByLastName: user.lastName,
      assignedToFirstName: assignedToUser.firstName,
      assignedToLastName: assignedToUser.lastName,
      assignedToEmail: assignedToUser.email,
      dueDate: tasks.dueDate,
    })
    .from(tasks)
    .leftJoin(user, eq(tasks.assignedBy, user.id))
    .leftJoin(assignedToUser, eq(tasks.assignedTo, assignedToUser.id))
    .where(
      and(
        lt(tasks.dueDate, threeDaysFromNow),
        gt(tasks.dueDate, now),
        not(eq(tasks.status, "completed")),
        not(isNull(tasks.dueDate))
      )
    );

  for (const task of almostDueTasks) {
    try {
      const todayUTC = new Date();
      todayUTC.setUTCHours(0, 0, 0, 0);
      const todayUTCString = todayUTC.toISOString();

      const existingNotifications = await db
        .select({
          id: notifications.id,
          createdAt: notifications.createdAt,
        })
        .from(notifications)
        .where(
          and(
            eq(notifications.entityType, NotificationEntityType.TASK_DUE_SOON),
            eq(notifications.entityId, task.taskId),
            eq(notifications.userId, task.assignedTo ?? "")
          )
        );

      if (
        existingNotifications.length >=
        NOTIFICATION_CONFIG.CRON.MAX_REMINDER_NOTIFICATIONS
      ) {
        continue;
      }

      const hasReminderToday = existingNotifications.some((notif) => {
        return notif.createdAt >= todayUTCString;
      });

      if (hasReminderToday) {
        continue;
      }

      const assignedByName = `${task.assignedByFirstName} ${task.assignedByLastName}`;

      await notifyFewDaysToOverDue({
        userId: task.assignedTo ?? "",
        taskId: task.taskId,
        taskTitle: task.title,
        assignedById: task.assignedById,
        assignedByName,
        dueDate: task.dueDate ?? "",
      });

      try {
        await sendEmail({
          to: task.assignedToEmail ?? "",
          subject: `Reminder: Task "${task.title}" is due soon`,
          template: TaskReminderEmail({
            username: `${task.assignedToFirstName} ${task.assignedToLastName}`,
            taskTitle: task.title,
            taskLink: `${env.NEXT_PUBLIC_PORTAL_URL}/taskboard?id=${task.taskId}`,
            dueDate: task.dueDate ?? "",
          }),
        });
      } catch (emailError) {
        console.error(
          `Failed to send reminder email for task ${task.taskId}:`,
          emailError
        );
      }
    } catch (error) {
      console.error(
        `Failed to process reminder for task ${task.taskId}:`,
        error
      );
    }
  }

  return new Response(
    `Processed ${almostDueTasks.length} almost overdue tasks.`
  );
}
