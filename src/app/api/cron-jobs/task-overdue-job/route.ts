import { NotificationEntityType } from "@/constants/notification-entity-type";
import { db } from "@/db/db";
import {
  notificationEntityType,
  notifications,
  tasks,
  user,
} from "@/db/schema";
import OverdueTaskEmail from "@/emails/over-due-task";
import { sendEmail } from "@/lib/email";
import { notifyTaskOverDue } from "@/lib/services/notifications/task-notifications";
import { and, lt, eq, isNull, not } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { headers } from "next/headers";
import { env } from "@/env";

export async function GET() {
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

  const assignedToUser = alias(user, "user2");

  const overDueTasks = await db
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
        lt(tasks.dueDate, now),
        not(eq(tasks.status, "completed")),
        not(isNull(tasks.dueDate))
      )
    );
  for (const task of overDueTasks) {
    try {
      const isNotified = await db
        .select()
        .from(notifications)
        .where(
          and(
            eq(notifications.entityType, NotificationEntityType.TASK_OVERDUE),
            eq(notifications.entityId, task.taskId),
            eq(notifications.userId, task.assignedTo ?? "")
          )
        )
        .limit(1);

      if (isNotified.length > 0) {
        continue; // skip this task, already notified
      }

      const assignedByName = `${task.assignedByFirstName} ${task.assignedByLastName}`;

      // Create notification (atomic operation)
      await notifyTaskOverDue({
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
          subject: `Reminder: Task "${task.title}" is overdue`,
          template: OverdueTaskEmail({
            username: `${task.assignedToFirstName} ${task.assignedToLastName}`,
            taskTitle: task.title,
            taskLink: `${env.NEXT_PUBLIC_PORTAL_URL}/taskboard?id=${task.taskId}`,
            dueDate: task.dueDate ?? "",
          }),
        });
      } catch (emailError) {
        console.error(
          `Failed to send overdue email for task ${task.taskId}:`,
          emailError
        );
        // Email failure shouldn't prevent notification from being created
      }
    } catch (error) {
      console.error(`Failed to process overdue task ${task.taskId}:`, error);
      // Continue processing other tasks
    }
  }

  return new Response(`Processed ${overDueTasks.length} overdue tasks.`);
}
