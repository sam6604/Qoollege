"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq, and, isNull, inArray } from "drizzle-orm";
import { withErrorHandling, addUcqFlags } from './server-utils';
import { GeneratePIQResponse } from './types';

export async function getUniversityOnlyPiqsAction(university_id: string) {
  return await withErrorHandling(async (): Promise<GeneratePIQResponse> => {
    // 1. Authenticate user
    const headersList = await headers();
    const session = await auth.api.getSession({ headers: headersList });

    if (!session) {
      throw new Error("Unauthorized - Please sign in again");
    }

    const currentUser = session.user;

    // 2. Validate university exists
    const university = await db.select().from(schema.universities)
      .where(eq(schema.universities.id, university_id))
      .limit(1);

    if (!university.length) {
      throw new Error("University not found");
    }

    const universityData = university[0];

    // 3. Query for university-only PIQs (university_id exists, program_id is null)
    const piqs = await db.select().from(schema.piqs)
      .where(and(
        eq(schema.piqs.universityId, university_id),
        isNull(schema.piqs.programId),
        eq(schema.piqs.isActive, true)
      ))
      .orderBy(schema.piqs.createdAt);

    // 4. Add UCQ generation flag for each PIQ
    const piqObjects = await addUcqFlags(piqs, currentUser.id);

    return {
      piq_objects: piqObjects,
      university_name: universityData.name,
      program_name: `${universityData.name} General`,
    };
  });
}

export async function getUniversityOnlyOverviewAction(university_id: string) {
  return await withErrorHandling(async () => {
    // 1. Authenticate user
    const headersList = await headers();
    const session = await auth.api.getSession({ headers: headersList });

    if (!session) {
      throw new Error("Unauthorized - Please sign in again");
    }

    const currentUser = session.user;

    // 2. Validate university exists
    const university = await db.select().from(schema.universities)
      .where(eq(schema.universities.id, university_id))
      .limit(1);

    if (!university.length) {
      throw new Error("University not found");
    }

    const universityData = university[0];

    // 3. Get all university-only PIQ submissions for the current user
    const submissions = await db
      .select({
        submission: schema.piqSubmissions,
        piq: schema.piqs,
      })
      .from(schema.piqSubmissions)
      .innerJoin(schema.piqs, eq(schema.piqSubmissions.piqId, schema.piqs.id))
      .where(and(
        eq(schema.piqSubmissions.userId, currentUser.id),
        eq(schema.piqs.universityId, university_id),
        isNull(schema.piqs.programId),
        eq(schema.piqs.isActive, true)
      ));

    if (!submissions.length) {
      return {
        university_id: university_id,
        university_name: universityData.name,
        program_id: null,
        program_name: `${universityData.name} General`,
        total_piq_submissions: 0,
        total_ucqs_generated: 0,
        total_ucqs_answered: 0,
      };
    }

    const submissionIds = submissions.map(s => s.submission.id);

    // 4. Get all UCQs for these submissions
    const totalQuestions = await db.select().from(schema.userContextQnas)
      .where(inArray(schema.userContextQnas.piqSubmissionId, submissionIds));

    const answeredQuestionsCount = totalQuestions.filter(
      q => q.answer && q.answer.trim()
    ).length;

    return {
      university_id: university_id,
      university_name: universityData.name,
      program_id: null,
      program_name: `${universityData.name} General`,
      total_piq_submissions: submissions.length,
      total_ucqs_generated: totalQuestions.length,
      total_ucqs_answered: answeredQuestionsCount,
    };
  });
}