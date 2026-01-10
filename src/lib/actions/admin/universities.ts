"use server";

import { db } from "@/db/db";
import {
  generateSlugForUniversity,
  generateSlugWithRetry,
} from "@/lib/actions/university/university-slug";
import {
  universities,
  programs,
  athletics,
  extracurriculars,
  sources,
  user,
  universitiesExtraData,
  pricingRules,
  flatFeePricingRules,
  userRoles,
  universityComments,
  universityCommentMentions,
} from "@/db/schema";
import {
  eq,
  and,
  or,
  ilike,
  desc,
  asc,
  sql,
  inArray,
  exists,
} from "drizzle-orm";
import { revalidatePath } from "next/cache";
import getUserServer from "@/utils/get-user-server";
import { headers } from "next/headers";
import { createBulkHistoryEntries } from "./university-history";
import { compareObjects } from "@/lib/utils/history-helpers";
import { sendEmail } from "@/lib/email";
import { CommentNotificationEmail } from "@/emails/comment-notification";
import type {
  ChangeType,
  EntityType,
  FieldChange,
} from "@/types/university-history";
import type {
  UniversityUpdatePayload,
  ProgramUpdateInput,
  AthleticUpdateInput,
  ExtracurricularUpdateInput,
  UniversityDTO,
  StateWithCounts,
} from "@/types/admin/universities";
import { MAX_COMMENT_LENGTH } from "@/lib/constants/comments";
import { notifyCommentMention } from "@/lib/services/notifications/comment-notifications";
import { NotificationEntityType } from "@/constants/notification-entity-type";
import { isValidSlug } from "@/lib/utils/slug-validation";

// Type definitions inferred from Drizzle schema
type UniversityInsert = typeof universities.$inferInsert;
type UniversitySelect = typeof universities.$inferSelect;
type ProgramInsert = typeof programs.$inferInsert;
type ProgramSelect = typeof programs.$inferSelect;
type AthleticInsert = typeof athletics.$inferInsert;
type AthleticSelect = typeof athletics.$inferSelect;
type ExtracurricularInsert = typeof extracurriculars.$inferInsert;
type ExtracurricularSelect = typeof extracurriculars.$inferSelect;
type SourceSelect = typeof sources.$inferSelect;

// Types moved to @/types/admin/universities

// Helper function to transform university data to match API format
type TransformInput = UniversitySelect & {
  programs?: Array<ProgramUpdateInput & { id: string }>;
  athletics?: Array<AthleticUpdateInput & { id: string }>;
  extracurriculars?: Array<ExtracurricularUpdateInput & { id: string }>;
};

function transformUniversityData(uni: TransformInput): UniversityDTO {
  return {
    id: uni.id,
    slug: uni.slug,
    version: uni.version,
    unid: uni.id, // Using id as unid
    s_card_id: uni.sCardId,
    name: uni.name,
    status: uni.status,
    university_group: uni.universityGroup,
    campus_setting: uni.campusSetting,
    school_size: uni.schoolSize,
    is_rigor: uni.isRigor,
    website: uni.website,
    contact: {
      phone: uni.contactPhone,
      email: uni.contactEmail,
    },
    media: {
      logo_url: uni.logoUrl,
      banner_image_url: uni.bannerImageUrl,
    },
    location: {
      city: uni.city,
      state: uni.state,
      region: uni.region,
      division: uni.division,
      address: uni.address,
      latitude: uni.latitude,
      longitude: uni.longitude,
    },
    academics: {
      ownership: uni.ownership,
      application_methods: {
        common_app_url: uni.commonAppUrl,
        institution_url: uni.institutionUrl,
      },
      deadline: {
        early_action: uni.earlyActionDeadline,
        regular: uni.regularDeadline,
        transfer: uni.transferDeadline,
      },
      admission_rate: uni.admissionRate,
      graduation_rate: uni.graduationRate,
      cost_per_credit: {
        in_state: null,
        out_of_state: null,
      },
    },
    admissions: {
      optional: uni.satOptional,
      SAT: {
        min: uni.satMin,
        avg: uni.satAvg,
        perc25: uni.satPerc25,
        perc50: uni.satPerc50,
        perc75: uni.satPerc75,
      },
      ACT: {
        min: uni.actMin,
        avg: uni.actAvg,
        perc25: uni.actPerc25,
        perc50: uni.actPerc50,
        perc75: uni.actPerc75,
      },
      CGPA: {
        min: uni.cgpaMin,
        avg: uni.cgpaAvg,
        perc25: uni.cgpaPerc25,
        perc50: uni.cgpaPerc50,
        perc75: uni.cgpaPerc75,
      },
    },
    programs: uni.programs || [],
    athletics: uni.athletics || [],
    extracurriculars: uni.extracurriculars || [],
    public_tags: uni.publicTags || null,
    internal_tags: uni.internalTags || null,
  };
}

/**
 * Get university groups (distinct values)
 */
export async function getUniversityGroups(): Promise<string[]> {
  try {
    const result = await db
      .selectDistinct({ universityGroup: universities.universityGroup })
      .from(universities)
      .where(sql`${universities.universityGroup} IS NOT NULL`);

    return result.map((r) => r.universityGroup).filter(Boolean) as string[];
  } catch (error) {
    console.error("Error fetching university groups:", error);
    return [];
  }
}

/**
 * Get all unique internal tags from universities
 * Uses PostgreSQL's JSONB functions to efficiently extract unique tags
 * Note: jsonb_array_elements_text() doesn't have a direct Drizzle query builder equivalent,
 * so we use Drizzle's sql template literal for this PostgreSQL-specific operation
 */
export async function getInternalTags(): Promise<string[]> {
  try {
    // Use Drizzle's query builder with sql`` for PostgreSQL-specific JSONB operations
    const result = await db
      .selectDistinct({
        tag: sql<string>`jsonb_array_elements_text(${universities.internalTags})`.as(
          "tag"
        ),
      })
      .from(universities)
      .where(
        and(
          sql`${universities.internalTags} IS NOT NULL`,
          sql`jsonb_array_length(${universities.internalTags}) > 0`
        )
      )
      .orderBy(sql`tag`);

    return result.map((r) => r.tag);
  } catch (error) {
    console.error("Error fetching internal tags:", error);
    return [];
  }
}

/**
 * Get all states with university counts
 */
export async function getStatesWithCounts(): Promise<StateWithCounts[]> {
  const headersList = await headers();
  const userData = await getUserServer(headersList);

  if (!userData) {
    throw new Error("Unauthorized");
  }

  const roles = Array.isArray(userData.roles)
    ? userData.roles.map((role: { role: string }) => role.role)
    : [];
  const isSuperuser = roles.includes("STAFF") || roles.includes("SUPERUSER");

  try {
    const result = await db
      .select({
        state: universities.state,
        published: sql<number>`COUNT(CASE WHEN ${universities.status} = 'PUBLISHED' THEN 1 END)`,
        ready: sql<number>`COUNT(CASE WHEN ${universities.status} = 'READY' THEN 1 END)`,
      })
      .from(universities)
      .where(sql`${universities.state} IS NOT NULL`)
      .groupBy(universities.state);

    // Load US states mapping (full list so filters & dropdowns always show all states)
    const statesMapping: Record<string, string> = {
      AL: "Alabama",
      AK: "Alaska",
      AZ: "Arizona",
      AR: "Arkansas",
      CA: "California",
      CO: "Colorado",
      CT: "Connecticut",
      DE: "Delaware",
      FL: "Florida",
      GA: "Georgia",
      HI: "Hawaii",
      ID: "Idaho",
      IL: "Illinois",
      IN: "Indiana",
      IA: "Iowa",
      KS: "Kansas",
      KY: "Kentucky",
      LA: "Louisiana",
      ME: "Maine",
      MD: "Maryland",
      MA: "Massachusetts",
      MI: "Michigan",
      MN: "Minnesota",
      MS: "Mississippi",
      MO: "Missouri",
      MT: "Montana",
      NE: "Nebraska",
      NV: "Nevada",
      NH: "New Hampshire",
      NJ: "New Jersey",
      NM: "New Mexico",
      NY: "New York",
      NC: "North Carolina",
      ND: "North Dakota",
      OH: "Ohio",
      OK: "Oklahoma",
      OR: "Oregon",
      PA: "Pennsylvania",
      RI: "Rhode Island",
      SC: "South Carolina",
      SD: "South Dakota",
      TN: "Tennessee",
      TX: "Texas",
      UT: "Utah",
      VT: "Vermont",
      VA: "Virginia",
      WA: "Washington",
      WV: "West Virginia",
      WI: "Wisconsin",
      WY: "Wyoming",
    };

    // Build a quick lookup of counts from the query
    const countsByState = new Map<
      string,
      { published: number; ready: number }
    >();

    for (const row of result) {
      if (!row.state) continue;
      countsByState.set(row.state, {
        published: Number(row.published) || 0,
        ready: Number(row.ready) || 0,
      });
    }

    // Return all US states (even if they currently have zero universities)
    return Object.entries(statesMapping).map(([abb, name]) => {
      const counts = countsByState.get(abb);

      return {
        state: name,
        abb,
        ...(isSuperuser
          ? {
              published: counts?.published ?? 0,
              ready: counts?.ready ?? 0,
            }
          : {}),
      } as StateWithCounts;
    });
  } catch (error) {
    console.error("Error fetching states:", error);
    return [];
  }
}

