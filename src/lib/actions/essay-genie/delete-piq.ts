"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq } from "drizzle-orm";
import { withErrorHandling, getUserRoles } from './server-utils';
import { hasRequiredPermissions } from './utils';
import { DeletePIQResponse } from './types';

export async function deletePiqAction(piq_id: string) {
  return await withErrorHandling(async (): Promise<DeletePIQResponse> => {
    // 1. Authenticate user
    const headersList = await headers();
    const session = await auth.api.getSession({ headers: headersList });

    if (!session) {
      throw new Error("Unauthorized - Please sign in again");
    }

    const currentUser = session.user;

    // 2. Check permissions - only staff/superuser can delete PIQs
    const userRoles = await getUserRoles(currentUser.id);
    const hasPermission = hasRequiredPermissions(userRoles, ['SUPERUSER', 'STAFF']);

    if (!hasPermission) {
      throw new Error("Not authorized to delete PIQs");
    }

    // 3. Find the PIQ
    const piq = await db.select().from(schema.piqs)
      .where(eq(schema.piqs.id, piq_id))
      .limit(1);

    if (!piq.length) {
      throw new Error("PIQ not found");
    }

    const piqData = piq[0];

    // 4. Get all submissions for this PIQ
    const submissions = await db.select().from(schema.piqSubmissions)
      .where(eq(schema.piqSubmissions.piqId, piq_id));

    const deletedCount = {
      submissions: 0,
      ucqs: 0,
      drafts: 0,
    };

    // 5. For each submission, delete UCQs and drafts first
    for (const submission of submissions) {
      try {
        // Delete UCQs
        const ucqs = await db.select().from(schema.userContextQnas)
          .where(eq(schema.userContextQnas.piqSubmissionId, submission.id));

        for (const ucq of ucqs) {
          await db.delete(schema.userContextQnas)
            .where(eq(schema.userContextQnas.id, ucq.id));
          deletedCount.ucqs += 1;
        }

        // Delete drafts
        const drafts = await db.select().from(schema.piqDrafts)
          .where(eq(schema.piqDrafts.submissionId, submission.id));

        for (const draft of drafts) {
          await db.delete(schema.piqDrafts)
            .where(eq(schema.piqDrafts.id, draft.id));
          deletedCount.drafts += 1;
        }

        // Delete submission
        await db.delete(schema.piqSubmissions)
          .where(eq(schema.piqSubmissions.id, submission.id));
        deletedCount.submissions += 1;

      } catch (error) {
        throw new Error(`Error deleting submission data: ${error}`);
      }
    }

    // 6. Finally delete the PIQ
    try {
      await db.delete(schema.piqs)
        .where(eq(schema.piqs.id, piq_id));
    } catch (error) {
      throw new Error(`Error deleting PIQ: ${error}`);
    }

    return {
      message: "PIQ and related data deleted successfully",
      deleted_piq_id: piq_id,
      deleted_counts: deletedCount,
      piq_question: piqData.question,
    };
  });
}