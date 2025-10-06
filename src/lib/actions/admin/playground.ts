"use server";

import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { sql, eq, like, or, and, inArray, desc } from "drizzle-orm";
import { themes } from "@/lib/actions/preferences/themes-data";
import { getSportsByGender } from "@/lib/actions/preferences/get-sports";

/**
 * Get initial data needed for the playground
 * This includes interests, university groups, sports, and themes
 */
export async function getPlaygroundInitialData() {
  try {
    // Fetch all interests
    const interests = await db
      .select({
        id: schema.interest.id,
        name: schema.interest.name,
      })
      .from(schema.interest)
      .orderBy(schema.interest.name);

    // Fetch distinct university groups
    const universityGroupsResult = await db
      .selectDistinct({
        universityGroup: schema.universities.universityGroup,
      })
      .from(schema.universities)
      .where(
        sql`${schema.universities.universityGroup} IS NOT NULL AND ${schema.universities.universityGroup} != ''`
      )
      .orderBy(schema.universities.universityGroup);

    // Transform university groups to the format expected by the frontend
    const universityGroups = universityGroupsResult
      .filter((row) => row.universityGroup)
      .map((row) => ({
        value: row.universityGroup!.toLowerCase().replace(/\s+/g, "_"),
        label: row.universityGroup!,
      }));

    // Get sports (default to male for full list)
    const sportsResult = await getSportsByGender("male");
    const sportsData = sportsResult.success ? sportsResult.data : [];

    // Transform sports to the format expected by the frontend
    const sports = sportsData.map((sport) => ({
      value: sport.toLowerCase(),
      label: sport.charAt(0).toUpperCase() + sport.slice(1),
    }));

    return {
      success: true,
      data: {
        interests: interests.map((i) => ({ id: i.id, name: i.name || "" })),
        universityGroups,
        sports,
        themes, // Use the imported themes directly
      },
    };
  } catch (error) {
    console.error("Error fetching playground initial data:", error);
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "Failed to fetch initial data",
    };
  }
}

/**
 * Dataset filter types
 */
export type PlaygroundFilterType = "state" | "group" | "wildcard";

export interface PlaygroundDatasetFilter {
  type: PlaygroundFilterType;
  value: string;
}

/**
 * Fetch filtered university data for the playground
 * Returns raw university data with programs, athletics, and extracurriculars
 */
