/**
 * University Repository
 * Database queries for university matching using Drizzle ORM
 */

import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq, and, or, sql, inArray, gte, lte, isNotNull } from "drizzle-orm";
import type {
  UniversityMatch,
  UniversitySearchCriteria,
} from "@/types/recommendation-engine";

export class UniversityRepository {
  /**
   * Find universities matching the search criteria
   */
  async findMatchingUniversities(
    criteria: UniversitySearchCriteria
  ): Promise<UniversityMatch[]> {
    try {
      // Ensure preferred_states is always an array to prevent map crashes
      const preferredStates = Array.isArray(criteria.preferred_states) 
        ? criteria.preferred_states 
        : criteria.preferred_states 
          ? [criteria.preferred_states] 
          : [];

      // Check if arrays are empty to handle SQL differently
      const hasStates = preferredStates.length > 0;
      const hasAthletics = criteria.athletics_list.length > 0;
      const hasExtracurriculars = criteria.extracurriculars_list.length > 0;
      const hasUserGender = criteria.user_gender && (criteria.user_gender === "MALE" || criteria.user_gender === "FEMALE");
      const genderParam = hasUserGender ? criteria.user_gender : 'UNISEX';

      // Build the SQL query with all the matching logic
      const results = await db.execute(sql`
        SELECT
          DISTINCT
          u.id,
          u.s_card_id,
          u.name,
          u.state,
          u.school_size,
          u.campus_setting,
          u.logo_url,
          u.website,
          u.ownership,
          u.admission_rate,
          u.graduation_rate,
          u.sat_min,
          u.sat_avg,
          u.sat_perc25,
          u.sat_perc50,
          u.sat_perc75,
          u.act_min,
          u.act_avg,
          u.act_perc25,
          u.act_perc50,
          u.act_perc75,
          u.cgpa_min,
          u.cgpa_avg,
          u.cgpa_perc25,
          u.cgpa_perc50,
          u.cgpa_perc75,
          u.early_action_deadline,
          u.regular_deadline,
          u.transfer_deadline,
          u.common_app_url,
          u.institution_url,
          -- Major match using CIP pattern
          (CASE
            WHEN ${criteria.cip_pattern} = '' THEN TRUE
            ELSE (CAST(p.cip_code AS TEXT) SIMILAR TO ${criteria.cip_pattern})
          END) AS major_match,
          -- Gender match
          (CASE
            WHEN ${genderParam} = 'UNISEX' THEN TRUE
            ELSE (u.gender_allowed = 'UNISEX' OR u.gender_allowed = ${genderParam}::gender_allowed)
          END) AS gender_match,

          -- School size match
          (CASE
            WHEN ${criteria.campus_size_param} = '' THEN TRUE
            ELSE (u.school_size > ${criteria.campus_size_numeric})
          END) AS campus_size_match,
          -- Campus setting match
          (CASE
            WHEN ${criteria.campus_setting_param} = '' THEN TRUE
            ELSE (u.campus_setting = ${criteria.campus_setting_param})
          END) AS campus_setting_match,
          -- Location match
          ${
            hasStates
              ? sql`(u.state = ANY(ARRAY[${sql.join(preferredStates.map(s => sql`${s}`), sql`, `)}]))`
              : sql`TRUE`
          } AS location_match,
          -- Course rigor match
          (CASE
            WHEN ${criteria.course_rigor_enabled} = false THEN TRUE
            ELSE (u.is_rigor = ${criteria.course_rigor_param})
          END) AS course_rigor_match,
          -- Academic requirements
          (${criteria.student_sat} >= COALESCE(u.sat_min, u.sat_perc25)) AS sat_requirement_met,
          (${criteria.student_act} >= COALESCE(u.act_min, u.act_perc25)) AS act_requirement_met,
          (${criteria.student_gpa} >= COALESCE(u.cgpa_min, u.cgpa_perc25)) AS gpa_requirement_met,
          -- Athletics match
          ${
            hasAthletics
              ? sql`EXISTS (
                  SELECT 1 FROM athletics a2
                  WHERE a2.university_id = u.id
                  AND a2.title = ANY(ARRAY[${sql.join(criteria.athletics_list.map(s => sql`${s}`), sql`, `)}])
                  AND (
                    LOWER(a2.gender) = 'coed' 
                    OR ${genderParam} = 'UNISEX' 
                    OR UPPER(a2.gender) = UPPER(${genderParam}::text)
                  )
                )`
              : sql`TRUE`
          } AS athletics_match,
          -- Extracurricular match
          ${
            hasExtracurriculars
              ? sql`EXISTS (
                  SELECT 1 FROM extracurriculars e2
                  WHERE e2.university_id = u.id
                  AND e2.title = ANY(ARRAY[${sql.join(criteria.extracurriculars_list.map(s => sql`${s}`), sql`, `)}])
                )`
              : sql`TRUE`
          } AS extracurricular_match
          -- NOTE: school_type_match is NOT in Python SQL query
          -- It's added as FALSE by default in vectorized operations
          -- This matches Python behavior where school_type doesn't affect scoring
        FROM universities u
        JOIN programs p ON u.id = p.university_id
        WHERE p.cip_code IS NOT NULL
          AND u.status = 'PUBLISHED'
          ${
            hasUserGender
              ? sql`AND (u.gender_allowed = 'UNISEX' OR u.gender_allowed = ${genderParam}::gender_allowed)`
              : sql``
          }
      `);

      // Add school_type_match as false to match Python behavior
      // Python doesn't include this in SQL query, defaults to False
      const universities = results.rows.map((row: any) => ({
        ...row,
        school_type_match: false,
      })) as unknown as UniversityMatch[];

      return universities;
    } catch (error) {
      console.error("Error finding matching universities:", error);
      throw new Error("Failed to find matching universities");
    }
  }

