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


        const totalCountResult = await db
        .select({ count: count() })
        .from(schema.user)
        .where(finalWhereCondition);

      const totalCount = Number(totalCountResult?.[0]?.count ?? 0);

      //
      // 2) Fetch paginated users (no roles, no joins)
      //
      const users = await db
        .select({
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
        })
        .from(schema.user)
        .where(finalWhereCondition)
        .orderBy(desc(schema.user.createdAt))
        .limit(pageSize)
        .offset((page - 1) * pageSize);

      //
      // 3) Extract user IDs
      //
      const userIds = users.map((u) => u.id);

      if (userIds.length === 0) {
        return { users: [], totalCount };
      }

      //
      // 4) Fetch roles for the page in one query
      //
      const roleRows = await db
        .select({
          userId: schema.userRoles.userId,
          role: schema.userRoles.role,
        })
        .from(schema.userRoles)
        .where(inArray(schema.userRoles.userId, userIds));

      //
      // 5) Build a roles map
      //
      const rolesMap = new Map<string, string[]>();
      for (const row of roleRows) {
        if (!row.role) continue;

        const arr = rolesMap.get(row.userId) ?? [];
        if (!arr.includes(row.role)) arr.push(row.role);
        rolesMap.set(row.userId, arr);
      }

      //
      // 6) Merge users + roles
      //
      const usersWithRoles = users.map((u) => ({
        ...u,
        roles: rolesMap.get(u.id) ?? [],
      }));

  // Extract userIds from paginated results for count queries
  const userIdsForCounts = usersWithRoles.map((user) => user.id);

  // Run three separate indexed GROUP BY queries for counts in parallel
  const [recommendationsCounts, chatMessagesCounts, piqSubmissionsCounts] = await Promise.all([
    // Recommendations count query
    userIdsForCounts.length > 0
      ? db
          .select({
            userId: schema.recommendation.userId,
            count: sql<number>`COUNT(*)::int`.as('count'),
          })
          .from(schema.recommendation)
          .where(inArray(schema.recommendation.userId, userIdsForCounts))
          .groupBy(schema.recommendation.userId)
      : Promise.resolve([]),
    // Chat messages count query
    userIdsForCounts.length > 0
      ? db
          .select({
            userId: schema.chatMessage.userId,
            count: sql<number>`COUNT(*)::int`.as('count'),
          })
          .from(schema.chatMessage)
          .where(inArray(schema.chatMessage.userId, userIdsForCounts))
          .groupBy(schema.chatMessage.userId)
      : Promise.resolve([]),
    // PIQ submissions count query
    userIdsForCounts.length > 0
      ? db
          .select({
            userId: schema.piqSubmissions.userId,
            count: sql<number>`COUNT(*)::int`.as('count'),
          })
          .from(schema.piqSubmissions)
          .where(inArray(schema.piqSubmissions.userId, userIdsForCounts))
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
  const sanitizedUsers: UserForAdmin[] = usersWithCounts.map(sanitizeUserForAdmin);

  return { users: sanitizedUsers, totalCount };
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

