"use server";

import { db } from "@/db/db";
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

// Type definitions inferred from Drizzle schema
type UniversityInsert = typeof universities.$inferInsert;
type UniversitySelect = typeof universities.$inferSelect;
type ProgramInsert = typeof programs.$inferInsert;
type AthleticInsert = typeof athletics.$inferInsert;
type ExtracurricularInsert = typeof extracurriculars.$inferInsert;

// Helper function to transform university data to match API format
function transformUniversityData(uni: any) {
  return {
    id: uni.id,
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
 * Get all states with university counts
 */
export async function getStatesWithCounts(): Promise<any[]> {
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

    // Load US states mapping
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

    return result.map((r) => ({
      state: statesMapping[r.state!] || r.state,
      abb: r.state,
      ...(isSuperuser
        ? {
            published: Number(r.published) || 0,
            ready: Number(r.ready) || 0,
          }
        : {}),
    }));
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

    // Name search
    if (universityName) {
      conditions.push(ilike(universities.name, `%${universityName}%`));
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

    // Build query
    let query = db
      .select({
        id: universities.id,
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

    const [results, countResult] = await Promise.all([
      query.orderBy(asc(universities.name)).limit(limit).offset(skip),
      countQuery,
    ]);

    const totalCount = Number(countResult[0]?.count || 0);
    const totalPages = Math.ceil(totalCount / limit);

    return {
      count: results.length,
      results: results.map((uni) => ({
        id: uni.id,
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
export async function getUniversityById(universityId: string): Promise<any> {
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
 * Get university sources by ID
 */
export async function getUniversitySources(
  universityId: string
): Promise<any[]> {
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
  universityData: any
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
    // Get existing university and existing programs in parallel
    const [existingUniResult, existingPrograms] = await Promise.all([
      db
        .select()
        .from(universities)
        .where(eq(universities.id, universityId))
        .limit(1),
      db.select().from(programs).where(eq(programs.universityId, universityId)),
    ]);

    const [existingUni] = existingUniResult;
    if (!existingUni) {
      throw new Error("University not found");
    }

    // Prepare program operations
    const existingProgramIds = new Set(
      universityData.programs.filter((p: any) => p.id).map((p: any) => p.id)
    );
    const programsToDelete = existingPrograms
      .filter((p) => !existingProgramIds.has(p.id))
      .map((p) => p.id);

    const programsToUpdate = universityData.programs.filter((p: any) => p.id);
    const programsToInsert = universityData.programs.filter((p: any) => !p.id);

    // Prepare all operations to run in parallel
    const operations: Promise<any>[] = [];

    // 1. Update university main fields
    operations.push(
      db
        .update(universities)
        .set({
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
          satOptional: universityData.sat_optional,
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
          isRigor: universityData.is_rigor,
          updatedBy: userData.id,
          updatedAt: new Date().toISOString(),
        })
        .where(eq(universities.id, universityId))
    );

    // 2. Batch delete programs
    if (programsToDelete.length > 0) {
      operations.push(
        db.delete(programs).where(inArray(programs.id, programsToDelete))
      );
    }

    // 3. Batch update programs
    if (programsToUpdate.length > 0) {
      operations.push(
        ...programsToUpdate.map((program: any) =>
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
            })
            .where(eq(programs.id, program.id))
        )
      );
    }

    // 4. Batch insert new programs
    if (programsToInsert.length > 0) {
      operations.push(
        db.insert(programs).values(
          programsToInsert.map((program: any) => ({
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
          }))
        )
      );
    }

    // 5. Handle athletics - delete then conditionally insert
    operations.push(
      db.delete(athletics).where(eq(athletics.universityId, universityId))
    );

    // 6. Handle extracurriculars - delete then conditionally insert
    operations.push(
      db
        .delete(extracurriculars)
        .where(eq(extracurriculars.universityId, universityId))
    );

    // Execute all operations in parallel
    await Promise.all(operations);

    // Now insert athletics and extracurriculars if needed
    const postDeleteOperations: Promise<any>[] = [];

    if (universityData.athletics && universityData.athletics.length > 0) {
      postDeleteOperations.push(
        db.insert(athletics).values(
          universityData.athletics.map((a: any) => ({
            id: crypto.randomUUID(),
            universityId: universityId,
            title: a.title,
            gender: a.gender,
            division: a.division,
          }))
        )
      );
    }

    if (
      universityData.extracurriculars &&
      universityData.extracurriculars.length > 0
    ) {
      postDeleteOperations.push(
        db.insert(extracurriculars).values(
          universityData.extracurriculars.map((e: any) => ({
            id: crypto.randomUUID(),
            universityId: universityId,
            title: e.title,
          }))
        )
      );
    }

    if (postDeleteOperations.length > 0) {
      await Promise.all(postDeleteOperations);
    }

    // Fetch and return updated university with all related data in parallel
    const [updatedUni, programsData, athleticsData, extracurricularsData] =
      await Promise.all([
        db
          .select()
          .from(universities)
          .where(eq(universities.id, universityId))
          .limit(1)
          .then((rows) => rows[0]),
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

    const data = transformUniversityData({
      ...updatedUni,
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

    revalidatePath(`/admin/universities/${universityId}`);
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
    for (const universityId of universityIds) {
      await db
        .update(universities)
        .set({
          status: "PENDING_APPROVAL",
          updatedBy: userData.id,
          updatedAt: new Date().toISOString(),
        })
        .where(eq(universities.id, universityId));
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
    for (const universityId of universityIds) {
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
    for (const universityId of universityIds) {
      await db
        .update(universities)
        .set({
          status: "REJECTED",
          updatedAt: new Date().toISOString(),
        })
        .where(eq(universities.id, universityId));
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
                sql`user_roles.user_id = ${user.id}`,
                sql`user_roles.role = 'STAFF'`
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
