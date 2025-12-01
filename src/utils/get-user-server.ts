import { auth } from "@/lib/auth"; // path to your Better Auth server instance
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq } from "drizzle-orm";

type UserRoleRecord = {
  role: string | null;
};

export function userHasAdminAccess(user: { roles?: UserRoleRecord[] | null }) {
  const normalizedRoles = Array.isArray(user.roles)
    ? user.roles
        .map((role) =>
          typeof role.role === "string" ? role.role.trim().toUpperCase() : null
        )
        .filter((role): role is string => Boolean(role))
    : [];

  return (
    normalizedRoles.includes("STAFF") || normalizedRoles.includes("SUPERUSER")
  );
}

export default async function getUserServer(headers: Headers) {
  try {
    const session = await auth.api.getSession({
      headers,
    });

    if (!session) {
      return null;
    }

    const userWithRoles = await db
      .select()
      .from(schema.user)
      .where(eq(schema.user.id, session.user.id!))
      .leftJoin(schema.userRoles, eq(schema.user.id, schema.userRoles.userId));

    if (userWithRoles.length === 0) {
      return null;
    }

    // Extract the user data (same across all rows)
    const userData = userWithRoles[0].user;

    // Aggregate all roles into an array, filtering out null values from left join
    const roles = userWithRoles
      .map((row) => row.user_roles)
      .filter((role) => role !== null);

    return {
      ...userData,
      roles: roles,
    };
  } catch (error) {
    console.error("Error in getUserServer:", error);
    return null;
  }
}

export async function getAdminUserServer(headers: Headers) {
  const user = await getUserServer(headers);

  if (!user) {
    return null;
  }

  if (!userHasAdminAccess(user)) {
    return null;
  }

  return user;
}
