import { NotificationEntityType } from "@/constants/notification-entity-type";

interface NotificationUrlParams {
  entityType: string;
  entityId: string | null;
  metadata?: Record<string, unknown> | null;
}

export function generateNotificationUrl(params: NotificationUrlParams) {
  const { entityType, entityId, metadata } = params;

  let url = "";

  switch (entityType) {
    case NotificationEntityType.TASK_OVERDUE:
      url = `/taskboard?id=${entityId}`;
      break;
    case NotificationEntityType.TASK_DUE_SOON:
      url = `/taskboard?id=${entityId}`;
      break;
    case NotificationEntityType.ADMIN_COLLEGE_COMMENT_MENTION:
      // Use universityId from metadata for navigation
      const universityId = metadata?.universityId as string | undefined;
      url = universityId
        ? `/admin/universities/${universityId}?notification-redirect=true`
        : "/";
      break;
    default:
      url = "/";
      break;
  }

  return url;
}
