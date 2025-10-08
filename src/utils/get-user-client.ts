import { db } from "@/db/db";
import { authClient } from "@/lib/auth-client";
import * as schema from "@/db/schema";
import { eq } from "drizzle-orm";

export const getUser = async () => {
  const session = await authClient.getSession();

  const user = await db.query.user.findFirst({
    where: eq(schema.user.id, session.data?.user.id!),
  });

  return user;
};
