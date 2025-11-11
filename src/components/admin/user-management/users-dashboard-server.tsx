// import { db } from "@/db/db";
// import * as schema from "@/db/schema";
// import { desc, count, eq, or, ilike, sql, and, isNull, inArray } from "drizzle-orm";
// import UserDashboardClient from "./user-dashboard-client";
// import getUserServer from "@/utils/get-user-server";
// import { headers } from "next/headers";
// import { UserForAdmin } from "@/types/user";
// import { sanitizeUserForAdmin } from "@/lib/utils/data-sanitization";

// interface SearchParams {
//   search?: string;
//   page?: string;
//   pageSize?: string;
//   [key: string]: string | string[] | undefined;
// }

// async function getUsersWithCounts(
//   searchTerm?: string,
//   page: number = 1,
//   pageSize: number = 50,
//   userType?: string,
//   paymentStatus?: string
// ): Promise<{ users: UserForAdmin[]; totalCount: number }> {
//   // Build search conditions for multi-value search (name, email, id)
//   const searchConditions = searchTerm
//     ? or(
//         ilike(schema.user.email, `%${searchTerm}%`),
//         ilike(schema.user.name, `%${searchTerm}%`),
//         ilike(schema.user.firstName, `%${searchTerm}%`),
//         ilike(schema.user.lastName, `%${searchTerm}%`),
//         sql`CAST(${schema.user.id} AS TEXT) ILIKE ${`%${searchTerm}%`}`
//       )
//     : undefined;

//   // Build filter conditions
//   const filterConditions = [];

//   // User type filtering: Check if user has the specified role
//   if (userType && userType !== "ALL") {
//     if (userType === "STUDENT") {
//       // Check if user has STUDENT role
//       filterConditions.push(
//         sql`EXISTS (
//           SELECT 1 FROM user_roles
//           WHERE user_roles.user_id = ${schema.user.id}
//           AND user_roles.role = 'STUDENT'
//         )`
//       );
//     } else if (userType === "STAFF") {
//       // Check if user has STAFF or SUPERUSER role
//       filterConditions.push(
//         sql`EXISTS (
//           SELECT 1 FROM user_roles
//           WHERE user_roles.user_id = ${schema.user.id}
//           AND user_roles.role IN ('STAFF', 'SUPERUSER')
//         )`
//       );
//     }
//   }

//   // Payment status filtering
//   if (paymentStatus && paymentStatus !== "ALL") {
//     if (paymentStatus === "PAID") {
//       // Users with active subscription
//       filterConditions.push(
//         eq(schema.user.stripeSubscriptionStatus, "active")
//       );
//     } else if (paymentStatus === "UNPAID") {
//       // Users without active subscription (NULL or not 'active')
//       filterConditions.push(
//         or(
//           isNull(schema.user.stripeSubscriptionStatus),
//           sql`${schema.user.stripeSubscriptionStatus} != 'active'`
//         )
//       );
//     }
//   }

//   // Combine all conditions
//   const whereConditions = [];
//   if (searchConditions) {
//     whereConditions.push(searchConditions);
//   }
//   if (filterConditions.length > 0) {
//     whereConditions.push(...filterConditions);
//   }
//   const finalWhereCondition = whereConditions.length > 0 
//     ? and(...whereConditions) 
//     : undefined;

