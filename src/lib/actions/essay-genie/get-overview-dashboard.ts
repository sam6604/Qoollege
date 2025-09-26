"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq, inArray } from "drizzle-orm";
import { withErrorHandling, getUserRoles } from './server-utils';
import { hasRequiredPermissions } from './utils';
import { DashboardOverview } from './types';

export async function getOverviewDashboardAction(user_id?: string) {
  return await withErrorHandling(async (): Promise<DashboardOverview[]> => {
    // 1. Authenticate user
    const headersList = await headers();
    const session = await auth.api.getSession({ headers: headersList });

    if (!session) {
      throw new Error("Unauthorized - Please sign in again");
    }

    const currentUser = session.user;
    let targetUserId = currentUser.id;

    // 2. Check if user can access other user's data
    if (user_id && user_id !== currentUser.id) {
      const userRoles = await getUserRoles(currentUser.id);
      const hasPermission = hasRequiredPermissions(userRoles, ['SUPERUSER', 'STAFF']);

      if (!hasPermission) {
        throw new Error("Not authorized to access other users' data");
      }
      targetUserId = user_id;
    }

    // 3. Get all PIQ submissions for the target user
    const submissions = await db.select().from(schema.piqSubmissions)
      .where(eq(schema.piqSubmissions.userId, targetUserId));

    if (!submissions.length) {
      throw new Error("No submissions found for user");
    }

    // 4. Get PIQ data with university and program information
    const piqIds = submissions.map(s => s.piqId);
    const piqsWithRelations = await db
      .select({
        piq: schema.piqs,
        university: schema.universities,
        program: schema.programs,
      })
      .from(schema.piqs)
      .leftJoin(schema.universities, eq(schema.piqs.universityId, schema.universities.id))
      .leftJoin(schema.programs, eq(schema.piqs.programId, schema.programs.id))
      .where(inArray(schema.piqs.id, piqIds));

    // 5. Create mapping from PIQ ID to university/program
    const piqIdToUniProg = new Map();
    for (const { piq, university, program } of piqsWithRelations) {
      piqIdToUniProg.set(piq.id, { university, program });
    }

    // 6. Group submissions by university and program
    const groupMap = new Map<string, {
      university_id: string;
      university_name: string;
      program_id: string;
      program_name: string;
      submission_ids: string[];
    }>();

    for (const submission of submissions) {
      const { university, program } = piqIdToUniProg.get(submission.piqId) || {};

      if (!university || !program) {
        // Handle standalone PIQs
        const key = "standalone_standalone";
        if (!groupMap.has(key)) {
          groupMap.set(key, {
            university_id: "standalone",
            university_name: "General PIQs",
            program_id: "standalone",
            program_name: "Standalone Questions",
            submission_ids: [],
          });
        }
        groupMap.get(key)!.submission_ids.push(submission.id);
        continue;
      }

      const key = `${university.id}_${program.id}`;
      if (!groupMap.has(key)) {
        groupMap.set(key, {
          university_id: university.id,
          university_name: university.name,
          program_id: program.id,
          program_name: program.title,
          submission_ids: [],
        });
      }
      groupMap.get(key)!.submission_ids.push(submission.id);
    }

    // 7. Calculate totals for each group
    const result: DashboardOverview[] = [];

    for (const group of groupMap.values()) {
      const submissionIds = group.submission_ids;
      const totalSubmissions = submissionIds.length;

      // Get all UCQs for these submissions
      const totalQuestions = await db.select().from(schema.userContextQnas)
        .where(inArray(schema.userContextQnas.piqSubmissionId, submissionIds));

      const totalQuestionsCount = totalQuestions.length;
      const answeredQuestionsCount = totalQuestions.filter(
        q => q.answer && q.answer.trim()
      ).length;

      result.push({
        university_id: group.university_id,
        university_name: group.university_name,
        program_id: group.program_id,
        program_name: group.program_name,
        total_piq_submissions: totalSubmissions,
        total_ucqs_generated: totalQuestionsCount,
        total_ucqs_answered: answeredQuestionsCount,
      });
    }

    return result;
  });
}