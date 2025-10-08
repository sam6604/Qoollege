"use server";

import { tryCatch } from "@/lib/try-catch";
import { themes } from "./themes-data";
export interface Theme {
  category: string;
  theme: string;
  common_titles: string[];
  description: string;
  cip_codes: string[];
}

export async function getThemes() {
  // const result = await tryCatch(
  //   (async () => {
  //     const response = await fetch(
  //       `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/themes/new`,
  //       {
  //         cache: "force-cache", // Cache themes data as it doesn't change often
  //         next: {
  //           revalidate: 3600, // Revalidate every hour
  //         },
  //       }
  //     );

  //     if (!response.ok) {
  //       throw new Error("Failed to fetch themes");
  //     }

  //     const themesData = await response.json();
  //     return themesData as Theme[];
  //   })()
  // );

  // if (result.error) {
  //   console.error("Error fetching themes:", result.error);
  //   return { success: false, error: result.error.message, data: [] };
  // }

  return { success: true, data: themes || [] };
}
