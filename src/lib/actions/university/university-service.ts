import { db } from "@/db/db";
import {
  universities,
  programs,
  athletics,
  extracurriculars,
  pricingRules,
  flatFeePricingRules,
  savedUniversities,
} from "@/db/schema";
import {
  and,
  eq,
  gte,
  lte,
  ilike,
  count,
  desc,
  asc,
  isNull,
  isNotNull,
  or,
  inArray,
  exists,
  sql,
  ne as notEq,
} from "drizzle-orm";
import { tryCatch } from "@/lib/try-catch";
import { validateUniversityFilters } from "@/lib/validations/university-filters";
import { isValidSlug } from "@/lib/utils/slug-validation";
import type {
  University,
  UniversityFilterResult,
  UniversityApiResponse,
  UniversityFilterParams,
} from "@/types/university";

// Types based on Drizzle schema
export type DefaultPricingRules = {
  id: string;
  universityId: string;
  designation: string | null;
  costPerCreditInState: number;
  costPerCreditOutOfState: number;
};

export type PricingOverride = {
  id: string;
  universityId: string;
  designation: string | null;
  costPerCreditInState: number;
  costPerCreditOutOfState: number;
};

export type UniversityWithPricing = University & {
  defaultPricing: DefaultPricingRules | null;
  pricingOverrides: PricingOverride[];
};

// Helper function to fetch university data
async function fetchUniversityData(id: string) {
  // Get university and related data in parallel for better performance
  const [
    [university],
    universityPrograms,
    universityAthletics,
    universityExtracurriculars,
    [defaultPricing],
    pricingOverrides,
  ] = await Promise.all([
    // Get university
    db.select().from(universities).where(eq(universities.id, id)).limit(1),

    // Get programs (excluding UNKNOWN pricing type)
    db
      .select()
      .from(programs)
      .where(
        and(
          eq(programs.universityId, id),
          notEq(programs.pricingType, "UNKNOWN")
        )
      )
      .orderBy(asc(programs.title)),

    // Get athletics
    db
      .select()
      .from(athletics)
      .where(eq(athletics.universityId, id))
      .orderBy(asc(athletics.title)),

    // Get extracurriculars
    db
      .select()
      .from(extracurriculars)
      .where(eq(extracurriculars.universityId, id))
      .orderBy(asc(extracurriculars.title)),

    // Get default pricing
    db
      .select()
      .from(pricingRules)
      .where(
        and(eq(pricingRules.universityId, id), isNull(pricingRules.designation))
      )
      .limit(1),

    // Get pricing overrides
    db
      .select()
      .from(pricingRules)
      .where(
        and(
          eq(pricingRules.universityId, id),
          isNotNull(pricingRules.designation)
        )
      )
      .orderBy(asc(pricingRules.designation)),
  ]);

  if (!university) {
    throw new Error("University not found");
  }

  return {
    university,
    programs: universityPrograms,
    athletics: universityAthletics,
    extracurriculars: universityExtracurriculars,
    defaultPricing,
    pricingOverrides,
  };
}

