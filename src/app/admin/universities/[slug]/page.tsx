import type {
  University,
  UniversityFieldSource,
} from "@/types/admin-universtiy";
import type { UniversityDTO } from "@/types/admin/universities";
import type { UniversityFilterResult } from "@/types/university";

import UniversityFormWrapper from "./university-form-wrapper";
import { ChevronLeft, History, MessageCircle } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import UniversityStoreUpdater from "./university-store-updater";
import ApprovalButton from "@/components/admin/universities/approval-button";
import ApproveRejectButton from "@/components/admin/universities/approve-reject-button";
import CardIdDisplay from "@/components/admin/universities/card-id-display";
import {
  getComments,
  getUniversityBySlug,
  getUniversitySources,
} from "@/lib/actions/admin/universities";
import { CommentsPanel } from "./comments-panel";
import { notFound } from "next/navigation";
import { isValidSlug } from "@/lib/utils/slug-validation";

type PageProps = {
  slug: string;
};


export default async function University({
  params,
}: {
  params: Promise<PageProps>;
}) {
  const { slug } = await params;

  // Validate slug format server-side
  if (!isValidSlug(slug)) {
    return notFound();
  }

  const formatPhoneNumber = (phone: string) => {
    let numericValue = phone.replace(/\D/g, "");
    numericValue = numericValue.slice(0, 10);
    return numericValue.length === 10
      ? numericValue.replace(
          /(\d{3})(\d{3})(\d{4})/,
          (_match, p1, p2, p3) => `(${p1}) ${p2}-${p3}`
        )
      : numericValue;
  }; 
  const university = await getUniversityBySlug(slug);
  if (!university) {
    return notFound();
  }

  const universityId = university.id;
  const rawComments = await getComments(universityId);
  const comments = rawComments.map((comment) => ({
    id: comment.id,
    content: comment.content,
    createdAt: new Date(comment.createdAt),
    author: comment.author
      ? {
          id: comment.author.id,
          firstName: comment.author.firstName || "",
          lastName: comment.author.lastName || "",
        }
      : {
          id: "",
          firstName: "",
          lastName: "",
        },
    mentions: comment.mentions || [],
  }));

  const universitySources = await getUniversitySources(universityId);

  // Create a minimal UniversityFilterResult for CommentsPanel (only needs id and name)
  const universityForComments: UniversityFilterResult = {
    id: university.id,
    name: university.name,
    slug: university.slug,
    website: university.website || "",
    type: university.academics?.ownership || "",
    location: {
      city: university.location?.city || "",
      state: university.location?.state || "",
    },
    admission_rate: university.academics?.admission_rate || null,
    graduation_rate: university.academics?.graduation_rate || null,
    sat_min: university.admissions?.SAT?.min || null,
    sat_avg: university.admissions?.SAT?.avg || null,
    sat_perc25: university.admissions?.SAT?.perc25 || null,
    sat_perc50: university.admissions?.SAT?.perc50 || null,
    sat_perc75: university.admissions?.SAT?.perc75 || null,
    act_min: university.admissions?.ACT?.min || null,
    act_avg: university.admissions?.ACT?.avg || null,
    act_perc25: university.admissions?.ACT?.perc25 || null,
    act_perc50: university.admissions?.ACT?.perc50 || null,
    act_perc75: university.admissions?.ACT?.perc75 || null,
    cgpa_min: university.admissions?.CGPA?.min || null,
    cgpa_avg: university.admissions?.CGPA?.avg || null,
    cgpa_perc25: university.admissions?.CGPA?.perc25 || null,
    cgpa_perc50: university.admissions?.CGPA?.perc50 || null,
    cgpa_perc75: university.admissions?.CGPA?.perc75 || null,
    in_state_tuition: university.academics?.cost_per_credit?.in_state || 0,
    school_size: university.school_size || undefined,
    logo_url: university.media?.logo_url || "",
  };

  const universityData = {
    id: university?.id || "",
    slug: university?.slug || slug,
    version: university?.version || "",
    unid: university?.unid || "",
    s_card_id: university?.s_card_id || 0,
    name: university?.name || "",
    website: university?.website || "",
    logo_url: university?.media?.logo_url || null,
    banner_image_url: university?.media?.banner_image_url || null,
    contact_phone: university?.contact?.phone
      ? formatPhoneNumber(university.contact.phone)
      : null,
    contact_email: university?.contact?.email || null,
    city: university?.location?.city || "",
    state: university?.location?.state || "",
    region: university?.location?.region || "",
    division: university?.location?.division || "",
    address: university?.location?.address || "",
    latitude: university?.location?.latitude || 0,
    longitude: university?.location?.longitude || 0,
    ownership: university?.academics?.ownership || "",
    common_app_url:
      university?.academics?.application_methods?.common_app_url || "",
    institution_url:
      university?.academics?.application_methods?.institution_url || "",
    admission_rate: university?.academics?.admission_rate || null,
    graduation_rate: university?.academics?.graduation_rate || null,
    early_action_deadline:
      university?.academics?.deadline?.early_action || null,
    regular_deadline: university?.academics?.deadline?.regular || null,
    transfer_deadline: university?.academics?.deadline?.transfer || null,
    sat_optional: university?.admissions?.optional || false,
    sat_min: university?.admissions?.SAT?.min || null,
    sat_avg: university?.admissions?.SAT?.avg || null,
    sat_perc25: university?.admissions?.SAT?.perc25 || null,
    sat_perc50: university?.admissions?.SAT?.perc50 || null,
    sat_perc75: university?.admissions?.SAT?.perc75 || null,
    act_min: university?.admissions?.ACT?.min || null,
    act_avg: university?.admissions?.ACT?.avg || null,
    act_perc25: university?.admissions?.ACT?.perc25 || null,
    act_perc50: university?.admissions?.ACT?.perc50 || null,
    act_perc75: university?.admissions?.ACT?.perc75 || null,
    cgpa_min: university?.admissions?.CGPA?.min || null,
    cgpa_avg: university?.admissions?.CGPA?.avg || null,
    cgpa_perc25: university?.admissions?.CGPA?.perc25 || null,
    cgpa_perc50: university?.admissions?.CGPA?.perc50 || null,
    cgpa_perc75: university?.admissions?.CGPA?.perc75 || null,
    programs: university?.programs || [],
    athletics: university?.athletics || [],
    extracurriculars: university?.extracurriculars || [],
    campus_setting: university?.campus_setting || null,
    school_size: university?.school_size || null,
    // Fix cost per credit mapping to use correct nested structure from API
    cost_per_credit_in_state:
      university?.academics?.cost_per_credit?.in_state || null,
    cost_per_credit_out_of_state:
      university?.academics?.cost_per_credit?.out_of_state || null,
    university_group: university?.university_group || null,
    is_rigor: university?.is_rigor || false,
    public_tags: university?.public_tags || [],
    internal_tags: university?.internal_tags || [],
  } as University;

  const universitySourceData: UniversityFieldSource[] = (
    universitySources || []
  ).map((source) => ({
    id: source.id,
    university_id: source.universityId,
    field: source.field,
    source: Array.isArray(source.source) ? source.source : [],
  }));

  return (
    <main className="w-full max-h-screen mt-4 ">
      {/* Client component to update the store */}
      <UniversityStoreUpdater
        universityId={universityId}
        universityName={university?.name || ""}
        universityStatus={university?.status || ""}
      />

      <h1 className="font-bold text-2xl px-6 py-4 flex items-center gap-2 border-b bg-white sticky top-0 z-10">
        <Link href={`/admin/universities`}>
          <ChevronLeft className="size-8 stroke-primary" />
        </Link>

        <div className="flex items-center gap-2">
          Editing{" "}
          <CardIdDisplay
            sCardId={university?.s_card_id || 0}
            name={university?.name || ""}
          />
        </div>

        <div className="ml-auto space-x-2">
          <CommentsPanel university={universityForComments} comments={comments} />
          <Button variant="outline" size="sm" asChild>
            <Link
              href={`/admin/universities/${slug}/history`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <History className="size-4" />
              View History
            </Link>
          </Button>
        </div>

        {/* Request for Approval Button */}
        {(university?.status?.toLowerCase() === "draft" ||
          university?.status?.toLowerCase() === "ready" ||
          university?.status?.toLowerCase() === "rejected") && (
          <ApprovalButton universityId={university?.id || ""} />
        )}
        {university?.status?.toLowerCase() === "pending_approval" && (
          <ApproveRejectButton universityId={university?.id || ""} />
        )}
      </h1>

      <div className="w-full">
        <UniversityFormWrapper
          university={universityData}
          universitySourceData={universitySourceData}
        />
      </div>
    </main>
  );
}