  /**
   * Get programs for multiple universities in a single query (batch operation)
   */
  async getProgramsForUniversities(
    universityIds: string[],
    cipPattern?: string
  ): Promise<
    Map<
      string,
      Array<{ id: string; title: string; cip_code: number; level: number }>
    >
  > {
    if (universityIds.length === 0) {
      return new Map();
    }

    try {
      // Build conditions
      const conditions = [
        inArray(schema.programs.universityId, universityIds),
        isNotNull(schema.programs.cipCode),
      ];

      // Add CIP pattern filter if provided
      if (cipPattern && cipPattern !== "") {
        conditions.push(
          sql`CAST(${schema.programs.cipCode} AS TEXT) SIMILAR TO ${cipPattern}`
        );
      }

      const results = await db
        .select({
          university_id: schema.programs.universityId,
          id: schema.programs.id,
          title: schema.programs.title,
          cip_code: schema.programs.cipCode,
          level: schema.programs.level,
        })
        .from(schema.programs)
        .where(and(...conditions));

      // Group by university_id
      const programsMap = new Map<
        string,
        Array<{ id: string; title: string; cip_code: number; level: number }>
      >();

      for (const row of results) {
        const universityId = row.university_id;
        if (!programsMap.has(universityId)) {
          programsMap.set(universityId, []);
        }
        programsMap.get(universityId)!.push({
          id: row.id,
          title: row.title,
          cip_code: row.cip_code as number,
          level: row.level,
        });
      }

      return programsMap;
    } catch (error) {
      console.error("Error fetching programs for universities:", error);
      return new Map();
    }
  }

