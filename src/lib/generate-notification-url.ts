import { NotificationEntityType } from "@/constants/notification-entity-type";

export function generateNotificationUrl(params: {
  entityType: string;
  entityId: string;
}) {
  const { entityType, entityId } = params;

  let url = "";

  switch (entityType) {
    case NotificationEntityType.TASK_OVERDUE:
      url = `/tasksboard?id=${entityId}`;
      break;
    case NotificationEntityType.TASK_DUE_SOON:
      url = `/taskboard?id=${entityId}`;
      break;
    case NotificationEntityType.ADMIN_COLLEGE_COMMENT_MENTION:
      url = `/admin/universities/${entityId}`;
      break;
    default:
      url = "/";
      break;
  }

  return url;
}
