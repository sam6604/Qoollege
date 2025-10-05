"use server";

import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { and, count, eq, gte, lt, sql } from "drizzle-orm";

// University Status Constants
const UniversityStatus = {
  DRAFT: "DRAFT",
  HOLD: "HOLD",
  PENDING_APPROVAL: "PENDING_APPROVAL",
  PUBLISHED: "PUBLISHED",
  REJECTED: "REJECTED",
  READY: "READY",
} as const;

// User Role Constants
const UserRole = {
  STAFF: "STAFF",
  SUPERUSER: "SUPERUSER",
} as const;

// Types
export type SummaryType = {
  total_scraped: number;
  total_assigned: number;
  requested_for_approval: number;
  published_universities: number;
};

export type UserAssignment = {
  validator: string;
  assigned: number;
  in_review: number;
  published: number;
};

export type StateMetrics = {
  state: string;
  total_scraped: number;
  published: number;
};

export type DailyRunRate = {
  date: string;
  scraped: number;
  published: number;
};

export type DailyAverages = {
  new_university_daily_avg: number;
  published_university_daily_avg: number;
};

export type PublishRate = {
  publish_rate: number;
  status: string;
};

/**
 * Get university summary statistics
 */
export async function getUniversitySummary(): Promise<SummaryType> {
  try {
    const [totalScrapedResult] = await db
      .select({ count: count() })
      .from(schema.universities);

    const [totalAssignedResult] = await db
      .select({ count: count() })
      .from(schema.universities)
      .where(sql`${schema.universities.assignedTo} IS NOT NULL`);

    const [requestedForApprovalResult] = await db
      .select({ count: count() })
      .from(schema.universities)
      .where(eq(schema.universities.status, UniversityStatus.PENDING_APPROVAL));

    const [publishedResult] = await db
      .select({ count: count() })
      .from(schema.universities)
      .where(eq(schema.universities.status, UniversityStatus.PUBLISHED));

    return {
      total_scraped: totalScrapedResult?.count ?? 0,
      total_assigned: totalAssignedResult?.count ?? 0,
      requested_for_approval: requestedForApprovalResult?.count ?? 0,
      published_universities: publishedResult?.count ?? 0,
    };
  } catch (error) {
    console.error("Error fetching university summary:", error);
    throw error;
  }
}

/**
 * Get user assignment table data
 */
export async function getUserAssignmentTable(): Promise<UserAssignment[]> {
  try {
    // Single optimized query using aggregation
    const results = await db
      .select({
        userId: schema.user.id,
        firstName: schema.user.firstName,
        lastName: schema.user.lastName,
        assigned: sql<number>`COUNT(${schema.universities.id})`,
        in_review: sql<number>`SUM(CASE WHEN ${schema.universities.status} = ${UniversityStatus.PENDING_APPROVAL} THEN 1 ELSE 0 END)`,
        published: sql<number>`SUM(CASE WHEN ${schema.universities.status} = ${UniversityStatus.PUBLISHED} THEN 1 ELSE 0 END)`,
      })
      .from(schema.user)
      .innerJoin(schema.userRoles, eq(schema.userRoles.userId, schema.user.id))
      .leftJoin(
        schema.universities,
        eq(schema.universities.assignedTo, schema.user.id)
      )
      .where(eq(schema.userRoles.role, UserRole.STAFF))
      .groupBy(schema.user.id, schema.user.firstName, schema.user.lastName);

    return results.map((row) => ({
      validator:
        row.firstName && row.lastName
          ? `${row.firstName} ${row.lastName}`
          : "Unnamed User",
      assigned: Number(row.assigned) ?? 0,
      in_review: Number(row.in_review) ?? 0,
      published: Number(row.published) ?? 0,
    }));
  } catch (error) {
    console.error("Error fetching user assignment table:", error);
    throw error;
  }
}

/**
 * Get assignment heatmap data
 */
export async function getAssignmentHeatmap(days: number = 14): Promise<
  Array<{
    validator: string;
    daily: number[];
  }>
