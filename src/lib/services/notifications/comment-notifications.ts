import { NotificationEntityType } from "@/constants/notification-entity-type";
import {
  createNotification,
  createBulkNotifications,
} from "../notification-service";

export async function notifyCommentMention(params: {
  mentionedUserIds: string[];
  commentId: string;
  authorId: string;
  authorName: string;
  entityId: string;
  entityName: string;
  entityType: NotificationEntityType;
}) {
  const {
    mentionedUserIds,
    commentId,
    authorId,
    authorName,
    entityId,
    entityName,
    entityType,
  } = params;

  return await createBulkNotifications(mentionedUserIds, {
    entityType,
    entityId,
    actorId: authorId,
    title: `${authorName} mentioned you in a comment`,
    message: `You were mentioned in a comment on "${entityName}"`,
    metadata: {
      entityId,
      entityName,
      entityType,
      commentId,
    },
  });
}
