import { NotificationEntityType } from "@/constants/notification-entity-type";
import { createNotification } from "../notification-service";

/**
 * Integration utilities for task-related notifications
 */

/**
 * Notify user when a task is assigned to them
 */
export async function notifyTaskOverDue(params: {
  userId: string;
  taskId: string;
  taskTitle: string;
  assignedById: string;
  assignedByName: string;
  dueDate: string;
}) {
  const { userId, taskId, taskTitle, assignedById, assignedByName, dueDate } =
    params;

  const selfAssigned = userId === assignedById;
  const formattedDueDate = new Date(dueDate).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });

  const title = `Task overdue: ${taskTitle}`;
  const message = selfAssigned
    ? `You've got a self-assigned task "${taskTitle}" that was due on ${formattedDueDate}.`
    : `${assignedByName} assigned you "${taskTitle}", which was due on ${formattedDueDate}.`;

  const result = await createNotification({
    userId,
    entityType: NotificationEntityType.TASK_OVERDUE,
    entityId: taskId,
    actorId: assignedById,
    title,
    message,
    metadata: {
      taskId,
      taskTitle,
      dueDate,
    },
  });

  return result.success ? result.data : null;
}

export async function notifyFewDaysToOverDue(params: {
  userId: string;
  taskId: string;
  taskTitle: string;
  assignedById: string;
  assignedByName: string;
  dueDate: string;
}) {
  const { userId, taskId, taskTitle, assignedById, assignedByName, dueDate } =
    params;

  const selfAssigned = userId === assignedById;
  const formattedDueDate = new Date(dueDate).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });

  const title = `Task due soon: ${taskTitle}`;
  const message = selfAssigned
    ? `You've got a self-assigned task "${taskTitle}" due on ${formattedDueDate}.`
    : `${assignedByName} assigned you "${taskTitle}", which is due on ${formattedDueDate}.`;

  const result = await createNotification({
    userId,
    entityType: NotificationEntityType.TASK_DUE_SOON,
    entityId: taskId,
    actorId: assignedById,
    title,
    message,
    metadata: {
      taskId,
      taskTitle,
      dueDate,
    },
  });

  return result.success ? result.data : null;
}