/**
 * Get universities grid with filters and pagination
 */
export async function getUniversitiesGrid({
  universityName,
  status: statusFilter,
  assignedTo,
  state: stateFilter,
  hasPrograms,
  hasAthletics,
  universityGroup,
  internalTags,
  gender,
  sortBy = "name",
  skip = 0,
  limit = 10,
}: {
  universityName?: string;
  status?: string;
  assignedTo?: string;
  state?: string;
  hasPrograms?: boolean;
  hasAthletics?: boolean;
  universityGroup?: string;
  internalTags?: string;
  gender?: string;
  sortBy?: "name" | "schoolSize" | "admissionRate";
  skip?: number;
  limit?: number;
}) {
  const headersList = await headers();
  const userData = await getUserServer(headersList);

  if (!userData) {
    throw new Error("Unauthorized");
  }

  const roles = Array.isArray(userData.roles)
    ? userData.roles.map((role: { role: string }) => role.role)
    : [];
  const isStaffOrSuperuser =
    roles.includes("STAFF") || roles.includes("SUPERUSER");

  try {
    // Build where conditions
    const conditions = [];

    // Role-based filtering
    if (!isStaffOrSuperuser) {
      conditions.push(eq(universities.status, "PUBLISHED"));
    }

    // Name search - includes name, public tags, and internal tags
    // Split search into parts for multi-word support (same as user-facing search)
    if (universityName) {
      const searchTerm = universityName.toLowerCase().trim();
      const searchParts = searchTerm.split(/\s+/);

      // For each word, add a condition
      searchParts.forEach((part) => {
        const nameCondition = ilike(universities.name, `%${part}%`);

        // Check if the search term exists in public_tags JSONB array
        const publicTagCondition = sql`EXISTS (
          SELECT 1 FROM jsonb_array_elements_text(${universities.publicTags}) AS tag
          WHERE LOWER(tag) LIKE LOWER(${`%${part}%`})
        )`;

        // Check if the search term exists in internal_tags JSONB array
        const internalTagCondition = sql`EXISTS (
          SELECT 1 FROM jsonb_array_elements_text(${universities.internalTags}) AS tag
          WHERE LOWER(tag) LIKE LOWER(${`%${part}%`})
        )`;

        // Match if name OR public tags OR internal tags contain the search term
        conditions.push(
          or(nameCondition, publicTagCondition, internalTagCondition)
        );
      });
    }

    // Status filter
    if (statusFilter) {
      const statuses = statusFilter.split(",");
      conditions.push(inArray(universities.status, statuses));
    }

    // State filter
    if (stateFilter) {
      const states = stateFilter.split(",");
      conditions.push(inArray(universities.state, states));
    }

    // Assigned to filter
    if (assignedTo) {
      conditions.push(eq(universities.assignedTo, assignedTo));
    }

    // University group filter
    if (universityGroup) {
      conditions.push(eq(universities.universityGroup, universityGroup.trim()));
    }

    // Internal tags filter - use PostgreSQL's ?& operator for better performance
    // The ?& operator checks if JSONB array contains ALL specified elements
    if (internalTags && internalTags.trim()) {
      const tagsList = internalTags.split(",").map((t) => t.trim());

      // Use ?& operator: much faster than multiple EXISTS queries
      // Requires GIN index on internal_tags for optimal performance
      conditions.push(
        sql`${universities.internalTags} ?& ARRAY[${sql.join(
          tagsList.map((tag) => sql`${tag}`),
          sql`, `
        )}]`
      );
    }

    // Gender filter
    if (gender) {
      const validGenders = ["MALE", "FEMALE", "UNISEX"] as const;
      const genders = gender
        .split(",")
        .map((g) => g.trim().toUpperCase())
        .filter((g): g is "MALE" | "FEMALE" | "UNISEX" =>
          validGenders.includes(g as any)
        );
      if (genders.length > 0) {
        conditions.push(inArray(universities.genderAllowed, genders));
      }
    }

    // Build query
    let query = db
      .select({
        id: universities.id,
        slug: universities.slug,
        name: universities.name,
        state: universities.state,
        contactPhone: universities.contactPhone,
        contactEmail: universities.contactEmail,
        createdAt: universities.createdAt,
        updatedAt: universities.updatedAt,
        status: universities.status,
        universityGroup: universities.universityGroup,
        assignedToUser: {
          email: user.email,
        },
        createdByUser: {
          email: sql<string>`(SELECT email FROM "user" WHERE id = ${universities.createdBy})`,
        },
        approvedByUser: {
          email: sql<string>`(SELECT email FROM "user" WHERE id = ${universities.approvedBy})`,
        },
      })
      .from(universities)
      .leftJoin(user, eq(universities.assignedTo, user.id))
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .$dynamic();

    // Programs filter
    if (hasPrograms === true) {
      query = query.where(
        exists(
          db
            .select()
            .from(programs)
            .where(eq(programs.universityId, universities.id))
        )
      );
    } else if (hasPrograms === false) {
      query = query.where(
        sql`NOT EXISTS (SELECT 1 FROM ${programs} WHERE ${programs.universityId} = ${universities.id})`
      );
    }

    // Athletics filter
    if (hasAthletics === true) {
      query = query.where(
        exists(
          db
            .select()
            .from(athletics)
            .where(eq(athletics.universityId, universities.id))
        )
      );
    } else if (hasAthletics === false) {
      query = query.where(
        sql`NOT EXISTS (SELECT 1 FROM ${athletics} WHERE ${athletics.universityId} = ${universities.id})`
      );
    }

    // Get total count
    const countQuery = db
      .select({ count: sql<number>`COUNT(*)` })
      .from(universities)
      .where(conditions.length > 0 ? and(...conditions) : undefined);

    // Apply sorting based on sortBy parameter
    let orderedQuery = query;
    if (sortBy === "schoolSize") {
      // Sort by school size (nulls last), then by name
      orderedQuery = query.orderBy(
        sql`CASE WHEN ${universities.schoolSize} IS NULL THEN 1 ELSE 0 END`,
        desc(universities.schoolSize),
        asc(universities.name)
      );
    } else if (sortBy === "admissionRate") {
      // Sort by admission rate ascending (nulls last), then by name
      orderedQuery = query.orderBy(
        sql`CASE WHEN ${universities.admissionRate} IS NULL THEN 1 ELSE 0 END`,
        asc(universities.admissionRate),
        asc(universities.name)
      );
    } else {
      // Default: sort alphabetically by name
      orderedQuery = query.orderBy(asc(universities.name));
    }

    const [results, countResult] = await Promise.all([
      orderedQuery.limit(limit).offset(skip),
      countQuery,
    ]);

    const totalCount = Number(countResult[0]?.count || 0);
    const totalPages = Math.ceil(totalCount / limit);

    return {
      count: results.length,
      results: results.map((uni) => ({
        id: uni.id,
        slug: uni.slug,
        name: uni.name,
        state: uni.state,
        contact_phone: uni.contactPhone,
        contact_email: uni.contactEmail,
        created_at: uni.createdAt,
        updated_at: uni.updatedAt,
        status: uni.status,
        university_group: uni.universityGroup,
        assigned_to: uni.assignedToUser?.email || null,
        created_by: uni.createdByUser || null,
        approved_by: uni.approvedByUser || null,
      })),
      page: Math.floor(skip / limit) + 1,
      total_pages: totalPages,
      total_count: totalCount,
    };
  } catch (error) {
    console.error("Error fetching universities grid:", error);
    throw error;
  }
}

/**
 * Get university by ID
 */
