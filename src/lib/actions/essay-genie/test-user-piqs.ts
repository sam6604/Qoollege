"use server";

import { getUserPiqsAction, getUserPiqsForClientAction } from "./get-user-piqs";

/**
 * Test function to verify the getUserPiqsAction returns the expected data structure
 * This can be called from a test route or during development
 */
export async function testUserPiqsData(userId: string) {
  console.log("🧪 Testing getUserPiqsAction...");

  try {
    // Test the raw action
    const rawResult = await getUserPiqsAction(userId);
    console.log("Raw result success:", rawResult.success);

    if (rawResult.success) {
      console.log("Raw data sample:", rawResult.data.slice(0, 2));
      console.log("Total PIQs found:", rawResult.data.length);

      // Check for university and program data
      const withUniversity = rawResult.data.filter((piq) => piq.universityName);
      const withProgram = rawResult.data.filter((piq) => piq.programName);
      const standalone = rawResult.data.filter(
        (piq) => !piq.universityId && !piq.programId
      );

      console.log("PIQs with university:", withUniversity.length);
      console.log("PIQs with program:", withProgram.length);
      console.log("Standalone PIQs:", standalone.length);
    } else {
      console.error("Raw result error:", rawResult.error);
    }

    // Test the client-formatted action
    console.log("\n🎯 Testing getUserPiqsForClientAction...");
    const clientResult = await getUserPiqsForClientAction(userId);
    console.log("Client result success:", clientResult.success);

    if (clientResult.success) {
      console.log("Client data sample:", clientResult.data.slice(0, 2));
      console.log("Total transformed PIQs:", clientResult.data.length);

      // Verify the data structure matches essayPiq interface
      const samplePiq = clientResult.data[0];
      if (samplePiq) {
        console.log("Sample PIQ structure:");
        console.log("- ID type:", typeof samplePiq.id);
        console.log("- Has universityName:", !!samplePiq.universityName);
        console.log("- Has programName:", !!samplePiq.programName);
        console.log("- UCQ generated:", samplePiq.ucq_generated);
      }
    } else {
      console.error("Client result error:", clientResult.error);
    }

    return {
      success: true,
      rawResult,
      clientResult,
    };
  } catch (error) {
    console.error("Test failed:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}