export async function getUniversityById(id: string) {
  return tryCatch(
    (async () => {
      // Validate UUID format (matching Python backend validation)
      try {
        // This will throw if id is not a valid UUID
        if (
          !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
            id
          )
        ) {
          throw new Error("Invalid UUID format");
        }
      } catch {
        throw new Error("Invalid university_id format. Must be a valid UUID.");
      }

      // Get all university data
      const data = await fetchUniversityData(id);
      if (!data) {
        return null;
      }

      const {
        university,
        programs: universityPrograms,
        athletics: universityAthletics,
        extracurriculars: universityExtracurriculars,
        defaultPricing,
        pricingOverrides,
      } = data;

      // Transform to match the expected University type (following Python's transform_university_data logic)
      const transformedUniversity: University = {
        version: university.version || "1.0",
        id: university.id,
        s_card_id: university.sCardId,
        name: university.name,
        description: "", // Not available in schema, using empty string
        website: university.website || "",
        campus_setting: university.campusSetting,
        school_size: university.schoolSize?.toString() || null,
        university_group: university.universityGroup,
        contact: {
          phone: university.contactPhone || "",
          email: university.contactEmail || "",
        },
        media: {
          logo_url: university.logoUrl || "",
          banner_image_url: university.bannerImageUrl || "",
        },
        location: {
          latitude: university.latitude || 0.0,
          longitude: university.longitude || 0.0,
          address: university.address || "",
          city: university.city || "",
          state: university.state || "",
          region: university.region || "",
          division: university.division || "",
        },
        academics: {
          ownership: university.ownership || "",
          application_methods: {
            common_app_url: university.commonAppUrl || "",
            institution_url: university.institutionUrl || "",
          },
          deadline: {
            early_action: university.earlyActionDeadline || "",
            regular: university.regularDeadline || "",
            transfer: university.transferDeadline || "",
          },
          admission_rate: university.admissionRate || 0,
          graduation_rate: university.graduationRate || 0,
          cost_per_credit: {
            in_state: null, // Would need to calculate from pricing rules
            out_of_state: null, // Would need to calculate from pricing rules
          },
        },
        admissions: {
          optional: university.satOptional ?? true, // Default to true like Python
          SAT: {
            min: university.satMin || 0,
            max: 1600, // Standard SAT max
            avg: university.satAvg || 0,
            perc25: university.satPerc25 || 0,
            perc50: university.satPerc50 || 0,
            perc75: university.satPerc75 || 0,
          },
          ACT: {
            min: university.actMin || 0,
            max: 36, // Standard ACT max
            avg: university.actAvg || 0,
            perc25: university.actPerc25 || 0,
            perc50: university.actPerc50 || 0,
            perc75: university.actPerc75 || 0,
          },
          CGPA: {
            min: university.cgpaMin || 0.0,
            avg: university.cgpaAvg || 0.0,
            perc25: university.cgpaPerc25 || 0.0,
            perc50: university.cgpaPerc50 || 0.0,
            perc75: university.cgpaPerc75 || 0.0,
          },
        },
        // Transform programs to match Python's structure
        programs: universityPrograms.map((program) => ({
          id: program.id,
          title: program.title || "",
          cip_code: program.cipCode || 0,
          level: program.level || 0,
          duration: program.duration,
          credits: program.credits,
          pricing_type:
            (program.pricingType as "CREDIT_BASED" | "FLAT_FEE" | "UNKNOWN") ||
            "UNKNOWN",
          flat_fee_in_state: program.flatFeeInState,
          flat_fee_out_of_state: program.flatFeeOutOfState,
          cost_per_credit: {
            in_state: program.flatFeeInState || 0,
            out_of_state: program.flatFeeOutOfState || 0,
          },
        })),
        // Transform athletics to match Python's structure
        athletics: universityAthletics.map((athletic) => ({
          title: athletic.title || "",
          gender: athletic.gender || "",
          division: athletic.division || "",
          div_num: 1, // Default division number (Python doesn't include div_num)
        })),
        // Transform extracurriculars to match Python's structure
        extracurriculars: universityExtracurriculars.map((extra) => ({
          title: extra.title || "",
          type: "activity", // Default type since not in schema
        })),
      };

      // Create the university with pricing data
      const universityWithPricing: UniversityWithPricing = {
        ...transformedUniversity,
        defaultPricing: defaultPricing
          ? {
              id: defaultPricing.id,
              universityId: defaultPricing.universityId,
              designation: defaultPricing.designation,
              costPerCreditInState: defaultPricing.costPerCreditInState,
              costPerCreditOutOfState: defaultPricing.costPerCreditOutOfState,
            }
          : null,
        pricingOverrides: pricingOverrides.map((override) => ({
          id: override.id,
          universityId: override.universityId,
          designation: override.designation,
          costPerCreditInState: override.costPerCreditInState,
          costPerCreditOutOfState: override.costPerCreditOutOfState,
        })),
      };

      return universityWithPricing;
    })()
  );
}