export async function getUniversityById(
  universityId: string
): Promise<UniversityDTO> {
  try {
    const [university] = await db
      .select()
      .from(universities)
      .where(eq(universities.id, universityId))
      .limit(1);

    if (!university) {
      throw new Error("University not found");
    }

    // Fetch related data
    const [programsData, athleticsData, extracurricularsData] =
      await Promise.all([
        db
          .select()
          .from(programs)
          .where(eq(programs.universityId, universityId)),
        db
          .select()
          .from(athletics)
          .where(eq(athletics.universityId, universityId)),
        db
          .select()
          .from(extracurriculars)
          .where(eq(extracurriculars.universityId, universityId)),
      ]);

    return transformUniversityData({
      ...university,
      programs: programsData.map((p) => ({
        id: p.id,
        title: p.title,
        level: p.level,
        duration: p.duration,
        credits: p.credits,
        cip_code: p.cipCode,
        pricing_type: p.pricingType,
        flat_fee_in_state: p.flatFeeInState,
        flat_fee_out_of_state: p.flatFeeOutOfState,
      })),
      athletics: athleticsData.map((a) => ({
        id: a.id,
        title: a.title,
        gender: a.gender,
        division: a.division,
      })),
      extracurriculars: extracurricularsData.map((e) => ({
        id: e.id,
        title: e.title,
      })),
    });
  } catch (error) {
    console.error("Error fetching university:", error);
    throw error;
  }
}

/**
 * Get university by slug
 */
export async function getUniversityBySlug(
  slug: string
): Promise<UniversityDTO | null> {
  try {
    // Validate slug format to prevent injection and info leakage
    if (!isValidSlug(slug)) {
      return null;
    }

    const [university] = await db
      .select()
      .from(universities)
      .where(eq(universities.slug, slug))
      .limit(1);

    if (!university) {
      return null;
    }

    const universityId = university.id;

    // Fetch related data
    const [programsData, athleticsData, extracurricularsData] =
      await Promise.all([
        db
          .select()
          .from(programs)
          .where(eq(programs.universityId, universityId)),
        db
          .select()
          .from(athletics)
          .where(eq(athletics.universityId, universityId)),
        db
          .select()
          .from(extracurriculars)
          .where(eq(extracurriculars.universityId, universityId)),
      ]);

    return transformUniversityData({
      ...university,
      programs: programsData.map((p) => ({
        id: p.id,
        title: p.title,
        level: p.level,
        duration: p.duration,
        credits: p.credits,
        cip_code: p.cipCode,
        pricing_type: p.pricingType,
        flat_fee_in_state: p.flatFeeInState,
        flat_fee_out_of_state: p.flatFeeOutOfState,
      })),
      athletics: athleticsData.map((a) => ({
        id: a.id,
        title: a.title,
        gender: a.gender,
        division: a.division,
      })),
      extracurriculars: extracurricularsData.map((e) => ({
        id: e.id,
        title: e.title,
      })),
    });
  } catch (error) {
    console.error("Error fetching university by slug:", error);
    return null;
  }
}

/**
 * Get university slug by ID (helper for revalidation paths)
 */
export async function getUniversitySlugById(
  universityId: string
): Promise<string | null> {
  try {
    const [university] = await db
      .select({ slug: universities.slug })
      .from(universities)
      .where(eq(universities.id, universityId))
      .limit(1);

    return university?.slug || null;
  } catch (error) {
    console.error("Error fetching university slug:", error);
    return null;
  }
}

/**
 * Get university sources by ID
 */
export async function getUniversitySources(
  universityId: string
): Promise<SourceSelect[]> {
  try {
    // Check if university exists
    const [university] = await db
      .select()
      .from(universities)
      .where(eq(universities.id, universityId))
      .limit(1);

    if (!university) {
      throw new Error("University not found");
    }

    const sourcesData = await db
      .select()
      .from(sources)
      .where(eq(sources.universityId, universityId));

    return sourcesData;
  } catch (error) {
    console.error("Error fetching university sources:", error);
    return [];
  }
}

/**
 * Update university
 */
