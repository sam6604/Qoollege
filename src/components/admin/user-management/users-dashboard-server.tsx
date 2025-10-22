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

  // Optimized single query using JOINs with GROUP BY for better performance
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
      // Aggregated counts using COALESCE to handle nulls
      recommendationsCount: sql<number>`COALESCE(COUNT(DISTINCT ${schema.recommendation.id}), 0)`.as('recommendations_count'),
      ollieConversationsCount: sql<number>`COALESCE(COUNT(DISTINCT ${schema.chatMessage.id}), 0)`.as('ollie_conversations_count'),
      essaySubmissionsCount: sql<number>`COALESCE(COUNT(DISTINCT ${schema.piqSubmissions.id}), 0)`.as('essay_submissions_count'),
      // Roles aggregation using ARRAY_AGG with COALESCE
      roles: sql<string[]>`COALESCE(ARRAY_AGG(DISTINCT ${schema.userRoles.role}) FILTER (WHERE ${schema.userRoles.role} IS NOT NULL), ARRAY[]::text[])`.as('roles'),
      // Total count for pagination using window function
      totalCount: sql<number>`COUNT(*) OVER()`.as('total_count'),
    })
    .from(schema.user)
    .leftJoin(schema.recommendation, eq(schema.recommendation.userId, schema.user.id))
    .leftJoin(schema.chatMessage, eq(schema.chatMessage.userId, schema.user.id))
    .leftJoin(schema.piqSubmissions, eq(schema.piqSubmissions.userId, schema.user.id))
    .leftJoin(schema.userRoles, eq(schema.userRoles.userId, schema.user.id))
    .where(searchConditions)
    .groupBy(
      schema.user.id,
      schema.user.name,
      schema.user.firstName,
      schema.user.lastName,
      schema.user.email,
      schema.user.createdAt,
      schema.user.submittedAt,
      schema.user.gender,
      schema.user.dateOfBirth,
      schema.user.phoneNumber,
      schema.user.parentEmail,
      schema.user.currentGrade,
      schema.user.stripeSubscriptionStatus,
      schema.user.isActive
    )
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
