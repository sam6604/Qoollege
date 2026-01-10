import { NotificationEntityType } from "@/constants/notification-entity-type";
import {
  createNotification,
  createBulkNotifications,
} from "../notification-service";

export async function notifyCommentMention(params: {
  mentionedUserIds: string[];
  authorId: string;
  authorName: string;
  universityId: string;
  universitySlug: string;
  universityName: string;
  entityId: string; // commentId
  entityType: NotificationEntityType;
}) {
  const {
    mentionedUserIds,
    authorId,
    authorName,
    entityId,
    universityId,
    universitySlug,
    universityName,
    entityType,
  } = params;

  return await createBulkNotifications(mentionedUserIds, {
    entityType,
    entityId,
    actorId: authorId,
    title: `${authorName} mentioned you in a comment`,
    message: `You were mentioned in a comment on "${universityName}"`,
    metadata: {
      universityId,
      universitySlug,
      universityName,
      entityType,
      entityId,
    },
  });
}