export async function updateUniversity(
  universityId: string,
  universityData: UniversityUpdatePayload
) {
  const headersList = await headers();
  const userData = await getUserServer(headersList);
  

  if (!userData) {
    throw new Error("Unauthorized");
  }

  const roles = Array.isArray(userData.roles)
    ? userData.roles.map((role: { role: string }) => role.role)
    : [];

  if (!roles.includes("STAFF") && !roles.includes("SUPERUSER")) {
    throw new Error("Not authorized to update universities");
  }

  try {
    // Get existing university and all related data in parallel
    const [
      existingUniResult,
      existingPrograms,
      existingAthletics,
      existingExtracurriculars,
    ] = await Promise.all([
      db
        .select()
        .from(universities)
        .where(eq(universities.id, universityId))
        .limit(1),
      db.select().from(programs).where(eq(programs.universityId, universityId)),
      db
        .select()
        .from(athletics)
        .where(eq(athletics.universityId, universityId)),
      db
        .select()
        .from(extracurriculars)
        .where(eq(extracurriculars.universityId, universityId)),
    ]);

    const [existingUni] = existingUniResult;
    if (!existingUni) {
      throw new Error("University not found");
    }

    // Prepare program operations
    const existingProgramIds = new Set(
      universityData.programs
        .filter(
          (p): p is ProgramUpdateInput & { id: string } =>
            !!p.id && typeof p.id === "string"
        )
        .map((p) => p.id)
    );
    const programsToDelete = existingPrograms.filter(
      (p) => !existingProgramIds.has(p.id)
    );

    const programsToUpdate = universityData.programs.filter(
      (p): p is ProgramUpdateInput & { id: string } =>
        !!p.id && typeof p.id === "string"
    );
    const programsToInsert = universityData.programs.filter(
      (p): p is ProgramUpdateInput => !p.id
    );

    // Prepare athletics operations
    const athleticsData: AthleticUpdateInput[] = universityData.athletics || [];
    const athleticsToInsert = athleticsData.filter(
      (a) => !a.id || a.id.startsWith("temp-")
    );

    // Prepare extracurriculars operations
    const extracurricularsData: ExtracurricularUpdateInput[] =
      universityData.extracurriculars || [];
    const extracurricularsToInsert = extracurricularsData.filter(
      (e) => !e.id || e.id.startsWith("temp-")
    );

    // Prepare all operations to run in parallel
    const operations: Promise<unknown>[] = [];
          // Check if slug needs to be updated
          const needsSlugUpdate = 
          existingUni.name !== universityData.name ||
          existingUni.city !== universityData.city ||
          existingUni.state !== universityData.state;
    
        // Prepare update data
        const updateData = {
          name: universityData.name,
          website: universityData.website,
          contactPhone: universityData.contact_phone,
          contactEmail: universityData.contact_email,
          logoUrl: universityData.logo_url,
          bannerImageUrl: universityData.banner_image_url,
          city: universityData.city,
          state: universityData.state,
          region: universityData.region,
          division: universityData.division,
          address: universityData.address,
          latitude: universityData.latitude,
          longitude: universityData.longitude,
          ownership: universityData.ownership,
          commonAppUrl: universityData.common_app_url,
          institutionUrl: universityData.institution_url,
          admissionRate: universityData.admission_rate,
          graduationRate: universityData.graduation_rate,
          earlyActionDeadline: universityData.early_action_deadline,
          regularDeadline: universityData.regular_deadline,
          transferDeadline: universityData.transfer_deadline,
          satOptional: universityData.sat_optional ?? undefined,
          satMin: universityData.sat_min,
          satAvg: universityData.sat_avg,
          satPerc25: universityData.sat_perc25,
          satPerc50: universityData.sat_perc50,
          satPerc75: universityData.sat_perc75,
          actMin: universityData.act_min,
          actAvg: universityData.act_avg,
          actPerc25: universityData.act_perc25,
          actPerc50: universityData.act_perc50,
          actPerc75: universityData.act_perc75,
          cgpaMin: universityData.cgpa_min,
          cgpaAvg: universityData.cgpa_avg,
          cgpaPerc25: universityData.cgpa_perc25,
          cgpaPerc50: universityData.cgpa_perc50,
          cgpaPerc75: universityData.cgpa_perc75,
          campusSetting: universityData.campus_setting,
          schoolSize: universityData.school_size,
          universityGroup: universityData.university_group,
          isRigor: universityData.is_rigor ?? undefined,
          publicTags: universityData.public_tags || [],
          internalTags: universityData.internal_tags || [],
          updatedBy: userData.id,
          updatedAt: new Date().toISOString(),
        } as Partial<UniversityInsert>;

        // 1. Update university main fields (with retry if slug needs update)
        if (needsSlugUpdate) {
          // Ensure state is provided (required for slug generation)
          if (!universityData.name || !universityData.state) {
            throw new Error("Name and state are required to generate slug");
          }
          // Generate slug optimistically with retry on collision
          await generateSlugWithRetry(
            (suffix) =>
              generateSlugForUniversity(
                universityData.name ?? "",
                universityData.state ?? "",
                universityData.city,
                suffix
              ),
            async (slug) => {
              await db
                .update(universities)
                .set({ ...updateData, slug })
                .where(eq(universities.id, universityId));
              return slug;
            }
          );
        } else {
          // No slug update needed, proceed with normal update
          operations.push(
            db
              .update(universities)
              .set(updateData)
              .where(eq(universities.id, universityId))
          );
        }

    // 2. Batch delete programs
    if (programsToDelete.length > 0) {
      operations.push(
        db.delete(programs).where(
          inArray(
            programs.id,
            programsToDelete.map((p) => p.id)
          )
        )
      );
    }

    // 3. Batch update programs
    if (programsToUpdate.length > 0) {
      operations.push(
        ...programsToUpdate.map((program) =>
          db
            .update(programs)
            .set({
              title: program.title,
              cipCode: program.cip_code,
              level: program.level,
              duration: program.duration,
              credits: program.credits,
              pricingType: program.pricing_type,
              flatFeeInState: program.flat_fee_in_state,
              flatFeeOutOfState: program.flat_fee_out_of_state,
            } as Partial<ProgramInsert>)
            .where(eq(programs.id, program.id))
        )
      );
    }

    // 4. Batch insert new programs
    if (programsToInsert.length > 0) {
      operations.push(
        db.insert(programs).values(
          programsToInsert.map((program) => ({
            id: crypto.randomUUID(),
            universityId: universityId,
            title: program.title,
            cipCode: program.cip_code,
            level: program.level,
            duration: program.duration,
            credits: program.credits,
            pricingType: program.pricing_type || "UNKNOWN",
            flatFeeInState: program.flat_fee_in_state,
            flatFeeOutOfState: program.flat_fee_out_of_state,
          })) as unknown as ProgramInsert[]
        )
      );
    }

    // 5. Handle athletics - ID-based updates
    const existingAthleticsIds = new Set(existingAthletics.map((a) => a.id));
    const incomingAthleticsIds = new Set(
      athleticsData
        .filter(
          (a): a is AthleticUpdateInput & { id: string } =>
            !!a.id && !a.id.startsWith("temp-")
        )
        .map((a) => a.id)
    );

    // Delete removed athletics
    const athleticsToDelete = existingAthletics.filter(
      (a) => !incomingAthleticsIds.has(a.id)
    );
    if (athleticsToDelete.length > 0) {
      operations.push(
        db.delete(athletics).where(
          inArray(
            athletics.id,
            athleticsToDelete.map((a) => a.id)
          )
        )
      );
    }

    // Update existing athletics
    const athleticsToUpdate = athleticsData.filter(
      (a: AthleticUpdateInput) =>
        a.id && !a.id.startsWith("temp-") && existingAthleticsIds.has(a.id)
    );
    for (const athletic of athleticsToUpdate) {
      operations.push(
        db
          .update(athletics)
          .set({
            title: athletic.title,
            gender: athletic.gender ?? undefined,
            division: athletic.division ?? undefined,
          })
          .where(eq(athletics.id, athletic.id as string))
      );
    }

    // Insert new athletics
    if (athleticsToInsert.length > 0) {
      operations.push(
        db.insert(athletics).values(
          athleticsToInsert.map((a) => ({
            id: crypto.randomUUID(),
            universityId: universityId,
            title: a.title,
            gender: a.gender,
            division: a.division,
          })) as unknown as AthleticInsert[]
        )
      );
    }

    // 6. Handle extracurriculars - ID-based updates
    const existingExtracurricularsIds = new Set(
      existingExtracurriculars.map((e) => e.id)
    );
    const incomingExtracurricularsIds = new Set(
      extracurricularsData
        .filter(
          (e): e is ExtracurricularUpdateInput & { id: string } =>
            !!e.id && !e.id.startsWith("temp-")
        )
        .map((e) => e.id)
    );

    // Delete removed extracurriculars
    const extracurricularsToDelete = existingExtracurriculars.filter(
      (e) => !incomingExtracurricularsIds.has(e.id)
    );
    if (extracurricularsToDelete.length > 0) {
      operations.push(
        db.delete(extracurriculars).where(
          inArray(
            extracurriculars.id,
            extracurricularsToDelete.map((e) => e.id)
          )
        )
      );
    }

    // Update existing extracurriculars
    const extracurricularsToUpdate = extracurricularsData.filter(
      (e): e is ExtracurricularUpdateInput & { id: string } =>
        !!e.id &&
        !e.id.startsWith("temp-") &&
        existingExtracurricularsIds.has(e.id)
    );
    for (const extracurricular of extracurricularsToUpdate) {
      operations.push(
        db
          .update(extracurriculars)
          .set({ title: extracurricular.title })
          .where(eq(extracurriculars.id, extracurricular.id as string))
      );
    }

    // Insert new extracurriculars
    if (extracurricularsToInsert.length > 0) {
      operations.push(
        db.insert(extracurriculars).values(
          extracurricularsToInsert.map((e) => ({
            id: crypto.randomUUID(),
            universityId: universityId,
            title: e.title,
          })) as unknown as ExtracurricularInsert[]
        )
      );
    }
    // Execute all operations in parallel
    await Promise.all(operations);

    // Fetch and return updated university with all related data in parallel
    const [
      updatedUni,
      fetchedPrograms,
      fetchedAthletics,
      fetchedExtracurriculars,
    ] = await Promise.all([
      db
        .select()
        .from(universities)
        .where(eq(universities.id, universityId))
        .limit(1)
        .then((rows) => rows[0]),
      db.select().from(programs).where(eq(programs.universityId, universityId)),
      db
        .select()
        .from(athletics)
        .where(eq(athletics.universityId, universityId)),
      db
        .select()
        .from(extracurriculars)
        .where(eq(extracurriculars.universityId, universityId)),
    ]);

    const data = transformUniversityData({
      ...updatedUni,
      programs: fetchedPrograms.map((p) => ({
        id: p.id,
        title: p.title,
        level: p.level,
        duration: p.duration,
        credits: p.credits,
        cip_code: p.cipCode,
        pricing_type: p.pricingType,
        flat_fee_in_state: p.flatFeeInState,
        flat_fee_out_of_state: p.flatFeeOutOfState,
      })),
      athletics: fetchedAthletics.map((a) => ({
        id: a.id,
        title: a.title,
        gender: a.gender,
        division: a.division,
      })),
      extracurriculars: fetchedExtracurriculars.map((e) => ({
        id: e.id,
        title: e.title,
      })),
    });

    // Track history changes
    const historyEntries: Array<{
      universityId: string;
      userId: string;
      changeType: ChangeType;
      entityType: EntityType;
      fieldChanges: Record<string, FieldChange>;
      entityId?: string | null;
      metadata?: Record<string, any> | null;
    }> = [];

    // Compare university fields for changes
    const oldUniData = {
      name: existingUni.name,
      website: existingUni.website,
      contactPhone: existingUni.contactPhone,
      contactEmail: existingUni.contactEmail,
      logoUrl: existingUni.logoUrl,
      bannerImageUrl: existingUni.bannerImageUrl,
      city: existingUni.city,
      state: existingUni.state,
      region: existingUni.region,
      division: existingUni.division,
      address: existingUni.address,
      latitude: existingUni.latitude,
      longitude: existingUni.longitude,
      ownership: existingUni.ownership,
      commonAppUrl: existingUni.commonAppUrl,
      institutionUrl: existingUni.institutionUrl,
      admissionRate: existingUni.admissionRate,
      graduationRate: existingUni.graduationRate,
      earlyActionDeadline: existingUni.earlyActionDeadline,
      regularDeadline: existingUni.regularDeadline,
      transferDeadline: existingUni.transferDeadline,
      satOptional: existingUni.satOptional,
      satMin: existingUni.satMin,
      satAvg: existingUni.satAvg,
      satPerc25: existingUni.satPerc25,
      satPerc50: existingUni.satPerc50,
      satPerc75: existingUni.satPerc75,
      actMin: existingUni.actMin,
      actAvg: existingUni.actAvg,
      actPerc25: existingUni.actPerc25,
      actPerc50: existingUni.actPerc50,
      actPerc75: existingUni.actPerc75,
      cgpaMin: existingUni.cgpaMin,
      cgpaAvg: existingUni.cgpaAvg,
      cgpaPerc25: existingUni.cgpaPerc25,
      cgpaPerc50: existingUni.cgpaPerc50,
      cgpaPerc75: existingUni.cgpaPerc75,
      campusSetting: existingUni.campusSetting,
      schoolSize: existingUni.schoolSize,
      universityGroup: existingUni.universityGroup,
      isRigor: existingUni.isRigor,
      status: existingUni.status,
    };

    const newUniData = {
      name: updatedUni.name,
      website: updatedUni.website,
      contactPhone: updatedUni.contactPhone,
      contactEmail: updatedUni.contactEmail,
      logoUrl: updatedUni.logoUrl,
      bannerImageUrl: updatedUni.bannerImageUrl,
      city: updatedUni.city,
      state: updatedUni.state,
      region: updatedUni.region,
      division: updatedUni.division,
      address: updatedUni.address,
      latitude: updatedUni.latitude,
      longitude: updatedUni.longitude,
      ownership: updatedUni.ownership,
      commonAppUrl: updatedUni.commonAppUrl,
      institutionUrl: updatedUni.institutionUrl,
      admissionRate: updatedUni.admissionRate,
      graduationRate: updatedUni.graduationRate,
      earlyActionDeadline: updatedUni.earlyActionDeadline,
      regularDeadline: updatedUni.regularDeadline,
      transferDeadline: updatedUni.transferDeadline,
      satOptional: updatedUni.satOptional,
      satMin: updatedUni.satMin,
      satAvg: updatedUni.satAvg,
      satPerc25: updatedUni.satPerc25,
      satPerc50: updatedUni.satPerc50,
      satPerc75: updatedUni.satPerc75,
      actMin: updatedUni.actMin,
      actAvg: updatedUni.actAvg,
      actPerc25: updatedUni.actPerc25,
      actPerc50: updatedUni.actPerc50,
      actPerc75: updatedUni.actPerc75,
      cgpaMin: updatedUni.cgpaMin,
      cgpaAvg: updatedUni.cgpaAvg,
      cgpaPerc25: updatedUni.cgpaPerc25,
      cgpaPerc50: updatedUni.cgpaPerc50,
      cgpaPerc75: updatedUni.cgpaPerc75,
      campusSetting: updatedUni.campusSetting,
      schoolSize: updatedUni.schoolSize,
      universityGroup: updatedUni.universityGroup,
      isRigor: updatedUni.isRigor,
      status: updatedUni.status,
    };

    // Check for status change
    if (oldUniData.status !== newUniData.status) {
      historyEntries.push({
        universityId,
        userId: userData.id,
        changeType: "STATUS_CHANGE",
        entityType: "UNIVERSITY",
        fieldChanges: {
          status: { old: oldUniData.status, new: newUniData.status },
        },
        entityId: null,
        metadata: null,
      });
    }

    // Compare all other university fields
    const universityChanges = compareObjects(oldUniData, newUniData, [
      "status",
    ]);
    if (Object.keys(universityChanges).length > 0) {
      historyEntries.push({
        universityId,
        userId: userData.id,
        changeType: "UNIVERSITY_UPDATE",
        entityType: "UNIVERSITY",
        fieldChanges: universityChanges,
        entityId: null,
        metadata: null,
      });
    }

    // Track program changes
    for (const program of programsToDelete) {
      historyEntries.push({
        universityId,
        userId: userData.id,
        changeType: "PROGRAM_DELETE",
        entityType: "PROGRAM",
        fieldChanges: {
          title: { old: program.title, new: null },
          level: { old: program.level, new: null },
          duration: { old: program.duration, new: null },
          credits: { old: program.credits, new: null },
          cipCode: { old: program.cipCode, new: null },
        },
        entityId: program.id,
        metadata: {
          title: program.title,
          level: program.level,
          duration: program.duration,
          credits: program.credits,
        },
      });
    }

    for (const program of programsToUpdate) {
      const oldProgram = existingPrograms.find((p) => p.id === program.id);
      if (oldProgram) {
        const programChanges = compareObjects(
          {
            title: oldProgram.title,
            level: oldProgram.level,
            duration: oldProgram.duration,
            credits: oldProgram.credits,
            cipCode: oldProgram.cipCode,
            pricingType: oldProgram.pricingType,
            flatFeeInState: oldProgram.flatFeeInState,
            flatFeeOutOfState: oldProgram.flatFeeOutOfState,
          },
          {
            title: program.title,
            level: program.level,
            duration: program.duration,
            credits: program.credits,
            cipCode: program.cip_code,
            pricingType: program.pricing_type,
            flatFeeInState: program.flat_fee_in_state,
            flatFeeOutOfState: program.flat_fee_out_of_state,
          }
        );
        if (Object.keys(programChanges).length > 0) {
          historyEntries.push({
            universityId,
            userId: userData.id,
            changeType: "PROGRAM_UPDATE",
            entityType: "PROGRAM",
            fieldChanges: programChanges,
            entityId: program.id,
            metadata: { title: program.title },
          });
        }
      }
    }

    for (const program of programsToInsert) {
      historyEntries.push({
        universityId,
        userId: userData.id,
        changeType: "PROGRAM_ADD",
        entityType: "PROGRAM",
        fieldChanges: {
          title: { old: null, new: program.title },
          level: { old: null, new: program.level },
          duration: { old: null, new: program.duration },
          credits: { old: null, new: program.credits },
          cipCode: { old: null, new: program.cip_code },
        },
        entityId: null,
        metadata: {
          title: program.title,
          level: program.level,
          duration: program.duration,
          credits: program.credits,
        },
      });
    }

    // Track athletics changes item by item (similar to programs)
    const athleticsArray = existingAthletics || [];
    const existingAthleticsMap = new Map(athleticsArray.map((a) => [a.id, a]));

    // incomingAthleticsIds already defined above in database operations section

    // Track deletes
    for (const oldAthletic of athleticsArray) {
      if (!incomingAthleticsIds.has(oldAthletic.id)) {
        historyEntries.push({
          universityId,
          userId: userData.id,
          changeType: "ATHLETICS_DELETE",
          entityType: "ATHLETICS",
          fieldChanges: {
            title: { old: oldAthletic.title, new: null },
            gender: { old: oldAthletic.gender, new: null },
            division: { old: oldAthletic.division, new: null },
          },
          entityId: oldAthletic.id,
          metadata: {
            title: oldAthletic.title,
            gender: oldAthletic.gender,
            division: oldAthletic.division,
          },
        });
      }
    }

    // Track adds
    for (const athletic of athleticsToInsert) {
      historyEntries.push({
        universityId,
        userId: userData.id,
        changeType: "ATHLETICS_ADD",
        entityType: "ATHLETICS",
        fieldChanges: {
          title: { old: null, new: athletic.title },
          gender: { old: null, new: athletic.gender },
          division: { old: null, new: athletic.division },
        },
        entityId: null,
        metadata: {
          title: athletic.title,
          gender: athletic.gender,
          division: athletic.division,
        },
      });
    }

    // Track updates - only for items that exist in both old and new
    for (const newAthletic of athleticsData) {
      // Skip temporary IDs for history tracking
      if (newAthletic.id?.startsWith("temp-")) continue;

      const oldAthletic = existingAthleticsMap.get(newAthletic.id as string);

      if (oldAthletic) {
        // Check for field changes
        const changes = compareObjects(
          {
            title: oldAthletic.title,
            gender: oldAthletic.gender,
            division: oldAthletic.division,
          },
          {
            title: newAthletic.title,
            gender: newAthletic.gender,
            division: newAthletic.division,
          }
        );

        if (Object.keys(changes).length > 0) {
          historyEntries.push({
            universityId,
            userId: userData.id,
            changeType: "ATHLETICS_UPDATE",
            entityType: "ATHLETICS",
            fieldChanges: changes,
            entityId: newAthletic.id,
            metadata: {
              title: newAthletic.title,
              gender: newAthletic.gender,
              division: newAthletic.division,
            },
          });
        }
      }
    }

    // Track extracurriculars changes item by item (similar to programs and athletics)
    const extracurricularsArray = existingExtracurriculars || [];
    const existingExtracurricularsMap = new Map(
      extracurricularsArray.map((e) => [e.id, e])
    );

    // incomingExtracurricularsIds already defined above in database operations section

    // Track deletes
    for (const oldExtracurricular of extracurricularsArray) {
      if (!incomingExtracurricularsIds.has(oldExtracurricular.id)) {
        historyEntries.push({
          universityId,
          userId: userData.id,
          changeType: "EXTRACURRICULARS_DELETE",
          entityType: "EXTRACURRICULAR",
          fieldChanges: {
            title: { old: oldExtracurricular.title, new: null },
          },
          entityId: oldExtracurricular.id,
          metadata: { title: oldExtracurricular.title },
        });
      }
    }

    // Track adds
    for (const extracurricular of extracurricularsToInsert) {
      historyEntries.push({
        universityId,
        userId: userData.id,
        changeType: "EXTRACURRICULARS_ADD",
        entityType: "EXTRACURRICULAR",
        fieldChanges: {
          title: { old: null, new: extracurricular.title },
        },
        entityId: null,
        metadata: { title: extracurricular.title },
      });
    }

    // Track updates - only for items that exist in both old and new
    for (const newExtracurricular of extracurricularsData) {
      // Skip temporary IDs for history tracking
      if (newExtracurricular.id?.startsWith("temp-")) continue;

      const oldExtracurricular = existingExtracurricularsMap.get(
        newExtracurricular.id as string
      );

      if (oldExtracurricular) {
        // Check for field changes
        const changes = compareObjects(
          { title: oldExtracurricular.title },
          { title: newExtracurricular.title }
        );

        if (Object.keys(changes).length > 0) {
          historyEntries.push({
            universityId,
            userId: userData.id,
            changeType: "EXTRACURRICULARS_UPDATE",
            entityType: "EXTRACURRICULAR",
            fieldChanges: changes,
            entityId: newExtracurricular.id,
            metadata: { title: newExtracurricular.title },
          });
        }
      }
    }

    // Create all history entries
    if (historyEntries.length > 0) {
      await createBulkHistoryEntries(historyEntries);
    }

    const slug = await getUniversitySlugById(universityId);
    if (slug) {
      revalidatePath(`/admin/universities/${slug}`);
      revalidatePath(`/admin/universities/${slug}/history`);
    }
    revalidatePath("/admin/universities");

    return data;
  } catch (error) {
    console.error("Error updating university:", error);
    throw error;
  }
}

