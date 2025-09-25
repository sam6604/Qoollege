"use server";

import { auth } from "@/lib/auth";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { tryCatch } from "@/lib/try-catch";
import { randomUUID } from "crypto";

export async function selectUserRole(role: "STUDENT" | "PARENT") {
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

      return { success: true, role };
    })()
  );

  if (result.error) {
    return { success: false, error: result.error.message };
  }

  // Redirect based on role
  if (role === "STUDENT") {
    redirect("/onboarding");
  } else if (role === "PARENT") {
    redirect("/"); // or wherever parents should go
  }

  return result.data;
}