export async function getUniversityBySlug(slug: string) {
  return tryCatch(
    (async () => {
      // Validate slug format to prevent injection and info leakage
      if (!slug || !slug.trim() || !isValidSlug(slug.trim())) {
        throw new Error("Invalid slug format. Slug cannot be empty.");
      }

      // First, get the university by slug to retrieve its id
      const [university] = await db
        .select()
        .from(universities)
        .where(eq(universities.slug, slug.trim()))
        .limit(1);

      if (!university) {
        throw new Error("University not found");
      }

      // Now use the existing fetchUniversityData helper with the university id
      const data = await fetchUniversityData(university.id);
      if (!data) {
        throw new Error("University not found");
      }

      const {
        university: uni,
        programs: universityPrograms,
        athletics: universityAthletics,
        extracurriculars: universityExtracurriculars,
        defaultPricing,
        pricingOverrides,
      } = data;

      // Transform to match the expected University type (following Python's transform_university_data logic)
      const transformedUniversity: University = {
        version: uni.version || "1.0",
        id: uni.id,
        s_card_id: uni.sCardId,
        name: uni.name,
        description: "", // Not available in schema, using empty string
        website: uni.website || "",
        campus_setting: uni.campusSetting,
        school_size: uni.schoolSize?.toString() || null,
        university_group: uni.universityGroup,
        contact: {
          phone: uni.contactPhone || "",
          email: uni.contactEmail || "",
        },
        media: {
          logo_url: uni.logoUrl || "",
          banner_image_url: uni.bannerImageUrl || "",
        },
        location: {
          latitude: uni.latitude || 0.0,
          longitude: uni.longitude || 0.0,
          address: uni.address || "",
          city: uni.city || "",
          state: uni.state || "",
          region: uni.region || "",
          division: uni.division || "",
        },
        academics: {
          ownership: uni.ownership || "",
          application_methods: {
            common_app_url: uni.commonAppUrl || "",
            institution_url: uni.institutionUrl || "",
          },
          deadline: {
            early_action: uni.earlyActionDeadline || "",
            regular: uni.regularDeadline || "",
            transfer: uni.transferDeadline || "",
          },
          admission_rate: uni.admissionRate || 0,
          graduation_rate: uni.graduationRate || 0,
          cost_per_credit: {
            in_state: null, // Would need to calculate from pricing rules
            out_of_state: null, // Would need to calculate from pricing rules
          },
        },
        admissions: {
          optional: uni.satOptional ?? true, // Default to true like Python
          SAT: {
            min: uni.satMin || 0,
            max: 1600, // Standard SAT max
            avg: uni.satAvg || 0,
            perc25: uni.satPerc25 || 0,
            perc50: uni.satPerc50 || 0,
            perc75: uni.satPerc75 || 0,
          },
          ACT: {
            min: uni.actMin || 0,
            max: 36, // Standard ACT max
            avg: uni.actAvg || 0,
            perc25: uni.actPerc25 || 0,
            perc50: uni.actPerc50 || 0,
            perc75: uni.actPerc75 || 0,
          },
          CGPA: {
            min: uni.cgpaMin || 0.0,
            avg: uni.cgpaAvg || 0.0,
            perc25: uni.cgpaPerc25 || 0.0,
            perc50: uni.cgpaPerc50 || 0.0,
            perc75: uni.cgpaPerc75 || 0.0,
          },
        },
        // Transform programs to match Python's structure
        programs: universityPrograms.map((program) => ({
          id: program.id,
          title: program.title || "",
          cip_code: program.cipCode || 0,
          level: program.level || 0,
          duration: program.duration,
          credits: program.credits,
          pricing_type:
            (program.pricingType as "CREDIT_BASED" | "FLAT_FEE" | "UNKNOWN") ||
            "UNKNOWN",
          flat_fee_in_state: program.flatFeeInState,
          flat_fee_out_of_state: program.flatFeeOutOfState,
          cost_per_credit: {
            in_state: program.flatFeeInState || 0,
            out_of_state: program.flatFeeOutOfState || 0,
          },
        })),
        // Transform athletics to match Python's structure
        athletics: universityAthletics.map((athletic) => ({
          title: athletic.title || "",
          gender: athletic.gender || "",
          division: athletic.division || "",
          div_num: 1, // Default division number (Python doesn't include div_num)
        })),
        // Transform extracurriculars to match Python's structure
        extracurriculars: universityExtracurriculars.map((extra) => ({
          title: extra.title || "",
          type: "activity", // Default type since not in schema
        })),
      };

      // Create the university with pricing data
      const universityWithPricing: UniversityWithPricing = {
        ...transformedUniversity,
        defaultPricing: defaultPricing
          ? {
              id: defaultPricing.id,
              universityId: defaultPricing.universityId,
              designation: defaultPricing.designation,
              costPerCreditInState: defaultPricing.costPerCreditInState,
              costPerCreditOutOfState: defaultPricing.costPerCreditOutOfState,
            }
          : null,
        pricingOverrides: pricingOverrides.map((override) => ({
          id: override.id,
          universityId: override.universityId,
          designation: override.designation,
          costPerCreditInState: override.costPerCreditInState,
          costPerCreditOutOfState: override.costPerCreditOutOfState,
        })),
      };

      return universityWithPricing;
    })()
  );
}