/**
 * Assign universities to a user
 */
export async function assignUniversities(
  universityIds: string[],
  userId: string
) {
  const headersList = await headers();
  const userData = await getUserServer(headersList);

  if (!userData) {
    throw new Error("Unauthorized");
  }

  const roles = Array.isArray(userData.roles)
    ? userData.roles.map((role: { role: string }) => role.role)
    : [];

  if (!roles.includes("STAFF") && !roles.includes("SUPERUSER")) {
    throw new Error("Not authorized to assign universities");
  }

  try {
    // Verify user exists
    const [targetUser] = await db
      .select()
      .from(user)
      .where(eq(user.id, userId))
      .limit(1);

    if (!targetUser) {
      throw new Error("User not found");
    }

    // Update universities
    for (const universityId of universityIds) {
      await db
        .update(universities)
        .set({ assignedTo: userId })
        .where(eq(universities.id, universityId));
    }

    revalidatePath("/admin/universities");
    return { message: "Universities assigned successfully" };
  } catch (error) {
    console.error("Error assigning universities:", error);
    throw error;
  }
}

/**
 * Assign universities by filter criteria (for select all functionality)
 */
export async function assignUniversitiesByFilter(
  filters: {
    universityName?: string;
    status?: string;
    assignedTo?: string;
    state?: string;
    hasPrograms?: boolean;
    hasAthletics?: boolean;
    universityGroup?: string;
    internalTags?: string;
  },
  userId: string
): Promise<{ success: boolean; error?: string; count?: number }> {
  const headersList = await headers();
  const userData = await getUserServer(headersList);

  if (!userData) {
    return { success: false, error: "Unauthorized" };
  }

  const roles = Array.isArray(userData.roles)
    ? userData.roles.map((role: { role: string }) => role.role)
    : [];

  if (!roles.includes("STAFF") && !roles.includes("SUPERUSER")) {
    return { success: false, error: "Not authorized to assign universities" };
  }

  try {
    // Verify user exists
    const [targetUser] = await db
      .select()
      .from(user)
      .where(eq(user.id, userId))
      .limit(1);

    if (!targetUser) {
      return { success: false, error: "User not found" };
    }

    // Build where conditions (same logic as getUniversitiesGrid)
    const conditions = [];
    const isStaffOrSuperuser =
      roles.includes("STAFF") || roles.includes("SUPERUSER");

    // Role-based filtering
    if (!isStaffOrSuperuser) {
      conditions.push(eq(universities.status, "PUBLISHED"));
    }

    // Name search
    if (filters.universityName) {
      conditions.push(ilike(universities.name, `%${filters.universityName}%`));
    }

    // Status filter
    if (filters.status) {
      const statuses = filters.status.split(",");
      conditions.push(inArray(universities.status, statuses));
    }

    // State filter
    if (filters.state) {
      const states = filters.state.split(",");
      conditions.push(inArray(universities.state, states));
    }

    // Assigned to filter
    if (filters.assignedTo) {
      conditions.push(eq(universities.assignedTo, filters.assignedTo));
    }

    // University group filter
    if (filters.universityGroup) {
      conditions.push(
        eq(universities.universityGroup, filters.universityGroup.trim())
      );
    }

    // Internal tags filter
    if (filters.internalTags && filters.internalTags.trim()) {
      const tagsList = filters.internalTags.split(",").map((t) => t.trim());

      tagsList.forEach((tag) => {
        const tagCondition = sql`EXISTS (
          SELECT 1 FROM jsonb_array_elements_text(${universities.internalTags}) AS internal_tag
          WHERE internal_tag = ${tag}
        )`;
        conditions.push(tagCondition);
      });
    }

    // Build base query for update
    let updateQuery = db
      .update(universities)
      .set({ assignedTo: userId })
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .$dynamic();

    // Programs filter (using subquery)
    if (filters.hasPrograms === true) {
      updateQuery = updateQuery.where(
        exists(
          db
            .select()
            .from(programs)
            .where(eq(programs.universityId, universities.id))
        )
      );
    } else if (filters.hasPrograms === false) {
      updateQuery = updateQuery.where(
        sql`NOT EXISTS (SELECT 1 FROM ${programs} WHERE ${programs.universityId} = ${universities.id})`
      );
    }

    // Athletics filter (using subquery)
    if (filters.hasAthletics === true) {
      updateQuery = updateQuery.where(
        exists(
          db
            .select()
            .from(athletics)
            .where(eq(athletics.universityId, universities.id))
        )
      );
    } else if (filters.hasAthletics === false) {
      updateQuery = updateQuery.where(
        sql`NOT EXISTS (SELECT 1 FROM ${athletics} WHERE ${athletics.universityId} = ${universities.id})`
      );
    }

    // Execute update
    await updateQuery;

    // Get count of updated universities (build same conditions for count query)
    const countConditions = [...conditions];
    let countQuery = db
      .select({ count: sql<number>`COUNT(*)` })
      .from(universities)
      .where(countConditions.length > 0 ? and(...countConditions) : undefined)
      .$dynamic();

    if (filters.hasPrograms === true) {
      countQuery = countQuery.where(
        exists(
          db
            .select()
            .from(programs)
            .where(eq(programs.universityId, universities.id))
        )
      );
    } else if (filters.hasPrograms === false) {
      countQuery = countQuery.where(
        sql`NOT EXISTS (SELECT 1 FROM ${programs} WHERE ${programs.universityId} = ${universities.id})`
      );
    }

    if (filters.hasAthletics === true) {
      countQuery = countQuery.where(
        exists(
          db
            .select()
            .from(athletics)
            .where(eq(athletics.universityId, universities.id))
        )
      );
    } else if (filters.hasAthletics === false) {
      countQuery = countQuery.where(
        sql`NOT EXISTS (SELECT 1 FROM ${athletics} WHERE ${athletics.universityId} = ${universities.id})`
      );
    }

    const countResult = await countQuery;
    const count = Number(countResult[0]?.count || 0);

    revalidatePath("/admin/universities");
    return { success: true, count };
  } catch (error) {
    console.error("Error assigning universities by filter:", error);
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Failed to assign universities",
    };
  }
}

