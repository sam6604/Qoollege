import type {
  University,
  UniversityData,
  UniversityResponse,
  UniversityExtraData,
} from "@/types/admin-universtiy";

import UniversityFormWrapper from "./university-form-wrapper";
import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import UniversityStoreUpdater from "./university-store-updater";
import ApprovalButton from "@/components/admin/universities/approval-button";
import { auth } from "@/old-next-auth";
import ApproveRejectButton from "@/components/admin/universities/approve-reject-button";
import CardIdDisplay from "@/components/admin/universities/card-id-display";
import AIStatusChip from "@/components/admin/universities/ai-status-chip";
import toast from "react-hot-toast";
import { Suspense } from "react";

async function getUniversity(
  universityId: string
): Promise<UniversityResponse> {
  try {
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/api/v1/university/${universityId}`,
      {
        method: "GET",
      }
    );

    if (!response.ok) {
      const errorText = await response.text(); // log the actual response
      console.error("API Error Response:", response.status, errorText);
      throw new Error("Failed to fetch university data");
    }

    return await response.json();
  } catch (error) {
    console.error("Error fetching preferences:", error);
    // Return empty preferences if fetch fails
    return {} as UniversityResponse;
  }
}

async function getUniversitySources(universityId: string) {
  try {
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/api/v1/university/${universityId}/sources`,
      {
        method: "GET",
      }
    );

    if (!response.ok) {
      const errorText = await response.text(); // log the actual response
      console.error("API Error Response:", response.status, errorText);
      // throw new Error("Failed to fetch university sources data");
      return [];
    }

    const result = await response.json();

    return result;
  } catch (error) {
    console.error("Error fetching university sources:", error);
    return [];
  }
}

async function getUniversityExtraData(
  universityId: string
): Promise<UniversityExtraData[]> {
  try {
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/api/v1/university/${universityId}/extra-data`,
      {
        method: "GET",
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error("API Error Response:", response.status, errorText);
      return [];
    }

    const result = await response.json();
    return result;
  } catch (error) {
    console.error("Error fetching university extra data:", error);
    return [];
  }
}

async function updateUniversites(
  universityId: string,
  data: UniversityData
): Promise<UniversityResponse> {
  try {
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/api/v1/university/${universityId}`,
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      }
    );

    if (!response.ok) {
      const errorText = await response.text(); // log the actual response
      console.error("API Error Response:", response.status, errorText);
      throw new Error("Failed to update university data");
    }

    return response.json();
  } catch (error) {
    console.error("Error updating university:", error);
    throw error;
  }
}

type PageProps = {
  unId: string;
};

// export default async function UniversityPage({
//   params,
// }: {
//   params: Promise<{ id: string }>;
// })

