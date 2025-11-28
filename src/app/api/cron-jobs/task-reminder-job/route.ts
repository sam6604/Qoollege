import { db } from "@/db/db";
import { tasks, user } from "@/db/schema";
import { notifyFewDaysToOverDue } from "@/lib/services/notifications/task-notifications";
import { and, lt, eq, isNull, not, gt } from "drizzle-orm";

export async function GET() {
  const now = new Date().toISOString();

  const threeDaysFromNow = new Date(
    Date.now() + 3 * 24 * 60 * 60 * 1000
  ).toISOString();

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
        lt(tasks.dueDate, threeDaysFromNow),
        gt(tasks.dueDate, now),
        not(eq(tasks.status, "completed")),
        not(isNull(tasks.dueDate))
      )
    );

  for (const task of overDueTasks) {
    const assignedByName = `${task.assignedByFirstName} ${task.assignedByLastName}`;
    const response = await notifyFewDaysToOverDue({
      userId: task.assignedTo ?? "",
      taskId: task.taskId,
      taskTitle: task.title,
      assignedById: task.assignedById,
      assignedByName,
      dueDate: task.dueDate ?? "",
    });
  }

  return new Response(`Processed ${overDueTasks.length} almost overdue tasks.`);
}