/**
 * Request approval for universities
 */
export async function requestApproval(universityIds: string[]) {
  const headersList = await headers();
  const userData = await getUserServer(headersList);

  if (!userData) {
    throw new Error("Unauthorized");
  }

  const roles = Array.isArray(userData.roles)
    ? userData.roles.map((role: { role: string }) => role.role)
    : [];

  if (!roles.includes("STAFF") && !roles.includes("SUPERUSER")) {
    throw new Error("Not authorized to request approval");
  }

  try {
    const historyEntries: Array<{
      universityId: string;
      userId: string;
      changeType: ChangeType;
      entityType: EntityType;
      fieldChanges: Record<string, FieldChange>;
      entityId?: string | null;
      metadata?: Record<string, any> | null;
    }> = [];

    for (const universityId of universityIds) {
      // Fetch current status before updating
      const [existingUni] = await db
        .select()
        .from(universities)
        .where(eq(universities.id, universityId))
        .limit(1);

      if (existingUni && existingUni.status !== "PENDING_APPROVAL") {
        // Track status change
        historyEntries.push({
          universityId,
          userId: userData.id,
          changeType: "STATUS_CHANGE",
          entityType: "UNIVERSITY",
          fieldChanges: {
            status: { old: existingUni.status, new: "PENDING_APPROVAL" },
          },
          entityId: null,
          metadata: { action: "request_approval" },
        });
      }

      await db
        .update(universities)
        .set({
          status: "PENDING_APPROVAL",
          updatedBy: userData.id,
          updatedAt: new Date().toISOString(),
        })
        .where(eq(universities.id, universityId));
    }

    // Create history entries
    if (historyEntries.length > 0) {
      await createBulkHistoryEntries(historyEntries);
    }

    revalidatePath("/admin/universities");
    return { message: "Universities requested for approval successfully" };
  } catch (error) {
    console.error("Error requesting approval:", error);
    throw error;
  }
}

