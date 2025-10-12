import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { desc, count, eq } from "drizzle-orm";
import { GraduationCap, Bot, PenTool } from "lucide-react";
import UserDashboardClient from "./user-dashboard-client";

interface UserWithCounts {
  id: string;
  name: string | null;
  firstName: string | null;
  lastName: string | null;
  email: string;
  createdAt: string;
  submittedAt: string | null;
  recommendationsCount: number;
  ollieConversationsCount: number;
  essaySubmissionsCount: number;
}

async function getUsersWithCounts(): Promise<UserWithCounts[]> {
  // Get all users ordered by submission date (newest first), with users without submission at the end
  const users = await db
    .select({
      id: schema.user.id,
      name: schema.user.name,
      firstName: schema.user.firstName,
      lastName: schema.user.lastName,
      email: schema.user.email,
      createdAt: schema.user.createdAt,
      submittedAt: schema.user.submittedAt,
    })
    .from(schema.user)
    .orderBy(desc(schema.user.submittedAt), desc(schema.user.createdAt));

  // For each user, get the counts
  const usersWithCounts = await Promise.all(
    users.map(async (user) => {
      // Get recommendations count
      const [recommendationsResult] = await db
        .select({ count: count() })
        .from(schema.recommendation)
        .where(eq(schema.recommendation.userId, user.id));

      // Get Ollie chat messages count
      const [ollieResult] = await db
        .select({ count: count() })
        .from(schema.chatMessage)
        .where(eq(schema.chatMessage.userId, user.id));

      // Get Essay Genie submissions count (PIQ submissions)
      const [essayResult] = await db
        .select({ count: count() })
        .from(schema.piqSubmissions)
        .where(eq(schema.piqSubmissions.userId, user.id));

      return {
        ...user,
        recommendationsCount: recommendationsResult?.count || 0,
        ollieConversationsCount: ollieResult?.count || 0,
        essaySubmissionsCount: essayResult?.count || 0,
      };
    })
  );

  return usersWithCounts;
}

export default async function UsersDashboardServer() {
  const usersWithCounts = await getUsersWithCounts();

  return (
    <UserDashboardClient 
      initialUsers={usersWithCounts} 
      totalCount={usersWithCounts.length} 
    />
  );
}