//   // Optimized single query using JOINs with GROUP BY for better performance
//   const usersWithCounts = await db
//     .select({
//       // User fields
//       id: schema.user.id,
//       name: schema.user.name,
//       firstName: schema.user.firstName,
//       lastName: schema.user.lastName,
//       email: schema.user.email,
//       createdAt: schema.user.createdAt,
//       updatedAt: schema.user.updatedAt,
//       submittedAt: schema.user.submittedAt,
//       gender: schema.user.gender,
//       dateOfBirth: schema.user.dateOfBirth,
//       phoneNumber: schema.user.phoneNumber,
//       parentEmail: schema.user.parentEmail,
//       currentGrade: schema.user.currentGrade,
//       stripeSubscriptionStatus: schema.user.stripeSubscriptionStatus,
//       isActive: schema.user.isActive,
//       // Aggregated counts using COALESCE to handle nulls
//       recommendationsCount: sql<number>`COALESCE(COUNT(DISTINCT ${schema.recommendation.id}), 0)`.as('recommendations_count'),
//       ollieConversationsCount: sql<number>`COALESCE(COUNT(DISTINCT ${schema.chatMessage.id}), 0)`.as('ollie_conversations_count'),
//       essaySubmissionsCount: sql<number>`COALESCE(COUNT(DISTINCT ${schema.piqSubmissions.id}), 0)`.as('essay_submissions_count'),
//       // Roles aggregation using ARRAY_AGG with COALESCE
//       roles: sql<string[]>`COALESCE(ARRAY_AGG(DISTINCT ${schema.userRoles.role}) FILTER (WHERE ${schema.userRoles.role} IS NOT NULL), ARRAY[]::text[])`.as('roles'),
//       // Total count for pagination using window function
//       totalCount: sql<number>`COUNT(*) OVER()`.as('total_count'),
//     })
//     .from(schema.user)
//     .leftJoin(schema.recommendation, eq(schema.recommendation.userId, schema.user.id))
//     .leftJoin(schema.chatMessage, eq(schema.chatMessage.userId, schema.user.id))
//     .leftJoin(schema.piqSubmissions, eq(schema.piqSubmissions.userId, schema.user.id))
//     .leftJoin(schema.userRoles, eq(schema.userRoles.userId, schema.user.id))
//     .where(finalWhereCondition)
//     .groupBy(
//       schema.user.id,
//       schema.user.name,
//       schema.user.firstName,
//       schema.user.lastName,
//       schema.user.email,
//       schema.user.createdAt,
//       schema.user.updatedAt,
//       schema.user.submittedAt,
//       schema.user.gender,
//       schema.user.dateOfBirth,
//       schema.user.phoneNumber,
//       schema.user.parentEmail,
//       schema.user.currentGrade,
//       schema.user.stripeSubscriptionStatus,
//       schema.user.isActive
//     )
//     .orderBy(desc(schema.user.createdAt))
//     .limit(pageSize)
//     .offset((page - 1) * pageSize);

//   // Extract total count from first row (all rows will have the same total count)
//   const rawTotalCount = usersWithCounts.length > 0 ? usersWithCounts[0].totalCount : 0;

//   // Helper functions to safely convert values to JSON-serializable types
//   const toString = (value: unknown): string | null => {
//     if (value === null || value === undefined) return null;
//     if (typeof value === 'string') return value;
//     return String(value);
//   };

//   const toNumber = (value: unknown): number | null => {
//     if (value === null || value === undefined) return null;
//     if (typeof value === 'number') return value;
//     if (typeof value === 'bigint') return Number(value);
//     const parsed = Number(value);
//     return isNaN(parsed) ? null : parsed;
//   };

//   const toDateString = (value: unknown): string | null => {
//     if (value === null || value === undefined) return null;
//     if (value instanceof Date) return value.toISOString();
//     if (typeof value === 'string') return value;
//     return String(value);
//   };

//   const toBoolean = (value: unknown): boolean => {
//     if (typeof value === 'boolean') return value;
//     return Boolean(value);
//   };

//   const toStringArray = (value: unknown): string[] => {
//     if (!Array.isArray(value)) return [];
//     return value
//       .map(item => toString(item))
//       .filter((item): item is string => item !== null && item !== '') as string[];
//   };

//   // Transform the results to match the expected interface and ensure JSON serializability
//   // const users: UserForAdmin[] = usersWithCounts.map(user => ({
//   //   id: toString(user.id) || '',
//   //   name: toString(user.name),
//   //   firstName: toString(user.firstName),
//   //   lastName: toString(user.lastName),
//   //   email: toString(user.email) || '',
//   //   createdAt: toDateString(user.createdAt) || '',
//   //   updatedAt: toDateString(user.updatedAt) || '',
//   //   submittedAt: toDateString(user.submittedAt),
//   //   gender: toString(user.gender),
//   //   dateOfBirth: toString(user.dateOfBirth),
//   //   phoneNumber: toString(user.phoneNumber),
//   //   parentEmail: toString(user.parentEmail),
//   //   currentGrade: toNumber(user.currentGrade),
//   //   stripeSubscriptionStatus: toString(user.stripeSubscriptionStatus),
//   //   isActive: toBoolean(user.isActive),
//   //   recommendationsCount: toNumber(user.recommendationsCount) ?? 0,
//   //   ollieConversationsCount: toNumber(user.ollieConversationsCount) ?? 0,
//   //   essaySubmissionsCount: toNumber(user.essaySubmissionsCount) ?? 0,
//   //   roles: toStringArray(user.roles),
//   // }));
//   const users: UserForAdmin[] = usersWithCounts.map(sanitizeUserForAdmin);

//   // Ensure totalCount is a plain number (not BigInt)
//   const totalCount = toNumber(rawTotalCount) ?? 0;

//   return { users, totalCount };
// }