/**
 * Approve universities
 */
export async function approveUniversities(universityIds: string[]) {
  const headersList = await headers();
  const userData = await getUserServer(headersList);

  if (!userData) {
    throw new Error("Unauthorized");
  }

  const roles = Array.isArray(userData.roles)
    ? userData.roles.map((role: { role: string }) => role.role)
    : [];

  if (!roles.includes("STAFF") && !roles.includes("SUPERUSER")) {
    throw new Error("Not authorized to approve universities");
  }

  try {
    const historyEntries: Array<{
      universityId: string;
      userId: string;
      changeType: ChangeType;
      entityType: EntityType;
      fieldChanges: Record<string, FieldChange>;
      entityId?: string | null;
      metadata?: Record<string, any> | null;
    }> = [];

    for (const universityId of universityIds) {
      // Fetch current status before updating
      const [existingUni] = await db
        .select()
        .from(universities)
        .where(eq(universities.id, universityId))
        .limit(1);

      if (existingUni && existingUni.status !== "PUBLISHED") {
        // Track status change
        historyEntries.push({
          universityId,
          userId: userData.id,
          changeType: "STATUS_CHANGE",
          entityType: "UNIVERSITY",
          fieldChanges: {
            status: { old: existingUni.status, new: "PUBLISHED" },
          },
          entityId: null,
          metadata: { action: "approve" },
        });
      }

      await db
        .update(universities)
        .set({
          status: "PUBLISHED",
          approvedBy: userData.id,
          updatedBy: userData.id,
          approvedAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        })
        .where(eq(universities.id, universityId));
    }

    // Create history entries
    if (historyEntries.length > 0) {
      await createBulkHistoryEntries(historyEntries);
    }

    revalidatePath("/admin/universities");
    return { message: "Universities approved successfully" };
  } catch (error) {
    console.error("Error approving universities:", error);
    throw error;
  }
}

/**
 * Reject universities
 */
export async function rejectUniversities(universityIds: string[]) {
  const headersList = await headers();
  const userData = await getUserServer(headersList);

  if (!userData) {
    throw new Error("Unauthorized");
  }

  const roles = Array.isArray(userData.roles)
    ? userData.roles.map((role: { role: string }) => role.role)
    : [];

  if (!roles.includes("STAFF") && !roles.includes("SUPERUSER")) {
    throw new Error("Not authorized to reject universities");
  }

  try {
    const historyEntries: Array<{
      universityId: string;
      userId: string;
      changeType: ChangeType;
      entityType: EntityType;
      fieldChanges: Record<string, FieldChange>;
      entityId?: string | null;
      metadata?: Record<string, any> | null;
    }> = [];

    for (const universityId of universityIds) {
      // Fetch current status before updating
      const [existingUni] = await db
        .select()
        .from(universities)
        .where(eq(universities.id, universityId))
        .limit(1);

      if (existingUni && existingUni.status !== "REJECTED") {
        // Track status change
        historyEntries.push({
          universityId,
          userId: userData.id,
          changeType: "STATUS_CHANGE",
          entityType: "UNIVERSITY",
          fieldChanges: {
            status: { old: existingUni.status, new: "REJECTED" },
          },
          entityId: null,
          metadata: { action: "reject" },
        });
      }

      await db
        .update(universities)
        .set({
          status: "REJECTED",
          updatedAt: new Date().toISOString(),
        })
        .where(eq(universities.id, universityId));
    }

    // Create history entries
    if (historyEntries.length > 0) {
      await createBulkHistoryEntries(historyEntries);
    }

    revalidatePath("/admin/universities");
    return { message: "Universities rejected successfully" };
  } catch (error) {
    console.error("Error rejecting universities:", error);
    throw error;
  }
}

/**
 * Get staff users for assignment
 */
interface StaffUser {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
}

export async function getStaffUsers(): Promise<StaffUser[]> {
  try {
    const staffUsers = await db
      .select({
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
      })
      .from(user)
      .where(
        exists(
          db
            .select()
            .from(sql`user_roles`)
            .where(
              and(
                eq(userRoles.userId, user.id),
                inArray(userRoles.role, ["STAFF", "SUPERUSER"])
              )
            )
        )
      )
      .limit(100);

    return staffUsers;
  } catch (error) {
    console.error("Error fetching staff users:", error);
    return [];
  }
}

/**
 * Get staff and superuser users with their university counts
 * Returns all users who have been assigned at least one university, regardless of filters
 */
export async function getStaffWithUniversityCounts(): Promise<
  {
    id: string;
    email: string;
    firstName: string | null;
    lastName: string | null;
    universityCount: number;
  }[]
> {
  const headersList = await headers();
  const userData = await getUserServer(headersList);

  if (!userData) {
    throw new Error("Unauthorized");
  }

  try {
    // Show only staff and superuser users who are responsible for validating uni data
    const result = await db
      .select({
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        universityCount: sql<number>`COUNT(${universities.id})`,
      })
      .from(user)
      .leftJoin(universities, eq(universities.assignedTo, user.id))
      .where(
        and(
          exists(
            db
              .select()
              .from(sql`user_roles`)
              .where(
                and(
                  eq(userRoles.userId, user.id),
                  inArray(userRoles.role, ["STAFF", "SUPERUSER"])
                )
              )
          )
        )
      )
      .groupBy(user.id, user.email, user.firstName, user.lastName)
      .having(sql`COUNT(${universities.id}) > 0`)
      .orderBy(desc(sql<number>`COUNT(${universities.id})`));

    return result;
  } catch (error) {
    console.error("Error fetching staff with university counts:", error);
    return [];
  }
}

