import { db } from "@/db/db";
import { tasks, user } from "@/db/schema";
import TaskReminderEmail from "@/emails/task-reminder";
import { sendEmail } from "@/lib/email";
import { notifyFewDaysToOverDue } from "@/lib/services/notifications/task-notifications";
import { and, lt, gt, not, isNull, eq } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { headers } from "next/headers";

export async function GET(request: Request) {
  // Authorization check - verify cron secret
  const headersList = await headers();
  const authHeader = headersList.get("authorization");
  const cronSecret = process.env.CRON_SECRET;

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
    const assignedByName = `${task.assignedByFirstName} ${task.assignedByLastName}`;

    await notifyFewDaysToOverDue({
      userId: task.assignedTo ?? "",
      taskId: task.taskId,
      taskTitle: task.title,
      assignedById: task.assignedById,
      assignedByName,
      dueDate: task.dueDate ?? "",
    });

    sendEmail({
      to: task.assignedToEmail ?? "",
      subject: `Reminder: Task "${task.title}" is due soon`,
      template: TaskReminderEmail({
        username: `${task.assignedToFirstName} ${task.assignedToLastName}`,
        taskTitle: task.title,
        taskLink: `${process.env.NEXT_PUBLIC_PORTAL_URL}/taskboard?id=${task.taskId}`,
        dueDate: task.dueDate ?? "",
      }),
    });
  }

  return new Response(
    `Processed ${almostDueTasks.length} almost overdue tasks.`
  );
}