> {
  try {
    const today = new Date();
    const startDate = new Date(today);
    startDate.setDate(today.getDate() - days);
    startDate.setHours(0, 0, 0, 0);

    // Single optimized query with date grouping
    const results = await db
      .select({
        userId: schema.user.id,
        firstName: schema.user.firstName,
        lastName: schema.user.lastName,
        date: sql<string>`DATE(${schema.universities.createdAt})`,
        count: count(),
      })
      .from(schema.user)
      .innerJoin(schema.userRoles, eq(schema.userRoles.userId, schema.user.id))
      .leftJoin(
        schema.universities,
        and(
          eq(schema.universities.assignedTo, schema.user.id),
          gte(schema.universities.createdAt, startDate.toISOString())
        )
      )
      .where(eq(schema.userRoles.role, UserRole.STAFF))
      .groupBy(
        schema.user.id,
        schema.user.firstName,
        schema.user.lastName,
        sql`DATE(${schema.universities.createdAt})`
      );

    // Group results by user
    const userMap = new Map<
      string,
      { name: string; dateMap: Map<string, number> }
    >();

    for (const row of results) {
      const userId = row.userId;
      const userName =
        row.firstName && row.lastName
          ? `${row.firstName} ${row.lastName}`
          : "Unnamed User";

      if (!userMap.has(userId)) {
        userMap.set(userId, { name: userName, dateMap: new Map() });
      }

      if (row.date) {
        userMap.get(userId)!.dateMap.set(row.date, row.count);
      }
    }

    // Build daily array for each user
    return Array.from(userMap.values()).map(({ name, dateMap }) => {
      const daily: number[] = [];
      for (let i = 0; i < days; i++) {
        const dayStart = new Date(today);
        dayStart.setDate(today.getDate() - (days - i - 1));
        const dateKey = dayStart.toISOString().split("T")[0];
        daily.push(dateMap.get(dateKey) ?? 0);
      }
      return { validator: name, daily };
    });
  } catch (error) {
    console.error("Error fetching assignment heatmap:", error);
    throw error;
  }
}

/**
 * Get state-level breakdown
 */
export async function getStateMetrics(): Promise<StateMetrics[]> {
  try {
    const stateData = await db
      .select({
        state: schema.universities.state,
        total_scraped: count(),
        published: sql<number>`SUM(CASE WHEN ${schema.universities.status} = ${UniversityStatus.PUBLISHED} THEN 1 ELSE 0 END)`,
      })
      .from(schema.universities)
      .groupBy(schema.universities.state);

    return stateData.map((row) => ({
      state: row.state ?? "Unknown",
      total_scraped: row.total_scraped,
      published: Number(row.published) ?? 0,
    }));
  } catch (error) {
    console.error("Error fetching state metrics:", error);
    throw error;
  }
}

/**
 * Get daily run rate data
 */
export async function getDailyRunRate(
  days: number = 30
): Promise<DailyRunRate[]> {
  try {
    const today = new Date();
    const startDate = new Date(today);
    startDate.setDate(today.getDate() - days);
    startDate.setHours(0, 0, 0, 0);

    // Single query for scraped universities
    const scrapedResults = await db
      .select({
        date: sql<string>`DATE(${schema.universities.createdAt})`,
        count: count(),
      })
      .from(schema.universities)
      .where(gte(schema.universities.createdAt, startDate.toISOString()))
      .groupBy(sql`DATE(${schema.universities.createdAt})`);

    // Single query for published universities
    const publishedResults = await db
      .select({
        date: sql<string>`DATE(${schema.universities.updatedAt})`,
        count: count(),
      })
      .from(schema.universities)
      .where(
        and(
          eq(schema.universities.status, UniversityStatus.PUBLISHED),
          gte(schema.universities.updatedAt, startDate.toISOString())
        )
      )
      .groupBy(sql`DATE(${schema.universities.updatedAt})`);

    // Create maps for quick lookup
    const scrapedMap = new Map(scrapedResults.map((r) => [r.date, r.count]));
    const publishedMap = new Map(
      publishedResults.map((r) => [r.date, r.count])
    );

    // Build result array for each day
    const result: DailyRunRate[] = [];
    for (let i = 0; i < days; i++) {
      const dayStart = new Date(today);
      dayStart.setDate(today.getDate() - (days - i - 1));
      dayStart.setHours(0, 0, 0, 0);
      const dateKey = dayStart.toISOString().split("T")[0];

      result.push({
        date: dateKey,
        scraped: scrapedMap.get(dateKey) ?? 0,
        published: publishedMap.get(dateKey) ?? 0,
      });
    }

    return result;
  } catch (error) {
    console.error("Error fetching daily run rate:", error);
    throw error;
  }
}