export default async function University({
  params,
}: {
  params: Promise<PageProps>;
}) {
  const { unId } = await params;

  const formatPhoneNumber = (phone: string) => {
    let numericValue = phone.replace(/\D/g, "");
    numericValue = numericValue.slice(0, 10);
    return numericValue.length === 10
      ? numericValue.replace(
          /(\d{3})(\d{3})(\d{4})/,
          (match, p1, p2, p3) => `(${p1}) ${p2}-${p3}`
        )
      : numericValue;
  };

  const session = await auth();
  const token = session?.backendToken;

  const university = await getUniversity(unId);

  const universitySources = await getUniversitySources(unId);
  const universityExtraData = await getUniversityExtraData(unId);

  // Process extra data to extract AI completion status and exceptions
  const extraDataMap = universityExtraData.reduce(
    (acc, item) => {
      acc[item.key] = item.value;
      return acc;
    },
    {} as Record<string, string>
  );

  const aiCompletionStatus =
    (extraDataMap["ai_completion_status"] as "complete" | "pending") ||
    "pending";
  const hasAcademicExceptions = !!(
    extraDataMap["sat_min_exception"] ||
    extraDataMap["act_min_exception"] ||
    extraDataMap["cgpa_min_exception"]
  );
  const hasPricingExceptions = !!(
    extraDataMap["pricing_exception"] ||
    extraDataMap["annual_fee_exception"] ||
    extraDataMap["pricing_system_type"]
  );
  const hasProgramExceptions = Object.keys(extraDataMap).some(
    (key) => key.includes("program_") && key.includes("_credits_exception")
  );

  const universityData = {
    id: university.id,
    version: university.version,
    unid: university.unid,
    s_card_id: university.s_card_id,
    name: university.name,
    website: university.website,
    logo_url: university.media?.logo_url,
    banner_image_url: university.media?.banner_image_url,
    contact_phone: university.contact?.phone
      ? formatPhoneNumber(university.contact.phone)
      : null,
    contact_email: university.contact?.email,
    city: university.location?.city,
    state: university.location?.state,
    region: university.location?.region,
    division: university.location?.division,
    address: university.location?.address,
    latitude: university.location?.latitude,
    longitude: university.location?.longitude,
    ownership: university.academics?.ownership,
    common_app_url: university.academics?.application_methods?.common_app_url,
    institution_url: university.academics?.application_methods?.institution_url,
    admission_rate: university.academics?.admission_rate,
    graduation_rate: university.academics?.graduation_rate,
    early_action_deadline: university.academics?.deadline?.early_action,
    regular_deadline: university.academics?.deadline?.regular,
    transfer_deadline: university.academics?.deadline?.transfer,
    sat_optional: university.admissions?.optional,
    sat_min: university.admissions?.SAT?.min,
    sat_avg: university.admissions?.SAT?.avg,
    sat_perc25: university.admissions?.SAT?.perc25,
    sat_perc50: university.admissions?.SAT?.perc50,
    sat_perc75: university.admissions?.SAT?.perc75,
    act_min: university.admissions?.ACT?.min,
    act_avg: university.admissions?.ACT?.avg,
    act_perc25: university.admissions?.ACT?.perc25,
    act_perc50: university.admissions?.ACT?.perc50,
    act_perc75: university.admissions?.ACT?.perc75,
    cgpa_min: university.admissions?.CGPA?.min,
    cgpa_avg: university.admissions?.CGPA?.avg,
    cgpa_perc25: university.admissions?.CGPA?.perc25,
    cgpa_perc50: university.admissions?.CGPA?.perc50,
    cgpa_perc75: university.admissions?.CGPA?.perc75,
    programs: university.programs || [],
    athletics: university.athletics || [],
    extracurriculars: university.extracurriculars || [],
    campus_setting: university.campus_setting,
    school_size: university.school_size,
    // Fix cost per credit mapping to use correct nested structure from API
    cost_per_credit_in_state:
      university.academics?.cost_per_credit?.in_state || null,
    cost_per_credit_out_of_state:
      university.academics?.cost_per_credit?.out_of_state || null,
    university_group: university.university_group,
  } as University;

  const universitySourceData = universitySources;
  return (
    <main className="container mx-auto mt-4">
      {/* Client component to update the store */}
      <UniversityStoreUpdater
        universityId={unId}
        universityName={university.name || ""}
        universityStatus={university.status || ""}
      />

      {/* <Suspense fallback={<div>Loading...</div>}>
        <h2>{university.name}</h2>
      </Suspense> */}

      <h1 className="font-bold text-2xl px-4 flex items-center gap-2 pt-4">
        <Link href={`/admin/universities`}>
          <ChevronLeft className="size-8 stroke-primary" />
        </Link>

        <div className="flex items-center gap-2">
          Editing{" "}
          <CardIdDisplay
            sCardId={university.s_card_id}
            name={university.name || ""}
          />
        </div>

        {/* AI Data Completion Status Chip */}
        <div className="relative">
          <AIStatusChip
            aiStatus={aiCompletionStatus}
            hasAcademicExceptions={hasAcademicExceptions}
            hasPricingExceptions={hasPricingExceptions}
            hasProgramExceptions={hasProgramExceptions}
          />
        </div>

        {/* Request for Approval Button */}
        {(university.status?.toLowerCase() === "draft" ||
          university.status?.toLowerCase() === "ready" ||
          university.status?.toLowerCase() === "rejected") && (
          <ApprovalButton universityId={university.id} />
        )}
        {university.status?.toLowerCase() === "pending_approval" && (
          <ApproveRejectButton universityId={university.id} />
        )}
      </h1>

      <div className="">
        <UniversityFormWrapper
          university={universityData}
          universitySourceData={universitySourceData}
        />
      </div>
    </main>
  );
}
