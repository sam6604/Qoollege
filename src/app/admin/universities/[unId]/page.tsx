import type { University, UniversityData, UniversityResponse } from "@/types/admin-universtiy";
import { auth } from "@/auth";
import { redirect } from "next/navigation";

import UniversityFormWrapper from "./university-form-wrapper";

async function getUniversity(universityId: string): Promise<UniversityResponse> {

    try {
        const session = await auth();
        if (!session) {
            redirect("/sign-in");
        }
        console.log("UNID", universityId);
        const response = await fetch(
            `${process.env.NEXT_PUBLIC_API_URL}/api/v1/university/${universityId}`,
            {
                method: "GET",
            },
        );

        if (!response.ok) {
            const errorText = await response.text(); // log the actual response
            console.error("API Error Response:", response.status, errorText);
            throw new Error("Failed to fetch university data");
        }

        return response.json();
    } catch (error) {
        console.error("Error fetching preferences:", error);
        // Return empty preferences if fetch fails
        return {} as UniversityResponse;
    }
}

async function updateUniversites(universityId: string, data: UniversityData): Promise<UniversityResponse> {
    try {
        const response = await fetch(
            `${process.env.NEXT_PUBLIC_API_URL}/api/v1/university/${universityId}`,
            {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(data),
            },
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
    params: { unId: string }
}

export default async function University({ params }: PageProps) {
    console.log("params", params);
    const unId = params.unId
    console.log("University ID:", unId);
    const university = await getUniversity(unId);

    // const university = universities.map((university) => university)
    // console.log("Initial college data:", university);

    const universityData = {
        id: university.id,
        version: university.version,
        unid: university.unid,
        s_card_id: university.s_card_id,
        name: university.name,
        description: university.description,
        website: university.website,
        logo_url: university.media?.logo_url,
        banner_image_url: university.media?.banner_image_url,
        contact_phone: university.contact?.phone,
        contact_email: university.contact?.email,
        city: university.location?.city,
        state: university.location?.state,
        region: university.location?.region,
        division: university.location?.division,
        address: university.location?.address,
        latitude: university.location?.latitude,
        longitude: university.location?.longitude,
        ownership: university.academics?.ownership,
        tuition_in_state: university.academics?.tuition?.in_state,
        tuition_out_of_state: university.academics?.tuition?.out_of_state,
        common_app_url: university.academics?.application_methods?.common_app_url,
        institution_url: university.academics?.application_methods?.institution_url,
        admission_rate: university.academics?.admission_rate,
        graduation_rate: university.academics?.graduation_rate,
        early_action_deadline: university.academics?.deadline?.early_action,
        regular_deadline: university.academics?.deadline?.regular,
        transfer_deadline: university.academics?.deadline?.transfer,
        sat_optional: university.admissions?.optional,
        sat_min: university.admissions?.SAT?.min,
        sat_max: university.admissions?.SAT?.max,
        sat_avg: university.admissions?.SAT?.avg,
        sat_perc25: university.admissions?.SAT?.perc25,
        sat_perc50: university.admissions?.SAT?.perc50,
        sat_perc75: university.admissions?.SAT?.perc75,
        act_min: university.admissions?.ACT?.min,
        act_max: university.admissions?.ACT?.max,
        act_avg: university.admissions?.ACT?.avg,
        act_perc25: university.admissions?.ACT?.perc25,
        act_perc50: university.admissions?.ACT?.perc50,
        act_perc75: university.admissions?.ACT?.perc75,
        cgpa_min: university.admissions?.CGPA?.min,
        cgpa_max: university.admissions?.CGPA?.max,
        cgpa_avg: university.admissions?.CGPA?.avg,
        cgpa_perc25: university.admissions?.CGPA?.perc25,
        cgpa_perc50: university.admissions?.CGPA?.perc50,
        cgpa_perc75: university.admissions?.CGPA?.perc75,
        weighted_CGPA_min: university.admissions?.weighted_CGPA?.min,
        weighted_CGPA_max: university.admissions?.weighted_CGPA?.max,
        weighted_CGPA_avg: university.admissions?.weighted_CGPA?.avg,
        weighted_CGPA_perc25: university.admissions?.weighted_CGPA?.perc25,
        weighted_CGPA_perc50: university.admissions?.weighted_CGPA?.perc50,
        weighted_CGPA_perc75: university.admissions?.weighted_CGPA?.perc75,
        programs: university.programs || [],
        athletics: university.athletics || [],
        extracurriculars: university.extracurriculars || []
    } as University

    return (
        <main className="container mx-auto mt-4">
            <div className="">
                <UniversityFormWrapper
                    university={universityData}
                />
            </div>
        </main>
    );
}