export async function getFilteredUniversities(params: UniversityFilterParams) {
  return tryCatch(
    (async () => {
      // Validate filter parameters with Zod schema
      const validationResult = validateUniversityFilters(params);

      if (!validationResult.success) {
        // Return detailed validation errors
        const errorMessages = validationResult.error.errors
          .map(
            (err: { path: (string | number)[]; message: string }) =>
              `${err.path.join(".")}: ${err.message}`
          )
          .join(", ");
        throw new Error(`Invalid filter parameters: ${errorMessages}`);
      }

      // Use validated data
      const validatedParams = validationResult.data;

      const {
        name_search,
        min_act_score,
        max_act_score,
        min_admission_rate,
        max_admission_rate,
        min_sat_score,
        max_sat_score,
        min_student_population,
        max_student_population,
        min_graduation_rate,
        max_graduation_rate,
        min_cgpa_score,
        max_cgpa_score,
        ownership_type,
        state,
        university_group,
        course_search,
        skip = 0,
        limit = 10,
        saved_only = false,
        userId,
      } = validatedParams;

      // Build where conditions - following the Python backend logic
      const conditions = [];

      // Track if strict filters are applied
      let hasStrictFilters = false;

      // Always filter by PUBLISHED status first
      conditions.push(eq(universities.status, "PUBLISHED"));

      // Name search with multi-word support (like Python backend)
      if (name_search && name_search.trim()) {
        const searchTerm = name_search.toLowerCase().trim();
        const searchParts = searchTerm.split(/\s+/);

        // For each word, add a condition (matching Python's logic)
        // include public tags search - match if name OR tags contain the search term
        searchParts.forEach((part: string) => {
          const nameCondition = ilike(universities.name, `%${part}%`);

          // Check if the search term exists in the public_tags JSONB array
          // Using JSONB operator to check if any tag contains the search term (case-insensitive)
          const tagCondition = sql`EXISTS (
            SELECT 1 FROM jsonb_array_elements_text(${universities.publicTags}) AS tag
            WHERE LOWER(tag) LIKE LOWER(${`%${part}%`})
          )`;

          // Match if either name OR tags contain the search term
          conditions.push(or(nameCondition, tagCondition));
        });
      }

      // ACT score filters with strict filtering (no null values)
      if (min_act_score !== undefined && min_act_score > 0) {
        hasStrictFilters = true;
        conditions.push(
          and(
            gte(universities.actMin, min_act_score),
            isNotNull(universities.actMin)
          )
        );
      }
      if (max_act_score !== undefined && max_act_score < 36) {
        hasStrictFilters = true;
        conditions.push(
          and(
            lte(universities.actAvg, max_act_score),
            isNotNull(universities.actAvg)
          )
        );
      }

      // SAT score filters with strict filtering (no null values)
      if (min_sat_score !== undefined && min_sat_score > 400) {
        hasStrictFilters = true;
        conditions.push(
          and(
            gte(universities.satMin, min_sat_score),
            isNotNull(universities.satMin)
          )
        );
      }
      if (max_sat_score !== undefined && max_sat_score < 1600) {
        hasStrictFilters = true;
        conditions.push(
          and(
            lte(universities.satAvg, max_sat_score),
            isNotNull(universities.satAvg)
          )
        );
      }

      // Admission rate filters with strict filtering (no null values)
      if (min_admission_rate !== undefined && min_admission_rate > 0) {
        hasStrictFilters = true;
        conditions.push(
          and(
            gte(universities.admissionRate, min_admission_rate),
            isNotNull(universities.admissionRate)
          )
        );
      }
      if (max_admission_rate !== undefined) {
        // Clamp value to valid range (0-100)
        const clampedRate = Math.min(Math.max(max_admission_rate, 0), 100);
        // Only set hasStrictFilters if value is less than the default (100)
        if (clampedRate < 100) {
          hasStrictFilters = true;
        }
        conditions.push(
          and(
            lte(universities.admissionRate, clampedRate),
            isNotNull(universities.admissionRate)
          )
        );
      }

      // Graduation rate filters with strict filtering (no null values)
      if (min_graduation_rate !== undefined && min_graduation_rate > 0) {
        hasStrictFilters = true;
        conditions.push(
          and(
            gte(universities.graduationRate, min_graduation_rate),
            isNotNull(universities.graduationRate)
          )
        );
      }
      if (max_graduation_rate !== undefined) {
        // Clamp value to valid range (0-100)
        const clampedRate = Math.min(Math.max(max_graduation_rate, 0), 100);
        // Only set hasStrictFilters if value is less than the default (100)
        if (clampedRate < 100) {
          hasStrictFilters = true;
        }
        conditions.push(
          and(
            lte(universities.graduationRate, clampedRate),
            isNotNull(universities.graduationRate)
          )
        );
      }

      // CGPA filters with strict filtering (no null values)
      if (min_cgpa_score !== undefined && min_cgpa_score > 0) {
        hasStrictFilters = true;
        conditions.push(
          and(
            gte(universities.cgpaMin, min_cgpa_score),
            isNotNull(universities.cgpaMin)
          )
        );
      }
      if (max_cgpa_score !== undefined && max_cgpa_score < 4) {
        hasStrictFilters = true;
        conditions.push(
          and(
            lte(universities.cgpaAvg, max_cgpa_score),
            isNotNull(universities.cgpaAvg)
          )
        );
      }

      // Student population filters (school_size)
      if (min_student_population !== undefined && min_student_population > 0) {
        conditions.push(gte(universities.schoolSize, min_student_population));
      }
      if (max_student_population !== undefined && max_student_population > 0) {
        conditions.push(lte(universities.schoolSize, max_student_population));
      }

      // Ownership type filter
      if (ownership_type && ownership_type.trim()) {
        conditions.push(eq(universities.ownership, ownership_type));
      }

      // State filter with multi-state support (like Python backend)
      if (state && state.trim()) {
        const stateList = state.split(",").map((s: string) => s.trim());
        if (stateList.length === 1) {
          conditions.push(eq(universities.state, stateList[0]));
        } else {
          conditions.push(inArray(universities.state, stateList));
        }
      }

      // University group filter
      if (university_group && university_group.trim()) {
        conditions.push(
          eq(universities.universityGroup, university_group.trim())
        );
      }

      // Handle course search with EXISTS subquery (like Python backend)
      if (course_search && course_search.trim()) {
        const courseSearchSubquery = db
          .select({ universityId: programs.universityId })
          .from(programs)
          .where(
            and(
              eq(programs.universityId, universities.id),
              ilike(programs.title, `%${course_search.trim()}%`)
            )
          );

        conditions.push(exists(courseSearchSubquery));
      }

      // Handle saved_only filter with EXISTS subquery
      if (saved_only && userId) {
        const savedUniversitiesSubquery = db
          .select({ universityId: savedUniversities.universityId })
          .from(savedUniversities)
          .where(
            and(
              eq(savedUniversities.userId, userId),
              eq(savedUniversities.universityId, universities.id)
            )
          );

        conditions.push(exists(savedUniversitiesSubquery));
      }

      const finalWhereClause =
        conditions.length > 0 ? and(...conditions) : undefined;

      // Update total count query to use final where clause
      const [finalTotalCountResult] = await db
        .select({ count: count() })
        .from(universities)
        .where(finalWhereClause);

      const finalTotalCount = finalTotalCountResult.count;

      // Get filtered universities with proper sorting (matching Python's order)

      const results = await db
        .select({
          id: universities.id,
          slug: universities.slug,
          name: universities.name,
          website: universities.website,
          city: universities.city,
          state: universities.state,
          admissionRate: universities.admissionRate,
          graduationRate: universities.graduationRate,
          satMin: universities.satMin,
          satAvg: universities.satAvg,
          satPerc25: universities.satPerc25,
          satPerc50: universities.satPerc50,
          satPerc75: universities.satPerc75,
          actMin: universities.actMin,
          actAvg: universities.actAvg,
          actPerc25: universities.actPerc25,
          actPerc50: universities.actPerc50,
          actPerc75: universities.actPerc75,
          cgpaMin: universities.cgpaMin,
          cgpaAvg: universities.cgpaAvg,
          cgpaPerc25: universities.cgpaPerc25,
          cgpaPerc50: universities.cgpaPerc50,
          cgpaPerc75: universities.cgpaPerc75,
          schoolSize: universities.schoolSize,
          logoUrl: universities.logoUrl,
          ownership: universities.ownership,
          universityGroup: universities.universityGroup,
        })
        .from(universities)
        .where(finalWhereClause)
        .orderBy(
          sql`${universities.schoolSize} DESC NULLS LAST`,
          asc(universities.name)
        )
        .limit(limit)
        .offset(skip);

      // Fetch saved university IDs for the user if userId is provided
      let savedUniversityIds: string[] = [];
      if (userId) {
        const savedResults = await db
          .select({ universityId: savedUniversities.universityId })
          .from(savedUniversities)
          .where(eq(savedUniversities.userId, userId));

        savedUniversityIds = savedResults.map((s) => s.universityId);
      }

      // Transform results to match expected format
      const transformedResults: UniversityFilterResult[] = results.map(
        (uni) => ({
          id: uni.id,
          slug: uni.slug || undefined,
          name: uni.name,
          website: uni.website || "",
          type: uni.ownership || "",
          location: {
            city: uni.city || "",
            state: uni.state || "",
          },
          admission_rate: uni.admissionRate,
          graduation_rate: uni.graduationRate,
          sat_min: uni.satMin,
          sat_avg: uni.satAvg,
          sat_perc25: uni.satPerc25,
          sat_perc50: uni.satPerc50,
          sat_perc75: uni.satPerc75,
          act_min: uni.actMin,
          act_avg: uni.actAvg,
          act_perc25: uni.actPerc25,
          act_perc50: uni.actPerc50,
          act_perc75: uni.actPerc75,
          cgpa_min: uni.cgpaMin,
          cgpa_avg: uni.cgpaAvg,
          cgpa_perc25: uni.cgpaPerc25,
          cgpa_perc50: uni.cgpaPerc50,
          cgpa_perc75: uni.cgpaPerc75,
          in_state_tuition: 0, // Would need to calculate from pricing rules
          school_size: uni.schoolSize || undefined,
          logo_url: uni.logoUrl || "",
          isLiked: false,
          isCompared: false,
          isSaved: savedUniversityIds.includes(uni.id),
        })
      );

      // Calculate pagination
      const currentPage = Math.floor(skip / limit) + 1;
      const totalPages = Math.ceil(finalTotalCount / limit);

      const response: UniversityApiResponse = {
        count: transformedResults.length,
        total_count: finalTotalCount,
        results: transformedResults,
        page: currentPage,
        total_pages: totalPages,
        hasStrictFilters,
      };

      return response;
    })()
  );
}
