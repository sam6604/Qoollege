import { eq } from "drizzle-orm";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { and } from "drizzle-orm";
export async function getLinkageBetweenUsers(userId: string, studentId: string) {
  try {
    const linkage = await db.query.linkedAccountAccess.findFirst({
      where: and(
        eq(schema.linkedAccountAccess.linkedUserId, userId),
        eq(schema.linkedAccountAccess.studentUserId, studentId)
      ),
    });
    return linkage;
  } catch (error) {
    throw new Error("Error getting linkage between users");
  }
}