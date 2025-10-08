"use server";

import { revalidatePath } from "next/cache";
import { tryCatch } from "@/lib/try-catch";

/**
 * Revalidates the dashboard layout and specified paths to reflect updated subscription status.
 * This provides a smoother UX than router.refresh() by only re-fetching what's necessary.
 */
export async function revalidateSubscription(additionalPaths: string[] = []) {
  const result = await tryCatch(
    (async () => {
      // Revalidate the main dashboard layout - this will update the sidebar subscription status
      revalidatePath("/(dashboard)", "layout");

      // Also revalidate the root dashboard page
      revalidatePath("/");

      // Revalidate any additional paths that might show subscription status
      for (const path of additionalPaths) {
        revalidatePath(path);
      }

      return {
        success: true,
        message: "Subscription status refreshed successfully",
      };
    })()
  );

  if (result.error) {
    console.error("Failed to revalidate subscription:", result.error);
    return { success: false, error: result.error.message };
  }

  return result.data;
}