// export default async function UsersDashboardServer({
//   searchParams,
// }: {
//   searchParams: SearchParams;
// }) {
//   // Get current user's roles
//   const headersList = await headers();
//   const userData = await getUserServer(headersList);
  
//   const roles: string[] = userData?.roles
//     ? Array.isArray(userData.roles)
//       ? userData.roles
//           .map((role: { role: string }) => role.role)
//           .filter(Boolean)
//       : [userData.roles].filter(Boolean)
//     : [];

//   // Extract search params
//   const searchTerm =
//     typeof searchParams.search === "string" && searchParams.search.trim().length >= 2
//       ? searchParams.search.trim()
//       : undefined;
//   const page = searchParams.page ? parseInt(searchParams.page as string) : 1;
//   const pageSize = searchParams.pageSize
//     ? parseInt(searchParams.pageSize as string)
//     : 50;
//   const userType = 
//     typeof searchParams.userType === "string" && searchParams.userType !== "ALL"
//       ? searchParams.userType
//       : undefined;
//   const paymentStatus = 
//     typeof searchParams.paymentStatus === "string" && searchParams.paymentStatus !== "ALL"
//       ? searchParams.paymentStatus
//       : undefined;

//   const { users, totalCount } = await getUsersWithCounts(
//     searchTerm, 
//     page, 
//     pageSize, 
//     userType, 
//     paymentStatus
//   );

//   // Ensure roles array is JSON-serializable (all strings)
//   const serializedRoles: string[] = roles
//     .map(role => (typeof role === 'string' ? role : String(role)))
//     .filter(Boolean);

//   return (
//     <UserDashboardClient 
//       initialUsers={users} 
//       totalCount={totalCount} 
//       currentUserRoles={serializedRoles}
//     />
//   );
// }

// src/components/admin/user-management/users-dashboard-server.tsx
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { desc, count, eq, or, ilike, sql, and, isNull, inArray } from "drizzle-orm";
import UserDashboardClient from "./user-dashboard-client";
import getUserServer from "@/utils/get-user-server";
import { headers } from "next/headers";
import { UserForAdmin } from "@/types/user";
import { sanitizeUserForAdmin } from "@/lib/utils/data-sanitization";
import { UserType, PaymentStatus, parseUserType, parsePaymentStatus } from "@/types/admin/user-management";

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
        sql`CAST(${schema.user.id} AS TEXT) ILIKE ${`%${searchTerm}%`}`
      )
    : undefined;

  // Build filter conditions
  const filterConditions: any[] = [];

  // User type filtering: Check if user has the specified role
  if (userType && userType !== UserType.ALL) {
    if (userType === UserType.STUDENT) {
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
    } else if (userType === UserType.STAFF) {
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
  if (paymentStatus && paymentStatus !== PaymentStatus.ALL) {
    if (paymentStatus === PaymentStatus.PAID) {
      // Users with active subscription
      filterConditions.push(
        eq(schema.user.stripeSubscriptionStatus, "active")
      );
    } else if (paymentStatus === PaymentStatus.UNPAID) {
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
      updatedAt: schema.user.updatedAt,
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
    .offset((page - 1) * pageSize);

  // Extract total count from first row (all rows will have the same total count)
  const rawTotalCount = usersWithCounts.length > 0 ? usersWithCounts[0].totalCount : 0;

  // Sanitize results to ensure JSON-serializable safe output
  const users: UserForAdmin[] = usersWithCounts.map(sanitizeUserForAdmin);

  // Ensure totalCount is a plain number (not BigInt)
  const totalCount = Number(rawTotalCount) || 0;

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
  const allowedRoles = ['ADMIN', 'SUPERUSER'];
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
  const parsedUserType = userType && userType !== UserType.ALL ? userType : undefined;
  
  const paymentStatus = 
    typeof searchParams.paymentStatus === "string"
      ? parsePaymentStatus(searchParams.paymentStatus)
      : undefined;
  const parsedPaymentStatus = paymentStatus && paymentStatus !== PaymentStatus.ALL ? paymentStatus : undefined;

  const { users, totalCount } = await getUsersWithCounts(
    searchTerm, 
    page, 
    pageSize, 
    parsedUserType, 
    parsedPaymentStatus
  );
  const safeUsers = JSON.parse(JSON.stringify(users));

  // Ensure roles array is JSON-serializable (all strings)
  const serializedRoles: string[] = currentUserRoles
    .map(role => (typeof role === 'string' ? role : String(role)))
    .filter(Boolean);

  return (
    <UserDashboardClient 
      initialUsers={safeUsers} 
      totalCount={totalCount} 
      currentUserRoles={serializedRoles}
    />
  );
}
