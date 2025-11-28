import { db } from "@/db/db";
import { tasks, user } from "@/db/schema";
import { notifyTaskOverDue } from "@/lib/services/notifications/task-notifications";
import { and, lt, eq, isNull, not } from "drizzle-orm";

export async function GET() {
  const now = new Date().toISOString();

  const overDueTasks = await db
    .select({
      taskId: tasks.id,
      title: tasks.title,
      assignedTo: tasks.assignedTo,
      assignedById: tasks.assignedBy,
      assignedByFirstName: user.firstName,
      assignedByLastName: user.lastName,
      dueDate: tasks.dueDate,
    })
    .from(tasks)
    .leftJoin(user, eq(tasks.assignedBy, user.id))
    .where(
      and(
        lt(tasks.dueDate, now),
        eq(tasks.status, "pending"),
        not(isNull(tasks.dueDate))
      )
    );

  for (const task of overDueTasks) {
    const assignedByName = `${task.assignedByFirstName} ${task.assignedByLastName}`;
    const response = await notifyTaskOverDue({
      userId: task.assignedTo ?? "",
      taskId: task.taskId,
      taskTitle: task.title,
      assignedById: task.assignedById,
      assignedByName,
      dueDate: task.dueDate ?? "",
    });

    console.log(
      `Task overdue notification for user ${task.assignedTo}: Task "${task.title}" is overdue. Assigned by ${assignedByName}`
    );
  }

  return new Response(`Processed ${overDueTasks.length} overdue tasks.`);
}
