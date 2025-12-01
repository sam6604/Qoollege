import { db } from "@/db/db";
import { tasks, user, notifications } from "@/db/schema";
import TaskReminderEmail from "@/emails/task-reminder";
import { sendEmail } from "@/lib/email";
import { notifyFewDaysToOverDue } from "@/lib/services/notifications/task-notifications";
import { and, lt, gt, not, isNull, eq } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { headers } from "next/headers";
import { env } from "@/env";
import { NotificationEntityType } from "@/constants/notification-entity-type";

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
    Date.now() + 3 * 24 * 60 * 60 * 1000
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
      // Check how many reminders we've already sent for this task to this user
      const existingNotifications = await db
        .select()
        .from(notifications)
        .where(
          and(
            eq(notifications.entityType, NotificationEntityType.TASK_DUE_SOON),
            eq(notifications.entityId, task.taskId),
            eq(notifications.userId, task.assignedTo ?? "")
          )
        );

      // Allow up to 3 reminders (one per day for 3 days)
      if (existingNotifications.length >= 3) {
        continue; // skip this task, already sent 3 reminders
      }

      // Check if we've already sent a reminder today (prevent duplicate reminders on same day)
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const hasReminderToday = existingNotifications.some((notif) => {
        const notifDate = new Date(notif.createdAt);
        notifDate.setHours(0, 0, 0, 0);
        return notifDate.getTime() === today.getTime();
      });

      if (hasReminderToday) {
        continue; // skip this task, already sent reminder today
      }

      const assignedByName = `${task.assignedByFirstName} ${task.assignedByLastName}`;

      // Create notification
      await notifyFewDaysToOverDue({
        userId: task.assignedTo ?? "",
        taskId: task.taskId,
        taskTitle: task.title,
        assignedById: task.assignedById,
        assignedByName,
        dueDate: task.dueDate ?? "",
      });

      // Send email with error handling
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
        // Email failure shouldn't prevent notification from being created
      }
    } catch (error) {
      console.error(
        `Failed to process reminder for task ${task.taskId}:`,
        error
      );
      // Continue processing other tasks
    }
  }

  return new Response(
    `Processed ${almostDueTasks.length} almost overdue tasks.`
  );
}
