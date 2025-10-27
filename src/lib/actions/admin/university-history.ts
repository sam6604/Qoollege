"use server";

import { db } from "@/db/db";
import { universityEditHistory, user } from "@/db/schema";
import { and, eq, gte, lte, desc, asc, sql } from "drizzle-orm";
import type {
  UniversityHistoryEntry,
  HistoryFilters,
  HistoryResponse,
  ChangeType,
  EntityType,
  FieldChange,
} from "@/types/university-history";
import getUserServer from "@/utils/get-user-server";
import { headers } from "next/headers";

/**
 * Create a single history entry
 */
export async function createHistoryEntry(
  universityId: string,
  userId: string,
  changeType: ChangeType,
  entityType: EntityType,
  fieldChanges: Record<string, FieldChange>,
  entityId?: string | null,
  metadata?: Record<string, any> | null
): Promise<void> {
  try {
    await db.insert(universityEditHistory).values({
      id: crypto.randomUUID(),
      universityId,
      userId,
      changeType,
      entityType,
      entityId: entityId || null,
      fieldChanges,
      metadata: metadata || null,
      createdAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Error creating history entry:", error);
    throw error;
  }
}

/**
 * Create multiple history entries in batch
 */
export async function createBulkHistoryEntries(
  entries: Array<{
    universityId: string;
    userId: string;
    changeType: ChangeType;
    entityType: EntityType;
    fieldChanges: Record<string, FieldChange>;
    entityId?: string | null;
    metadata?: Record<string, any> | null;
  }>
): Promise<void> {
  if (entries.length === 0) return;

  try {
    await db.insert(universityEditHistory).values(
      entries.map((entry) => ({
        id: crypto.randomUUID(),
        universityId: entry.universityId,
        userId: entry.userId,
        changeType: entry.changeType,
        entityType: entry.entityType,
        entityId: entry.entityId || null,
        fieldChanges: entry.fieldChanges,
        metadata: entry.metadata || null,
        createdAt: new Date().toISOString(),
      }))
    );
  } catch (error) {
    console.error("Error creating bulk history entries:", error);
    throw error;
  }
}

/**
 * Get university history with filters and pagination
 */
export async function getUniversityHistory(
  universityId: string,
  filters?: HistoryFilters,
  skip: number = 0,
  limit: number = 20
): Promise<HistoryResponse> {
  const headersList = await headers();
  const userData = await getUserServer(headersList);

  if (!userData) {
    throw new Error("Unauthorized");
  }

  const roles = Array.isArray(userData.roles)
    ? userData.roles.map((role: { role: string }) => role.role)
    : [];

  if (!roles.includes("STAFF") && !roles.includes("SUPERUSER")) {
    throw new Error("Not authorized to view history");
  }

  try {
    // Build where conditions
    const conditions = [eq(universityEditHistory.universityId, universityId)];

    if (filters?.changeType) {
      conditions.push(eq(universityEditHistory.changeType, filters.changeType));
    }

    if (filters?.entityType) {
      conditions.push(eq(universityEditHistory.entityType, filters.entityType));
    }

    if (filters?.userId) {
      conditions.push(eq(universityEditHistory.userId, filters.userId));
    }

    if (filters?.startDate) {
      conditions.push(gte(universityEditHistory.createdAt, filters.startDate));
    }

    if (filters?.endDate) {
      conditions.push(lte(universityEditHistory.createdAt, filters.endDate));
    }

    // Get total count
    const countResult = await db
      .select({ count: sql<number>`COUNT(*)` })
      .from(universityEditHistory)
      .where(conditions.length > 0 ? and(...conditions) : undefined);

    const totalCount = Number(countResult[0]?.count || 0);

    // Get paginated results with user info
    const results = await db
      .select({
        id: universityEditHistory.id,
        universityId: universityEditHistory.universityId,
        userId: universityEditHistory.userId,
        changeType: universityEditHistory.changeType,
        entityType: universityEditHistory.entityType,
        entityId: universityEditHistory.entityId,
        fieldChanges: universityEditHistory.fieldChanges,
        metadata: universityEditHistory.metadata,
        createdAt: universityEditHistory.createdAt,
        userName: sql<string>`COALESCE(${user.firstName} || ' ' || NULLIF(${user.lastName}, ''), ${user.firstName}, ${user.lastName}, '')`,
        userEmail: user.email,
      })
      .from(universityEditHistory)
      .leftJoin(user, eq(universityEditHistory.userId, user.id))
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(universityEditHistory.createdAt))
      .limit(limit)
      .offset(skip);

    const totalPages = Math.ceil(totalCount / limit);

    return {
      count: results.length,
      results: results.map((r) => ({
        ...r,
        changeType: r.changeType as ChangeType,
        entityType: r.entityType as EntityType,
        fieldChanges: r.fieldChanges as Record<string, FieldChange>,
        metadata: r.metadata as Record<string, any> | null,
        userName: r.userName || undefined,
        userEmail: r.userEmail || undefined,
      })),
      page: Math.floor(skip / limit) + 1,
      totalPages,
      totalCount,
    };
  } catch (error) {
    console.error("Error fetching university history:", error);
    throw error;
  }
}