export async function getFilteredUniversities(
  filter: PlaygroundDatasetFilter,
  maxUniversities: number = 50
) {
  try {
    // Validate filter type
    const validFilterTypes: PlaygroundFilterType[] = [
      "state",
      "group",
      "wildcard",
    ];
    if (!validFilterTypes.includes(filter.type)) {
      return {
        success: false,
        error: `Invalid filter type '${filter.type}'. Must be one of: state, group, wildcard`,
      };
    }

    // Build base query with common fields
    const baseQuery = db
      .select({
        id: schema.universities.id,
        name: schema.universities.name,
        state: schema.universities.state,
        city: schema.universities.city,
        status: schema.universities.status,
        website: schema.universities.website,
        min_gpa: schema.universities.cgpaMin,
        min_sat: schema.universities.satMin,
        min_act: schema.universities.actMin,
        sat_optional: schema.universities.satOptional,
        is_rigor: schema.universities.isRigor,
        campus_setting: schema.universities.campusSetting,
        ownership: schema.universities.ownership,
        school_size: schema.universities.schoolSize,
        enrollment: schema.universities.schoolSize, // Use school_size as enrollment for now
      })
      .from(schema.universities);

    // Apply filters based on type and execute with ordering
    // Order by school_size DESC (largest first) with nulls last, then by name
    let universities;

    switch (filter.type) {
      case "state":
        universities = await baseQuery
          .where(eq(schema.universities.state, filter.value.toUpperCase()))
          .orderBy(
            sql`${schema.universities.schoolSize} DESC NULLS LAST`,
            schema.universities.name
          )
          .limit(maxUniversities);
        break;

      case "group":
        // Convert the frontend format back to database format
        const groupValue = filter.value.replace(/_/g, " ");
        universities = await baseQuery
          .where(
            sql`LOWER(${schema.universities.universityGroup}) = LOWER(${groupValue})`
          )
          .orderBy(
            sql`${schema.universities.schoolSize} DESC NULLS LAST`,
            schema.universities.name
          )
          .limit(maxUniversities);
        break;

      case "wildcard":
        const searchTerm = `%${filter.value}%`;
        universities = await baseQuery
          .where(
            or(
              like(schema.universities.name, searchTerm),
              like(schema.universities.city, searchTerm),
              like(schema.universities.state, searchTerm)
            )
          )
          .orderBy(
            sql`${schema.universities.schoolSize} DESC NULLS LAST`,
            schema.universities.name
          )
          .limit(maxUniversities);
        break;

      default:
        universities = await baseQuery
          .orderBy(
            sql`${schema.universities.schoolSize} DESC NULLS LAST`,
            schema.universities.name
          )
          .limit(maxUniversities);
    }

    // If no universities found, return early
    if (universities.length === 0) {
      return {
        success: true,
        data: {
          request_id: crypto.randomUUID(),
          summary: {
            total_universities: 0,
            filter_type: filter.type,
            filter_value: filter.value,
          },
          processing_time_seconds: 0,
          universities: [],
        },
      };
    }

    const startTime = Date.now();

    // Fetch related data for all universities in parallel
    const universityIds = universities.map((u) => u.id);

    const [programs, athletics, extracurriculars] = await Promise.all([
      // Fetch programs
      db
        .select({
          id: schema.programs.id,
          universityId: schema.programs.universityId,
          title: schema.programs.title,
          cip_code: schema.programs.cipCode,
          level: schema.programs.level,
        })
        .from(schema.programs)
        .where(inArray(schema.programs.universityId, universityIds)),

      // Fetch athletics
      db
        .select({
          id: schema.athletics.id,
          universityId: schema.athletics.universityId,
          title: schema.athletics.title,
          gender: schema.athletics.gender,
          division: schema.athletics.division,
        })
        .from(schema.athletics)
        .where(inArray(schema.athletics.universityId, universityIds)),

      // Fetch extracurriculars
      db
        .select({
          id: schema.extracurriculars.id,
          universityId: schema.extracurriculars.universityId,
          title: schema.extracurriculars.title,
        })
        .from(schema.extracurriculars)
        .where(inArray(schema.extracurriculars.universityId, universityIds)),
    ]);

    // Create lookup maps for efficient data merging
    const programsByUniversity = new Map<string, typeof programs>();
    const athleticsByUniversity = new Map<string, typeof athletics>();
    const extracurricularsByUniversity = new Map<
      string,
      typeof extracurriculars
    >();

    programs.forEach((program) => {
      const universityId = program.universityId.toString();
      if (!programsByUniversity.has(universityId)) {
        programsByUniversity.set(universityId, []);
      }
      programsByUniversity.get(universityId)!.push(program);
    });

    athletics.forEach((athletic) => {
      const universityId = athletic.universityId.toString();
      if (!athleticsByUniversity.has(universityId)) {
        athleticsByUniversity.set(universityId, []);
      }
      athleticsByUniversity.get(universityId)!.push(athletic);
    });

    extracurriculars.forEach((extracurricular) => {
      const universityId = extracurricular.universityId.toString();
      if (!extracurricularsByUniversity.has(universityId)) {
        extracurricularsByUniversity.set(universityId, []);
      }
      extracurricularsByUniversity.get(universityId)!.push(extracurricular);
    });

    // Merge data
    const enrichedUniversities = universities.map((university) => {
      const universityId = university.id.toString();
      return {
        ...university,
        id: universityId,
        programs: (programsByUniversity.get(universityId) || []).map((p) => ({
          id: p.id.toString(),
          title: p.title,
          cip_code: p.cip_code,
          level: p.level,
        })),
        athletics: (athleticsByUniversity.get(universityId) || []).map((a) => ({
          id: a.id.toString(),
          title: a.title,
          gender: a.gender,
          division: a.division,
        })),
        extracurriculars: (
          extracurricularsByUniversity.get(universityId) || []
        ).map((e) => ({
          id: e.id.toString(),
          title: e.title,
        })),
      };
    });

    const processingTime = (Date.now() - startTime) / 1000;

    return {
      success: true,
      data: {
        request_id: crypto.randomUUID(),
        summary: {
          total_universities: enrichedUniversities.length,
          filter_type: filter.type,
          filter_value: filter.value,
        },
        processing_time_seconds: processingTime,
        universities: enrichedUniversities,
      },
    };
  } catch (error) {
    console.error("Error fetching filtered universities:", error);
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "Failed to fetch universities",
    };
  }
}
