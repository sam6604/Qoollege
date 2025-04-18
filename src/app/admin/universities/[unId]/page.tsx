import { College, CollegeData } from "@/types/admin-universtiy";
import UniversityForm from "./university-form";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { fetchWithAuth } from "@/lib/api";
import { tryCatch } from "@/lib/try-catch";
import { universities } from "@/components/admin/universities/universities-table";
import { string } from "zod";

import UniversityFormWrapper from "./university-form-wrapper";

async function getUniversities(universityId: string): Promise<College> {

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
        return {} as College;
    }
}

async function updateUniversites(universityId: string, data: CollegeData): Promise<College> {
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
    const universities = await getUniversities(unId);

    // const university = universities.map((university) => university)
    // console.log("Initial college data:", university);

    return (
        <main className="container mx-auto mt-4">
            <div className="">
                <UniversityFormWrapper
                    initialCollege={universities}
                />
                {/* <UniversityForm initialCollege={university} /> */}
            </div>
        </main>
    );
}