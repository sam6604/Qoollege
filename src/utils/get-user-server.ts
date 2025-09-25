import { auth } from "@/lib/auth"; // path to your Better Auth server instance
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq } from "drizzle-orm";

export default async function getUserServer(headers: Headers) {
  const session = await auth.api.getSession({
    headers,
  });

  if (!session) {
    return null;
  }

  const user = await db
    .select()
    .from(schema.user)
    .where(eq(schema.user.id, session.user.id!))
    .leftJoin(schema.userRoles, eq(schema.user.id, schema.userRoles.userId))
    .limit(1);

  if (user.length === 0) {
    return null;
  }

  return {
    ...user[0].user,
    roles: user[0].user_roles || [],
  };
}
