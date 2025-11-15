import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { desc, count, eq, or, ilike, sql, and, isNull, inArray } from "drizzle-orm";
import UserDashboardClient from "./user-dashboard-client";
import getUserServer from "@/utils/get-user-server";
import { headers } from "next/headers";
import { UserForAdmin } from "@/types/user";
import { sanitizeUserForAdmin } from "@/lib/utils/data-sanitization";
import { USER_TYPES, PAYMENT_STATUSES, AFFILIATE_STATUSES, UserType, PaymentStatus, AffiliateStatus, parseUserType, parsePaymentStatus, parseAffiliateStatus } from "@/types/admin/user-management";
import { toast } from "react-hot-toast";
import { redirect } from "next/navigation";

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
  paymentStatus?: PaymentStatus,
  affiliateStatus?: AffiliateStatus
): Promise<{ users: UserForAdmin[]; totalCount: number }> {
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

  // Affiliate status filtering
  if (affiliateStatus && affiliateStatus !== AFFILIATE_STATUSES.ALL) {
    if (affiliateStatus === AFFILIATE_STATUSES.AFFILIATE) {
      // Users who are affiliates
      filterConditions.push(
        eq(schema.user.isAffiliate, true)
      );
    } else if (affiliateStatus === AFFILIATE_STATUSES.NON_AFFILIATE) {
      // Users who are not affiliates
      filterConditions.push(
        eq(schema.user.isAffiliate, false)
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
  const [totalCountResult, usersWithCounts] = await Promise.all([
    // Separate count query for pagination - uses same WHERE conditions but no JOINs needed
    db
      .select({ count: count() })
      .from(schema.user)
      .where(finalWhereCondition),
    // Main query with JOINs and aggregates for user data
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
        isAffiliate: schema.user.isAffiliate,
        // Aggregated counts using COALESCE to handle nulls
        recommendationsCount: sql<number>`COALESCE(COUNT(DISTINCT ${schema.recommendation.id}), 0)`.as('recommendations_count'),
        ollieConversationsCount: sql<number>`COALESCE(COUNT(DISTINCT ${schema.chatMessage.id}), 0)`.as('ollie_conversations_count'),
        essaySubmissionsCount: sql<number>`COALESCE(COUNT(DISTINCT ${schema.piqSubmissions.id}), 0)`.as('essay_submissions_count'),
        // Roles aggregation using ARRAY_AGG with COALESCE
        roles: sql<string[]>`COALESCE(ARRAY_AGG(DISTINCT ${schema.userRoles.role}) FILTER (WHERE ${schema.userRoles.role} IS NOT NULL), ARRAY[]::text[])`.as('roles'),
      })
      .from(schema.user)
      .leftJoin(schema.recommendation, eq(schema.recommendation.userId, schema.user.id))
      .leftJoin(schema.chatMessage, eq(schema.chatMessage.userId, schema.user.id))
      .leftJoin(schema.piqSubmissions, eq(schema.piqSubmissions.userId, schema.user.id))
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
        schema.user.isActive,
        schema.user.isAffiliate
      )
      .orderBy(desc(schema.user.createdAt))
      .limit(pageSize)
      .offset((page - 1) * pageSize),
  ]);

  // Extract total count from count query result
  const totalCount = Number(totalCountResult[0]?.count ?? 0);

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
  // Ensure only staff / superusers can access this server component
  const currentUserRoles = userData?.roles?.map((role: { role: string }) => role.role);

  // const allowedRoles = ['STAFF', 'SUPERUSER'];
  // const isAuthorized = currentUserRoles.some((role) => allowedRoles.includes(role));
  const isAuthorized = currentUserRoles?.some((role: string) => role === 'STAFF' || role === 'SUPERUSER');

  if (!isAuthorized) {
    // // Throwing prevents rendering; you may replace with a proper error component or redirect as needed
    // throw new Error("Unauthorized access to admin dashboard");
    // redirect to home page with a toast message of unauthorized access
    return (
      <div className="flex flex-col items-center justify-center py-24">
        <h1 className="text-2xl font-semibold text-red-600">Unauthorized Access</h1>
        <p className="mt-2">You do not have permission to view this page.</p>
      </div>
    );
    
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
  const affiliateStatus = 
    typeof searchParams.affiliateStatus === "string"
      ? parseAffiliateStatus(searchParams.affiliateStatus)
      : undefined;

  const { users, totalCount } = await getUsersWithCounts(
    searchTerm, 
    page, 
    pageSize, 
    userType && userType !== USER_TYPES.ALL ? userType : undefined, 
    paymentStatus && paymentStatus !== PAYMENT_STATUSES.ALL ? paymentStatus : undefined,
    affiliateStatus && affiliateStatus !== AFFILIATE_STATUSES.ALL ? affiliateStatus : undefined
  );

  return (
    <UserDashboardClient 
      initialUsers={users} 
      totalCount={totalCount} 
      currentUserRoles={currentUserRoles}
    />
  );
}