  /**
   * Get athletics for multiple universities in a single query (batch operation)
   * Returns formatted athletics grouped by sport with gender and division info
   * @param universityIds - Array of university IDs to fetch athletics for
   * @param userGender - Optional user gender (MALE, FEMALE, or null) to filter athletics
   */
  async getAthleticsForUniversities(
    universityIds: string[],
    userGender?: string | null
  ): Promise<Map<string, string[]>> {
    if (universityIds.length === 0) {
      return new Map();
    }

    try {
      // Build gender filter condition
      const genderConditions = [];
      if (userGender) {
        // Normalize userGender for case-insensitive comparison
        // userGender can be in any case (MALE, Male, male, etc.)
        const normalizedUserGender = userGender.toUpperCase();
        // If user gender is specified, show Coed + matching gender (case-insensitive)
        genderConditions.push(
          sql`(LOWER(${schema.athletics.gender}) = 'coed' OR UPPER(${schema.athletics.gender}) = UPPER(${normalizedUserGender}))`
        );
      }
      // If userGender is null/undefined, no filter (show all athletics)

      const results = await db
        .select({
          university_id: schema.athletics.universityId,
          title: schema.athletics.title,
          gender: schema.athletics.gender,
          division: schema.athletics.division,
        })
        .from(schema.athletics)
        .where(
          and(
            inArray(schema.athletics.universityId, universityIds),
            ...(genderConditions.length > 0 ? genderConditions : [])
          )
        );

      // Helper function to format athletics
      const formatAthletics = (
        athletics: Array<{ title: string; gender: string; division: string }>
      ): string[] => {
        // Group by title
        const grouped = new Map<
          string,
          { genders: Set<string>; divisions: Set<string> }
        >();

        for (const sport of athletics) {
          if (!grouped.has(sport.title)) {
            grouped.set(sport.title, { genders: new Set(), divisions: new Set() });
          }
          const data = grouped.get(sport.title)!;
          data.genders.add(sport.gender);
          data.divisions.add(sport.division);
        }

        // Format the grouped data
        const formatted: string[] = [];
        for (const [title, { genders, divisions }] of grouped.entries()) {
          // Normalize genders for case-insensitive comparison
          const normalizedGenders = new Set(
            Array.from(genders).map(g => g.toLowerCase())
          );
          
          // Determine gender suffix
          let genderStr = "";
          if (normalizedGenders.has("male") && normalizedGenders.has("female")) {
            genderStr = " (M&F)";
          } else if (normalizedGenders.has("male")) {
            genderStr = " (M)";
          } else if (normalizedGenders.has("female")) {
            genderStr = " (F)";
          } else if (normalizedGenders.has("coed")) {
            genderStr = " (Coed)";
          }

          // Get the first division (should be consistent for same sport)
          const division = Array.from(divisions)[0] || "";

          // Format: "Basketball (M&F) - Division I" or "Basketball (M)"
          const formattedStr = division
            ? `${title}${genderStr} - ${division}`
            : `${title}${genderStr}`;
          formatted.push(formattedStr);
        }

        return formatted.sort();
      };

      // Group athletics by university_id
      const athleticsByUniversity = new Map<
        string,
        Array<{ title: string; gender: string; division: string }>
      >();

      for (const row of results) {
        const universityId = row.university_id;
        if (!athleticsByUniversity.has(universityId)) {
          athleticsByUniversity.set(universityId, []);
        }
        athleticsByUniversity.get(universityId)!.push({
          title: row.title,
          gender: row.gender || "",
          division: row.division || "",
        });
      }

      // Format athletics for each university
      const finalMap = new Map<string, string[]>();
      for (const [universityId, athletics] of athleticsByUniversity.entries()) {
        if (athletics.length > 0) {
          finalMap.set(universityId, formatAthletics(athletics));
        }
      }

      return finalMap;
    } catch (error) {
      console.error("Error fetching athletics for universities:", error);
      return new Map();
    }
  }

  /**
   * Get extracurriculars for multiple universities in a single query (batch operation)
   */
  async getExtracurricularsForUniversities(
    universityIds: string[]
  ): Promise<Map<string, string[]>> {
    if (universityIds.length === 0) {
      return new Map();
    }

    try {
      const results = await db
        .select({
          university_id: schema.extracurriculars.universityId,
          title: schema.extracurriculars.title,
        })
        .from(schema.extracurriculars)
        .where(inArray(schema.extracurriculars.universityId, universityIds));

      // Group by university_id
      const extracurricularsMap = new Map<string, string[]>();

      for (const row of results) {
        const universityId = row.university_id;
        if (!extracurricularsMap.has(universityId)) {
          extracurricularsMap.set(universityId, []);
        }
        extracurricularsMap.get(universityId)!.push(row.title);
      }

      return extracurricularsMap;
    } catch (error) {
      console.error("Error fetching extracurriculars for universities:", error);
      return new Map();
    }
  }
}
