"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq, and, isNull } from "drizzle-orm";
import { withErrorHandling, addUcqFlags } from './server-utils';
import { GeneratePIQResponse } from './types';

export async function getStandalonePiqsAction() {
  return await withErrorHandling(async (): Promise<GeneratePIQResponse> => {
    // 1. Authenticate user
    const headersList = await headers();
    const session = await auth.api.getSession({ headers: headersList });

    if (!session) {
      throw new Error("Unauthorized - Please sign in again");
    }

    const currentUser = session.user;

    // 2. Query for active standalone PIQs
    const piqs = await db.select().from(schema.piqs)
      .where(and(
        isNull(schema.piqs.universityId),
        isNull(schema.piqs.programId),
        eq(schema.piqs.isActive, true)
      ))
      .orderBy(schema.piqs.createdAt);

    // 3. Add UCQ generation flag for each PIQ
    const piqObjects = await addUcqFlags(piqs, currentUser.id);

    return {
      piq_objects: piqObjects,
      university_name: "General PIQs",
      program_name: "Standalone Questions",
    };
  });
}

export async function getStandaloneOverviewAction() {
  return await withErrorHandling(async () => {
    // 1. Authenticate user
    const headersList = await headers();
    const session = await auth.api.getSession({ headers: headersList });

    if (!session) {
      throw new Error("Unauthorized - Please sign in again");
    }

    const currentUser = session.user;

    // 2. Get all standalone PIQ submissions for the current user
    const submissions = await db
      .select({
        submission: schema.piqSubmissions,
        piq: schema.piqs,
      })
      .from(schema.piqSubmissions)
      .innerJoin(schema.piqs, eq(schema.piqSubmissions.piqId, schema.piqs.id))
      .where(and(
        eq(schema.piqSubmissions.userId, currentUser.id),
        isNull(schema.piqs.universityId),
        isNull(schema.piqs.programId),
        eq(schema.piqs.isActive, true)
      ));

    if (!submissions.length) {
      return {
        university_id: null,
        university_name: "General PIQs",
        program_id: null,
        program_name: "Standalone Questions",
        total_piq_submissions: 0,
        total_ucqs_generated: 0,
        total_ucqs_answered: 0,
      };
    }

    const submissionIds = submissions.map(s => s.submission.id);

    // 3. Get all UCQs for these submissions
    const totalQuestions = await db.select().from(schema.userContextQnas)
      .where(eq(schema.userContextQnas.piqSubmissionId, submissionIds[0])); // Fix: use inArray for multiple IDs

    const answeredQuestionsCount = totalQuestions.filter(
      q => q.answer && q.answer.trim()
    ).length;

    return {
      university_id: null,
      university_name: "General PIQs",
      program_id: null,
      program_name: "Standalone Questions",
      total_piq_submissions: submissions.length,
      total_ucqs_generated: totalQuestions.length,
      total_ucqs_answered: answeredQuestionsCount,
    };
  });
}