export async function getComments(universityId: string) {
  const headersList = await headers();
  const userData = await getUserServer(headersList);

  if (!userData) {
    throw new Error("Unauthorized");
  }

  const roles = Array.isArray(userData.roles)
    ? userData.roles.map((role: { role: string }) => role.role)
    : [];

  if (!roles.includes("STAFF") && !roles.includes("SUPERUSER")) {
    throw new Error("Not authorized to view comments");
  }

  try {
    // Fetch comments
    const comments = await db
      .select({
        id: universityComments.id,
        content: universityComments.content,
        createdAt: universityComments.createdAt,
        author: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
        },
      })
      .from(universityComments)
      .leftJoin(user, eq(universityComments.authorId, user.id))
      .where(eq(universityComments.universityId, universityId))
      .orderBy(asc(universityComments.createdAt));

    if (comments.length === 0) {
      return [];
    }

    // Fetch all mentions for these comments
    const commentIds = comments.map((c) => c.id);
    const mentionsData = await db
      .select({
        id: universityCommentMentions.id,
        commentId: universityCommentMentions.commentId,
        mentionedUserId: universityCommentMentions.mentionedUserId,
        mentionText: universityCommentMentions.mentionText,
        startIndex: universityCommentMentions.startIndex,
        endIndex: universityCommentMentions.endIndex,
        user: {
          id: user.id,
          firstName: user.firstName,
          lastName: user.lastName,
          email: user.email,
        },
      })
      .from(universityCommentMentions)
      .leftJoin(user, eq(universityCommentMentions.mentionedUserId, user.id))
      .where(inArray(universityCommentMentions.commentId, commentIds));

    // Group mentions by comment ID
    const mentionsByComment = mentionsData.reduce(
      (acc, mention) => {
        if (!acc[mention.commentId]) {
          acc[mention.commentId] = [];
        }
        acc[mention.commentId].push({
          id: mention.id,
          mentionedUserId: mention.mentionedUserId,
          mentionText: mention.mentionText,
          startIndex: mention.startIndex,
          endIndex: mention.endIndex,
          user: mention.user,
        });
        return acc;
      },
      {} as Record<string, any[]>
    );

    // Attach mentions to comments
    return comments.map((comment) => ({
      ...comment,
      mentions: mentionsByComment[comment.id] || [],
    }));
  } catch (error) {
    console.error("Error fetching comments:", error);
    throw error;
  }
}
// Constants for validation
const EMAIL_RETRY_ATTEMPTS = 3;
const EMAIL_RETRY_DELAY = 1000; // ms

// Helper function to retry email sending
async function sendEmailWithRetry(
  emailParams: Parameters<typeof sendEmail>[0],
  attempts = EMAIL_RETRY_ATTEMPTS
): Promise<void> {
  for (let i = 0; i < attempts; i++) {
    try {
      await sendEmail(emailParams);
      return;
    } catch (error) {
      if (i === attempts - 1) {
        throw error;
      }
      await new Promise((resolve) =>
        setTimeout(resolve, EMAIL_RETRY_DELAY * (i + 1))
      );
    }
  }
}

export async function submitComment(
  universityId: string,
  commentText: string,
  mentions?: Array<{
    userId: string;
    mentionText: string;
    startIndex: number;
    endIndex: number;
  }>
) {
  const headersList = await headers();
  const userData = await getUserServer(headersList);

  if (!userData) {
    throw new Error("Unauthorized");
  }

  const roles = Array.isArray(userData.roles)
    ? userData.roles.map((role: { role: string }) => role.role)
    : [];

  if (!roles.includes("STAFF") && !roles.includes("SUPERUSER")) {
    throw new Error("Not authorized to submit comments");
  }

  // Input validation
  if (!commentText.trim()) {
    throw new Error("Comment text is required");
  }

  if (commentText.length > MAX_COMMENT_LENGTH) {
    throw new Error(
      `Comment exceeds maximum length of ${MAX_COMMENT_LENGTH} characters`
    );
  }

  try {
    // Verify university exists
    const [university] = await db
      .select()
      .from(universities)
      .where(eq(universities.id, universityId))
      .limit(1);

    if (!university) {
      throw new Error("University not found");
    }

    // Insert comment and mentions sequentially
    // Note: neon-http driver doesn't support transactions for us to use transaction, we might need to switch to using neon-serverless
    const commentId = crypto.randomUUID();

    let commentInserted = false;
    let mentionsInserted = false;

    try {
      // Insert comment first
      await db.insert(universityComments).values({
        id: commentId,
        universityId: universityId,
        authorId: userData.id,
        content: commentText.trim(),
        createdAt: new Date().toISOString(),
      });
      commentInserted = true;

      // Insert mentions if any
      if (mentions && mentions.length > 0) {
        const mentionValues = mentions.map((mention) => ({
          id: crypto.randomUUID(),
          commentId: commentId,
          mentionedUserId: mention.userId,
          mentionText: mention.mentionText,
          startIndex: mention.startIndex,
          endIndex: mention.endIndex,
          createdAt: new Date().toISOString(),
        }));

        await db.insert(universityCommentMentions).values(mentionValues);
        mentionsInserted = true;
      }

      // Send email notifications to mentioned users and assigned user
      const recipientUserIds = new Set<string>();

      // Add mentioned users
      if (mentions && mentions.length > 0) {
        mentions.forEach((m) => recipientUserIds.add(m.userId));
      }

      // Add assigned user (if they exist and aren't the commenter)
      if (university.assignedTo && university.assignedTo !== userData.id) {
        recipientUserIds.add(university.assignedTo);
      }

      // Fetch all recipients
      if (recipientUserIds.size > 0) {
        const recipients = await db
          .select({
            id: user.id,
            email: user.email,
            firstName: user.firstName,
            lastName: user.lastName,
          })
          .from(user)
          .where(inArray(user.id, Array.from(recipientUserIds)));

        // Get commenter name
        const commenterName =
          userData.firstName && userData.lastName
            ? `${userData.firstName} ${userData.lastName}`
            : userData.email;

        // Send emails with retry mechanism
        const failedEmails: string[] = [];
        const emailPromises = recipients.map(async (recipient) => {
          try {
            await sendEmailWithRetry({
              to: recipient.email,
              subject: `You've been mentioned in a comment on ${university.name}`,
              template: CommentNotificationEmail({
                mentionedUserName:
                  recipient.firstName || recipient.email.split("@")[0],
                commenterName: commenterName,
                universityName: university.name,
                commentText: commentText.trim(),
                commentLink: `${process.env.NEXT_PUBLIC_PORTAL_URL || "https://app.qoollege.com"}/admin/universities/${universityId}?notification-redirect=true`,
              }),
            });
          } catch (error) {
            // Track failed emails for logging
            failedEmails.push(recipient.email);
            console.error(
              `Failed to send mention email to ${recipient.email} after ${EMAIL_RETRY_ATTEMPTS} attempts:`,
              error
            );
          }
        });

        // Don't await - let emails send in background
        Promise.all(emailPromises)
          .then(() => {
            if (failedEmails.length > 0) {
              console.warn(
                `Failed to send ${failedEmails.length} notification email(s) for comment ${commentId}:`,
                failedEmails
              );
            }
          })
          .catch((error) => {
            console.error("Unexpected error in email notification:", error);
          });
      }
    } catch (insertError) {
      // Comprehensive rollback logic
      console.error("Error inserting comment/mentions:", {
        commentId,
        universityId,
        userId: userData.id,
        commentInserted,
        mentionsInserted,
        error: insertError,
      });

      // Attempt rollback if comment was inserted
      if (commentInserted) {
        try {
          await db
            .delete(universityComments)
            .where(eq(universityComments.id, commentId));
        } catch (cleanupError) {
          // Critical: comment exists but mentions may be incomplete
          console.error(
            `CRITICAL: Failed to rollback comment ${commentId}. Manual cleanup may be required:`,
            cleanupError
          );
        }
      }

      // Throw user-friendly error
      if (
        insertError instanceof Error &&
        insertError.message.includes("foreign key")
      ) {
        throw new Error(
          "One or more mentioned users no longer exist. Please refresh and try again."
        );
      }

      throw new Error(
        insertError instanceof Error
          ? insertError.message
          : "Failed to submit comment. Please try again."
      );
    }

    const slug = await getUniversitySlugById(universityId);
    if (slug) {
      revalidatePath(`/admin/universities/${slug}`);
      revalidatePath(`/admin/universities/${slug}/history`);
    }

    const recipientUserIds = new Set<string>();
    if (mentions && mentions.length > 0) {
      mentions.forEach((m) => recipientUserIds.add(m.userId));
    }
    if (university.assignedTo && university.assignedTo !== userData.id) {
      recipientUserIds.add(university.assignedTo);
    }

    notifyCommentMention({
      mentionedUserIds: Array.from(recipientUserIds),
      entityId: commentId,
      entityType: NotificationEntityType.ADMIN_COLLEGE_COMMENT_MENTION,
      authorId: userData.id,
      authorName:
        userData.firstName && userData.lastName
          ? `${userData.firstName} ${userData.lastName}`
          : userData.email,
      universityId: universityId,
      universitySlug: university.slug,
      universityName: university.name,
    });
    return {
      success: true,
      commentId,
      message: "Comment submitted successfully",
    };
  } catch (error) {
    console.error("Error submitting comment:", error);
    throw error;
  }
}