/**
 * Get daily averages
 */
export async function getDailyAverages(
  days: number = 7
): Promise<DailyAverages> {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    let newUniversityTotal = 0;
    let publishedUniversityTotal = 0;

    // Iterate day by day to match Python backend logic
    for (let i = 0; i < days; i++) {
      const day = new Date(today);
      day.setDate(today.getDate() - (days - i - 1));

      const nextDay = new Date(day);
      nextDay.setDate(day.getDate() + 1);

      // Count new universities created on this specific day
      const [newResult] = await db
        .select({ count: count() })
        .from(schema.universities)
        .where(
          and(
            gte(schema.universities.createdAt, day.toISOString()),
            lt(schema.universities.createdAt, nextDay.toISOString())
          )
        );

      // Count universities published on this specific day
      const [publishedResult] = await db
        .select({ count: count() })
        .from(schema.universities)
        .where(
          and(
            eq(schema.universities.status, UniversityStatus.PUBLISHED),
            gte(schema.universities.updatedAt, day.toISOString()),
            lt(schema.universities.updatedAt, nextDay.toISOString())
          )
        );

      newUniversityTotal += newResult?.count ?? 0;
      publishedUniversityTotal += publishedResult?.count ?? 0;
    }

    return {
      new_university_daily_avg: Math.floor(newUniversityTotal / days),
      published_university_daily_avg: Math.floor(
        publishedUniversityTotal / days
      ),
    };
  } catch (error) {
    console.error("Error fetching daily averages:", error);
    throw error;
  }
}

/**
 * Get publish rate
 */
export async function getPublishRate(days: number = 7): Promise<PublishRate> {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    let scrapedTotal = 0;
    let publishedTotal = 0;

    // Iterate day by day to match Python backend logic
    for (let i = 0; i < days; i++) {
      const day = new Date(today);
      day.setDate(today.getDate() - (days - i - 1));

      const nextDay = new Date(day);
      nextDay.setDate(day.getDate() + 1);

      // Count universities scraped (created) on this specific day
      const [scrapedResult] = await db
        .select({ count: count() })
        .from(schema.universities)
        .where(
          and(
            gte(schema.universities.createdAt, day.toISOString()),
            lt(schema.universities.createdAt, nextDay.toISOString())
          )
        );

      // Count universities published on this specific day
      const [publishedResult] = await db
        .select({ count: count() })
        .from(schema.universities)
        .where(
          and(
            eq(schema.universities.status, UniversityStatus.PUBLISHED),
            gte(schema.universities.updatedAt, day.toISOString()),
            lt(schema.universities.updatedAt, nextDay.toISOString())
          )
        );

      scrapedTotal += scrapedResult?.count ?? 0;
      publishedTotal += publishedResult?.count ?? 0;
    }

    const publishRate =
      scrapedTotal > 0 ? (publishedTotal / scrapedTotal) * 100 : 0;
    let status = "Moderate";
    if (publishRate > 80) {
      status = "Good";
    } else if (publishRate < 50) {
      status = "Low";
    }

    return {
      publish_rate: Math.round(publishRate * 100) / 100,
      status,
    };
  } catch (error) {
    console.error("Error fetching publish rate:", error);
    throw error;
  }
}
