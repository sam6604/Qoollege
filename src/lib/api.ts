import { useAuthStore } from "@/store/authStore";
import { getSession } from "next-auth/react";

export async function fetchWithAuth(
  url: string,
  options: RequestInit = {},
  token?: string
) {
  // token =
  //   "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJleHAiOjE3NDE2MjkyMDgsInN1YiI6ImU0ZTk0YTdiLTZhMTgtNGFjOC1iNTdjLTUyMDhkOGIxYWRhMyIsImZpcnN0X25hbWUiOiJNZWV0IiwibGFzdF9uYW1lIjoiVnlhcyIsImVtYWlsIjoibWVldHd5YXNAZ21haWwuY29tIn0.se1wukIh3hKEvPMdB00FmcAAdEEH9jlwyEV0hPri6ko";
  if (token) {
    const headers = new Headers({
      "Content-Type": "application/json",
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
      ...Object.fromEntries(new Headers(options.headers)),
    });

    return fetch(url, {
      ...options,
      headers,
    });
  }

  const session = await getSession();
  const backendToken = session?.backendToken!;

  // Merge headers properly
  const headers = new Headers({
    "Content-Type": "application/json",
    Accept: "application/json",
    Authorization: `Bearer ${backendToken}`,
    ...Object.fromEntries(new Headers(options.headers)),
  });

  return fetch(url, {
    ...options,
    headers,
  });
}

import type { University, UniversityFilters } from "@/types/university";

// Define the API response type based on the sample
interface UniversityApiResponse {
  filter_count: number;
  current_page: number;
  total_pages: number;
  filtered_universities: University[];
  skip: number;
  limit: number;
}

export async function getUniversities(
  filters: UniversityFilters,
  skip = 0,
  limit = 10
): Promise<{
  universities: University[];
  total: number;
  currentPage: number;
  totalPages: number;
}> {
  try {
    // Build query parameters
    const queryParams = new URLSearchParams();

    // Add filter parameters
    if (filters.actRange.min > 0)
      queryParams.append("min_act_score", filters.actRange.min.toString());
    if (filters.actRange.max < 36)
      queryParams.append("max_act_score", filters.actRange.max.toString());

    if (filters.admissionRate.min > 0)
      queryParams.append(
        "min_admission_rate",
        (filters.admissionRate.min * 100).toString()
      );
    if (filters.admissionRate.max < 1)
      queryParams.append(
        "max_admission_rate",
        (filters.admissionRate.max * 100).toString()
      );

    if (filters.satRange.min > 0)
      queryParams.append("min_sat_score", filters.satRange.min.toString());
    if (filters.satRange.max < 1600)
      queryParams.append("max_sat_score", filters.satRange.max.toString());

    if (filters.studentPopulation.min > 0)
      queryParams.append(
        "min_student_population",
        filters.studentPopulation.min.toString()
      );
    if (filters.studentPopulation.max < 100000)
      queryParams.append(
        "max_student_population",
        filters.studentPopulation.max.toString()
      );

    if (filters.graduationRate.min > 0)
      queryParams.append(
        "min_graduation_rate",
        (filters.graduationRate.min * 100).toString()
      );
    if (filters.graduationRate.max < 1)
      queryParams.append(
        "max_graduation_rate",
        (filters.graduationRate.max * 100).toString()
      );

    if (filters.annualCost.min > 0)
      queryParams.append("min_annual_cost", filters.annualCost.min.toString());
    if (filters.annualCost.max < 100000)
      queryParams.append("max_annual_cost", filters.annualCost.max.toString());

    // Add school types
    if (filters.schoolTypes.length > 0) {
      filters.schoolTypes.forEach((type) => {
        queryParams.append("type_of_school", type);
      });
    }

    // Add search query if provided
    if (filters.search) {
      queryParams.append("search", filters.search);
    }

    // Add pagination parameters
    queryParams.append("skip", skip.toString());
    queryParams.append("limit", limit.toString());

    // Make the API call directly to the external API
    const apiUrl = `${
      process.env.NEXT_PUBLIC_API_URL
    }/api/v1/universities/universities/filter?${queryParams.toString()}`;

    // Since this is running on the server, we can make the request directly
    const response = await fetch(apiUrl, {
      headers: {
        accept: "application/json",
      },
      cache: "no-store",
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch universities: ${response.status}`);
    }

    const data = (await response.json()) as UniversityApiResponse;

    return {
      universities: data.filtered_universities || [],
      total: data.filter_count || 0,
      currentPage: data.current_page || 1,
      totalPages: data.total_pages || 1,
    };
  } catch (error) {
    console.error("Error fetching universities:", error);
    return {
      universities: [],
      total: 0,
      currentPage: 1,
      totalPages: 1,
    };
  }
}
