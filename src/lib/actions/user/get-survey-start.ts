"use server";

import { auth } from "@/lib/auth";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { tryCatch } from "@/lib/try-catch";

export async function getSurveyStartAt() {
  const result = await tryCatch(
    (async () => {
      // Get request headers to identify the session
      const headersList = await headers();
      const session = await auth.api.getSession({ headers: headersList });

      if (!session?.user?.id) {
        throw new Error("Unauthorized");
      }

      // Fetch surveyStartAt from the database
      const user = await db
        .select({ surveyStartAt: schema.user.surveyStartAt })
        .from(schema.user)
        .where(eq(schema.user.id, session.user.id))
        .limit(1);

      if (user.length === 0) {
        throw new Error("User not found");
      }

      return { surveyStartAt: user[0].surveyStartAt };
    })() //  Immediately call the async function here
  );

  if (result.error) {
    return { surveyStartAt: null, error: result.error.message };
  }

  return result.data;
}
