"use server";

import { auth } from "@/lib/auth";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { headers } from "next/headers";
import { tryCatch } from "@/lib/try-catch";
import { randomUUID } from "crypto";

type RoleSelectionResult =
  | { success: true; role: "STUDENT" | "PARENT"; redirectTo: string }
  | { success: false; error: string };

export async function selectUserRole(
  role: "STUDENT" | "PARENT"
): Promise<RoleSelectionResult> {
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

      // Validate role input
      if (!role || !["STUDENT", "PARENT"].includes(role)) {
        throw new Error("Invalid role selected");
      }

      // Check if user already has this role
      // const existingRole = await db.query.userRoles.findFirst({
      //   where: eq(schema.userRoles.userId, session.user.id),
      // });

      // if (existingRole) {
      //   throw new Error("User already has a role assigned");
      // }

      // Insert the new role for the user
      await db.insert(schema.userRoles).values({
        id: randomUUID(),
        userId: session.user.id,
        role: role,
      });

      console.log("Role assigned successfully");

      // Determine redirect path based on role
      const redirectTo = role === "STUDENT" ? "/onboarding" : "/";

      return { role, redirectTo };
    })()
  );

  if (result.error) {
    return { success: false, error: result.error.message };
  }

  return { success: true, ...result.data };
}
