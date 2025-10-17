"use server";

import { db } from "@/db/db";
import {
  universities,
  programs,
  athletics,
  extracurriculars,
} from "@/db/schema";
import { eq, inArray, asc, not, and } from "drizzle-orm";
import { tryCatch } from "@/lib/try-catch";
import type { University } from "@/types/university";

/**
 * Fetch multiple universities by their IDs for comparison
 * This is optimized to fetch all universities and their related data in a single batch
 */
export async function getUniversitiesForComparison(universityIds: string[]) {
  return tryCatch(
    (async () => {
      // Validate inputs
      if (!universityIds || universityIds.length === 0) {
        throw new Error("At least one university ID is required");
      }

      // Validate UUID format for all IDs
      const uuidRegex =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

      for (const id of universityIds) {
        if (!uuidRegex.test(id)) {
          throw new Error(`Invalid university ID format: ${id}`);
        }
      }

      // Fetch all universities and their related data in parallel
      const [
        fetchedUniversities,
        allPrograms,
        allAthletics,
        allExtracurriculars,
      ] = await Promise.all([
        // Get all universities
        db
          .select()
          .from(universities)
          .where(inArray(universities.id, universityIds)),

        // Get all programs for these universities (excluding UNKNOWN pricing type)
        db
          .select()
          .from(programs)
          .where(
            and(
              inArray(programs.universityId, universityIds),
              not(eq(programs.pricingType, "UNKNOWN"))
            )
          )
          .orderBy(asc(programs.title)),

        // Get all athletics for these universities
        db
          .select()
          .from(athletics)
          .where(inArray(athletics.universityId, universityIds))
          .orderBy(asc(athletics.title)),

        // Get all extracurriculars for these universities
        db
          .select()
          .from(extracurriculars)
          .where(inArray(extracurriculars.universityId, universityIds))
          .orderBy(asc(extracurriculars.title)),
      ]);

      // Check if we got all requested universities
      if (fetchedUniversities.length === 0) {
        throw new Error("No universities found with the provided IDs");
      }

      // Group related data by university ID for efficient lookup
      const programsByUniversity = new Map<string, typeof allPrograms>();
      const athleticsByUniversity = new Map<string, typeof allAthletics>();
      const extracurricularsByUniversity = new Map<
        string,
        typeof allExtracurriculars
      >();

      allPrograms.forEach((program) => {
        if (!programsByUniversity.has(program.universityId)) {
          programsByUniversity.set(program.universityId, []);
        }
        programsByUniversity.get(program.universityId)?.push(program);
      });

      allAthletics.forEach((athletic) => {
        if (!athleticsByUniversity.has(athletic.universityId)) {
          athleticsByUniversity.set(athletic.universityId, []);
        }
        athleticsByUniversity.get(athletic.universityId)?.push(athletic);
      });

      allExtracurriculars.forEach((extra) => {
        if (!extracurricularsByUniversity.has(extra.universityId)) {
          extracurricularsByUniversity.set(extra.universityId, []);
        }
        extracurricularsByUniversity.get(extra.universityId)?.push(extra);
      });

      // Transform each university to match the expected University type
      const transformedUniversities: University[] = fetchedUniversities.map(
        (university) => {
          const universityPrograms =
            programsByUniversity.get(university.id) || [];
          const universityAthletics =
            athleticsByUniversity.get(university.id) || [];
          const universityExtracurriculars =
            extracurricularsByUniversity.get(university.id) || [];

          return {
            version: university.version || "1.0",
            id: university.id,
            s_card_id: university.sCardId,
            name: university.name,
            description: "",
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
                in_state: null,
                out_of_state: null,
              },
            },
            admissions: {
              optional: university.satOptional ?? true,
              SAT: {
                min: university.satMin || 0,
                max: 1600,
                avg: university.satAvg || 0,
                perc25: university.satPerc25 || 0,
                perc50: university.satPerc50 || 0,
                perc75: university.satPerc75 || 0,
              },
              ACT: {
                min: university.actMin || 0,
                max: 36,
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
            programs: universityPrograms.map((program) => ({
              id: program.id,
              title: program.title || "",
              cip_code: program.cipCode || 0,
              level: program.level || 0,
              duration: program.duration,
              credits: program.credits,
              pricing_type:
                (program.pricingType as
                  | "CREDIT_BASED"
                  | "FLAT_FEE"
                  | "UNKNOWN") || "UNKNOWN",
              flat_fee_in_state: program.flatFeeInState,
              flat_fee_out_of_state: program.flatFeeOutOfState,
              cost_per_credit: {
                in_state: program.flatFeeInState || 0,
                out_of_state: program.flatFeeOutOfState || 0,
              },
            })),
            athletics: universityAthletics.map((athletic) => ({
              title: athletic.title || "",
              gender: athletic.gender || "",
              division: athletic.division || "",
              div_num: 1,
            })),
            extracurriculars: universityExtracurriculars.map((extra) => ({
              title: extra.title || "",
              type: "activity",
            })),
          };
        }
      );

      // Sort universities to match the original order of universityIds
      const orderedUniversities = universityIds
        .map((id) => transformedUniversities.find((uni) => uni.id === id))
        .filter((uni): uni is University => uni !== undefined);

      return orderedUniversities;
    })()
  );
}
