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

  // Optimized single query with subqueries for counts and window functions
  const usersWithCounts = await db
    .select({
      // User fields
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
      // Aggregated counts using subqueries
      recommendationsCount: sql<number>`(
        SELECT COUNT(*)::int 
        FROM ${schema.recommendation} 
        WHERE ${schema.recommendation.userId} = ${schema.user.id}
      )`.as('recommendations_count'),
      ollieConversationsCount: sql<number>`(
        SELECT COUNT(*)::int 
        FROM ${schema.chatMessage} 
        WHERE ${schema.chatMessage.userId} = ${schema.user.id}
      )`.as('ollie_conversations_count'),
      essaySubmissionsCount: sql<number>`(
        SELECT COUNT(*)::int 
        FROM ${schema.piqSubmissions} 
        WHERE ${schema.piqSubmissions.userId} = ${schema.user.id}
      )`.as('essay_submissions_count'),
      // Roles aggregation using subquery
      roles: sql<string[]>`(
        SELECT COALESCE(ARRAY_AGG(role), ARRAY[]::text[])
        FROM ${schema.userRoles} 
        WHERE ${schema.userRoles.userId} = ${schema.user.id}
      )`.as('roles'),
      // Total count for pagination using window function
      totalCount: sql<number>`COUNT(*) OVER()`.as('total_count'),
    })
    .from(schema.user)
    .where(searchConditions)
    .orderBy(desc(schema.user.createdAt))
    .limit(pageSize)
    .offset((page - 1) * pageSize);

  // Extract total count from first row (all rows will have the same total count)
  const totalCount = usersWithCounts.length > 0 ? usersWithCounts[0].totalCount : 0;

  // Transform the results to match the expected interface
  const users = usersWithCounts.map(user => ({
    id: user.id,
    name: user.name,
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    createdAt: user.createdAt,
    submittedAt: user.submittedAt,
    gender: user.gender,
    dateOfBirth: user.dateOfBirth,
    phoneNumber: user.phoneNumber,
    parentEmail: user.parentEmail,
    currentGrade: user.currentGrade,
    stripeSubscriptionStatus: user.stripeSubscriptionStatus,
    isActive: user.isActive,
    recommendationsCount: user.recommendationsCount,
    ollieConversationsCount: user.ollieConversationsCount,
    essaySubmissionsCount: user.essaySubmissionsCount,
    roles: user.roles,
  }));

  return { users, totalCount };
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
