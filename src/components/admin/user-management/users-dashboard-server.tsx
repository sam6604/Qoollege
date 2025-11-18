import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { desc, count, eq, or, ilike, sql, and, isNull, inArray } from "drizzle-orm";
import UserDashboardClient from "./user-dashboard-client";
import getUserServer from "@/utils/get-user-server";
import { headers } from "next/headers";
import { UserForAdmin } from "@/types/user";
import { sanitizeUserForAdmin } from "@/lib/utils/data-sanitization";
import { USER_TYPES, PAYMENT_STATUSES, UserType, PaymentStatus, parseUserType, parsePaymentStatus } from "@/types/admin/user-management";

interface SearchParams {
  search?: string;
  page?: string;
  pageSize?: string;
  [key: string]: string | string[] | undefined;
}

async function getUsersWithCounts(
  searchTerm?: string,
  page: number = 1,
  pageSize: number = 50,
  userType?: UserType,
  paymentStatus?: PaymentStatus
): Promise<{ users: UserForAdmin[]; totalCount: number }> {
  // Build search conditions for multi-value search (name, email, id)
  const searchConditions = searchTerm
    ? or(
        ilike(schema.user.email, `%${searchTerm}%`),
        ilike(schema.user.name, `%${searchTerm}%`),
        ilike(schema.user.firstName, `%${searchTerm}%`),
        ilike(schema.user.lastName, `%${searchTerm}%`),
        ilike(
          sql`CAST(${schema.user.id} AS TEXT)`,
          `%${searchTerm}%`
        )
      )
    : undefined;

  // Build filter conditions
  const filterConditions: any[] = [];

  // User type filtering: Check if user has the specified role
  if (userType && userType !== USER_TYPES.ALL) {
    if (userType === USER_TYPES.STUDENT) {
      // Check if user has STUDENT role
      filterConditions.push(
        inArray(
          schema.user.id,
          db
            .select({ id: schema.userRoles.userId })
            .from(schema.userRoles)
            .where(eq(schema.userRoles.role, "STUDENT"))
        )
      );
    } else if (userType === USER_TYPES.STAFF) {
      // Check if user has STAFF or SUPERUSER role
      filterConditions.push(
        inArray(schema.user.id,
          db
            .select({ id: schema.userRoles.userId })
            .from(schema.userRoles)
            .where(inArray(schema.userRoles.role, ['STAFF', 'SUPERUSER']))
        )
      );
    }
  }

  // Payment status filtering
  if (paymentStatus && paymentStatus !== PAYMENT_STATUSES.ALL) {
    if (paymentStatus === PAYMENT_STATUSES.PAID) {
      // Users with active subscription
      filterConditions.push(
        eq(schema.user.stripeSubscriptionStatus, "active")
      );
    } else if (paymentStatus === PAYMENT_STATUSES.UNPAID) {
      // Users without active subscription (NULL or not 'active')
      filterConditions.push(
        or(
          isNull(schema.user.stripeSubscriptionStatus),
          sql`${schema.user.stripeSubscriptionStatus} != 'active'`
        )
      );
    }
  }

  // Combine all conditions
  const whereConditions: any[] = [];
  if (searchConditions) {
    whereConditions.push(searchConditions);
  }
  if (filterConditions.length > 0) {
    whereConditions.push(...filterConditions);
  }
  const finalWhereCondition = whereConditions.length > 0 
    ? and(...whereConditions) 
    : undefined;

  // Execute count query and main query in parallel for better performance
  const [totalCountResult, usersWithRoles] = await Promise.all([
    // Separate count query for pagination - uses same WHERE conditions but no JOINs needed
    db
      .select({ count: count() })
      .from(schema.user)
      .where(finalWhereCondition),
    // Main query: fetch only user fields + roles (minimal JOINs)
    db
      .select({
        // User fields
        id: schema.user.id,
        name: schema.user.name,
        firstName: schema.user.firstName,
        lastName: schema.user.lastName,
        email: schema.user.email,
        createdAt: schema.user.createdAt,
        updatedAt: schema.user.updatedAt,
        submittedAt: schema.user.submittedAt,
        gender: schema.user.gender,
        dateOfBirth: schema.user.dateOfBirth,
        phoneNumber: schema.user.phoneNumber,
        parentEmail: schema.user.parentEmail,
        currentGrade: schema.user.currentGrade,
        stripeSubscriptionStatus: schema.user.stripeSubscriptionStatus,
        isActive: schema.user.isActive,
        // Roles aggregation using ARRAY_AGG with COALESCE
        roles: sql<string[]>`COALESCE(ARRAY_AGG(DISTINCT ${schema.userRoles.role}) FILTER (WHERE ${schema.userRoles.role} IS NOT NULL), ARRAY[]::text[])`.as('roles'),
      })
      .from(schema.user)
      .leftJoin(schema.userRoles, eq(schema.userRoles.userId, schema.user.id))
      .where(finalWhereCondition)
      .groupBy(
        schema.user.id,
        schema.user.name,
        schema.user.firstName,
        schema.user.lastName,
        schema.user.email,
        schema.user.createdAt,
        schema.user.updatedAt,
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
      .offset((page - 1) * pageSize),
  ]);

  // Extract total count from count query result
  const totalCount = Number(totalCountResult[0]?.count ?? 0);

  // Extract userIds from paginated results for count queries
  const userIds = usersWithRoles.map((user) => user.id);

  // Run three separate indexed GROUP BY queries for counts in parallel
  const [recommendationsCounts, chatMessagesCounts, piqSubmissionsCounts] = await Promise.all([
    // Recommendations count query
    userIds.length > 0
      ? db
          .select({
            userId: schema.recommendation.userId,
            count: sql<number>`COUNT(*)::int`.as('count'),
          })
          .from(schema.recommendation)
          .where(inArray(schema.recommendation.userId, userIds))
          .groupBy(schema.recommendation.userId)
      : Promise.resolve([]),
    // Chat messages count query
    userIds.length > 0
      ? db
          .select({
            userId: schema.chatMessage.userId,
            count: sql<number>`COUNT(*)::int`.as('count'),
          })
          .from(schema.chatMessage)
          .where(inArray(schema.chatMessage.userId, userIds))
          .groupBy(schema.chatMessage.userId)
      : Promise.resolve([]),
    // PIQ submissions count query
    userIds.length > 0
      ? db
          .select({
            userId: schema.piqSubmissions.userId,
            count: sql<number>`COUNT(*)::int`.as('count'),
          })
          .from(schema.piqSubmissions)
          .where(inArray(schema.piqSubmissions.userId, userIds))
          .groupBy(schema.piqSubmissions.userId)
      : Promise.resolve([]),
  ]);

  // Create maps for fast lookup of counts by userId
  const recommendationsCountMap = new Map<string, number>(
    recommendationsCounts
      .filter((row) => row.userId !== null)
      .map((row) => [row.userId!, Number(row.count ?? 0)])
  );
  const chatMessagesCountMap = new Map<string, number>(
    chatMessagesCounts
      .filter((row) => row.userId !== null)
      .map((row) => [row.userId!, Number(row.count ?? 0)])
  );
  const piqSubmissionsCountMap = new Map<string, number>(
    piqSubmissionsCounts
      .filter((row) => row.userId !== null)
      .map((row) => [row.userId!, Number(row.count ?? 0)])
  );

  // Merge counts back into user objects
  const usersWithCounts = usersWithRoles.map((user) => ({
    ...user,
    recommendationsCount: recommendationsCountMap.get(user.id) ?? 0,
    ollieConversationsCount: chatMessagesCountMap.get(user.id) ?? 0,
    essaySubmissionsCount: piqSubmissionsCountMap.get(user.id) ?? 0,
  }));

  // Sanitize results to ensure JSON-serializable safe output
  const users: UserForAdmin[] = usersWithCounts.map(sanitizeUserForAdmin);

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
  

  // ROLE-BASED ACCESS CONTROL
  // Ensure only admins / superusers can access this server component
  const extractRoles = (r: any) => {
    if (!r) return [];
    if (Array.isArray(r)) {
      // roles might be array of strings or array of objects { role: string }
      return r.map((role: any) => (typeof role === 'string' ? role : role?.role)).filter(Boolean);
    }
    // single role value
    return [typeof r === 'string' ? r : r?.role].filter(Boolean);
  };

  const currentUserRoles = extractRoles(userData?.roles);
  const allowedRoles = ['STAFF', 'SUPERUSER'];  
  const isAuthorized = currentUserRoles.some((role) => allowedRoles.includes(role));

  if (!isAuthorized) {
    // Throwing prevents rendering; you may replace with a proper error component or redirect as needed
    throw new Error("Unauthorized access to admin dashboard");
  }

  // Extract search params
  const searchTerm =
    typeof searchParams.search === "string" && searchParams.search.trim().length >= 2
      ? searchParams.search.trim()
      : undefined;
  const page = searchParams.page ? parseInt(searchParams.page as string) : 1;
  const pageSize = searchParams.pageSize
    ? parseInt(searchParams.pageSize as string)
    : 50;
  const userType = 
    typeof searchParams.userType === "string"
      ? parseUserType(searchParams.userType)
      : undefined;
  const paymentStatus = 
    typeof searchParams.paymentStatus === "string"
      ? parsePaymentStatus(searchParams.paymentStatus)
      : undefined;

  const { users, totalCount } = await getUsersWithCounts(
    searchTerm, 
    page, 
    pageSize, 
    userType && userType !== USER_TYPES.ALL ? userType : undefined, 
    paymentStatus && paymentStatus !== PAYMENT_STATUSES.ALL ? paymentStatus : undefined
  );

  return (
    <UserDashboardClient 
      initialUsers={users} 
      totalCount={totalCount} 
      currentUserRoles={currentUserRoles}
    />
  );
}

