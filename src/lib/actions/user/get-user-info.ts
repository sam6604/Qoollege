"use server";

import { auth } from "@/lib/auth";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { tryCatch } from "@/lib/try-catch";

export async function getUserInfo() {
  const result = await tryCatch(
    (async () => {
      // Get the current session using Better Auth
      const headersList = await headers();
      const session = await auth.api.getSession({
        headers: headersList,
      });

      // Check if user is authenticated
      if (!session) {
        throw new Error("Unauthorized - Please sign in again");
      }

      // Fetch user from database
      const user = await db.query.user.findFirst({
        where: eq(schema.user.id, session.user.id),
        columns: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          currentGrade: true,
          stripeCustomerId: true,
          stripeSubscriptionId: true,
          stripeSubscriptionStatus: true,
          currentPeriodEnd: true,
          subscriptionType: true,
          oneTimePurchases: true,
          totalSpent: true,
        },
      });

      if (!user) {
        throw new Error("User not found");
      }

      return {
        success: true,
        data: user,
      };
    })()
  );

  if (result.error) {
    return { success: false, error: result.error.message };
  }

  return result.data;
}
