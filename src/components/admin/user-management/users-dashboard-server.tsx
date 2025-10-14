import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { desc, count, eq, or, ilike, sql } from "drizzle-orm";
import UserDashboardClient from "./user-dashboard-client";
import getUserServer from "@/utils/get-user-server";
import { headers } from "next/headers";

interface UserWithCounts {
  id: string;
  name: string | null;
  firstName: string | null;
  lastName: string | null;
  email: string;
  createdAt: string;
  submittedAt: string | null;
  gender: string | null;
  dateOfBirth: string | null;
  phoneNumber: string | null;
  parentEmail: string | null;
  currentGrade: number | null;
  stripeSubscriptionStatus: string | null;
  isActive: boolean;
  recommendationsCount: number;
  ollieConversationsCount: number;
  essaySubmissionsCount: number;
  roles: string[];
}

interface SearchParams {
  search?: string;
  page?: string;
  pageSize?: string;
  [key: string]: string | string[] | undefined;
}

async function getUsersWithCounts(
  searchTerm?: string,
  page: number = 1,
  pageSize: number = 50
): Promise<{ users: UserWithCounts[]; totalCount: number }> {
  // Build search conditions for multi-value search (name, email, id)
  const searchConditions = searchTerm
    ? or(
        ilike(schema.user.email, `%${searchTerm}%`),
        ilike(schema.user.name, `%${searchTerm}%`),
        ilike(schema.user.firstName, `%${searchTerm}%`),
        ilike(schema.user.lastName, `%${searchTerm}%`),
        sql`CAST(${schema.user.id} AS TEXT) ILIKE ${`%${searchTerm}%`}`
      )
    : undefined;

  // Get total count for pagination
  const [{ count: totalCount }] = await db
    .select({ count: count() })
    .from(schema.user)
    .where(searchConditions);

  // Get users ordered by created_at desc with pagination
  const users = await db
    .select({
      id: schema.user.id,
      name: schema.user.name,
      firstName: schema.user.firstName,
      lastName: schema.user.lastName,
      email: schema.user.email,
      createdAt: schema.user.createdAt,
      submittedAt: schema.user.submittedAt,
      gender: schema.user.gender,
      dateOfBirth: schema.user.dateOfBirth,
      phoneNumber: schema.user.phoneNumber,
      parentEmail: schema.user.parentEmail,
      currentGrade: schema.user.currentGrade,
      stripeSubscriptionStatus: schema.user.stripeSubscriptionStatus,
      isActive: schema.user.isActive,
    })
    .from(schema.user)
    .where(searchConditions)
    .orderBy(desc(schema.user.createdAt))
    .limit(pageSize)
    .offset((page - 1) * pageSize);

  // For each user, get the counts and roles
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

      // Get user roles
      const userRoles = await db
        .select()
        .from(schema.userRoles)
        .where(eq(schema.userRoles.userId, user.id));

      const roles = userRoles.map(role => role.role).filter(Boolean);

      return {
        ...user,
        recommendationsCount: recommendationsResult?.count || 0,
        ollieConversationsCount: ollieResult?.count || 0,
        essaySubmissionsCount: essayResult?.count || 0,
        roles: roles,
      };
    })
  );

  return { users: usersWithCounts, totalCount: totalCount || 0 };
}

export default async function UsersDashboardServer({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  // Get current user's roles
  const headersList = await headers();
  const userData = await getUserServer(headersList);
  
  const roles: string[] = userData?.roles
    ? Array.isArray(userData.roles)
      ? userData.roles
          .map((role: { role: string }) => role.role)
          .filter(Boolean)
      : [userData.roles].filter(Boolean)
    : [];

  // Extract search params
  const searchTerm =
    typeof searchParams.search === "string" && searchParams.search.trim().length >= 2
      ? searchParams.search.trim()
      : undefined;
  const page = searchParams.page ? parseInt(searchParams.page as string) : 1;
  const pageSize = searchParams.pageSize
    ? parseInt(searchParams.pageSize as string)
    : 50;

  const { users, totalCount } = await getUsersWithCounts(searchTerm, page, pageSize);

  return (
    <UserDashboardClient 
      initialUsers={users} 
      totalCount={totalCount} 
      currentUserRoles={roles}
    />
  );
}
