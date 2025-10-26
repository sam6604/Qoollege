import { Suspense } from "react";
import DashboardSkeleton from "@/components/admin/dashboard/dashboard-skeleton";
import DashboardContent from "@/components/admin/dashboard/dashboard-content";
import {
  getUniversitySummary,
  getUserAssignmentTable,
  getAssignmentHeatmap,
  getStateMetrics,
  getDailyRunRate,
  getDailyAverages,
  getPublishRate,
} from "@/lib/actions/admin/dashboard";

// Helper function to format heatmap data
function formatHeatmapData(
  rawData: Array<{ validator: string; daily: number[] }>,
) {
  return rawData
    .map((entry) => {
      const totalAssigned = entry.daily.reduce((a, b) => a + b, 0);
      return {
        validator: entry.validator,
        assigned: totalAssigned,
        published: Math.floor(totalAssigned * 0.6), // dummy value or real if available
      };
    })
    .filter(
      (entry) =>
        (entry.assigned && entry.assigned > 0) ||
        (entry.published && entry.published > 0),
    );
}

async function DashboardData() {
  // Fetch all data in parallel
  const [
    summaryResult,
    userAssignmentResult,
    rawHeatmapDataResult,
    stateMetricsResult,
    dailyRunRateResult,
    dailyAveragesResult,
    publishRateResult,
  ] = await Promise.all([
    getUniversitySummary(),
    getUserAssignmentTable(),
    getAssignmentHeatmap(),
    getStateMetrics(),
    getDailyRunRate(),
    getDailyAverages(),
    getPublishRate(),
  ]);

  // Check for errors in each result
  if (summaryResult.error) {
    return (
      <div className="p-8 text-red-500">
        Error loading summary: {summaryResult.error.message}
      </div>
    );
  }
  if (userAssignmentResult.error) {
    return (
      <div className="p-8 text-red-500">
        Error loading user assignment: {userAssignmentResult.error.message}
      </div>
    );
  }
  if (rawHeatmapDataResult.error) {
    return (
      <div className="p-8 text-red-500">
        Error loading heatmap: {rawHeatmapDataResult.error.message}
      </div>
    );
  }
  if (stateMetricsResult.error) {
    return (
      <div className="p-8 text-red-500">
        Error loading state metrics: {stateMetricsResult.error.message}
      </div>
    );
  }
  if (dailyRunRateResult.error) {
    return (
      <div className="p-8 text-red-500">
        Error loading daily run rate: {dailyRunRateResult.error.message}
      </div>
    );
  }
  if (dailyAveragesResult.error) {
    return (
      <div className="p-8 text-red-500">
        Error loading daily averages: {dailyAveragesResult.error.message}
      </div>
    );
  }
  if (publishRateResult.error) {
    return (
      <div className="p-8 text-red-500">
        Error loading publish rate: {publishRateResult.error.message}
      </div>
    );
  }

  // Extract data from results and format heatmap data
  const summary = summaryResult.data!;
  const userAssignment = userAssignmentResult.data!;
  const rawHeatmapData = rawHeatmapDataResult.data!;
  const stateMetrics = stateMetricsResult.data!;
  const dailyRunRate = dailyRunRateResult.data!;
  const dailyAverages = dailyAveragesResult.data!;
  const publishRate = publishRateResult.data!;
  const assignmentHeatMap = formatHeatmapData(rawHeatmapData);

  return (
    <DashboardContent
      summary={summary}
      userAssignment={userAssignment}
      assignmentHeatMap={assignmentHeatMap}
      stateMetrics={stateMetrics}
      dailyRunRate={dailyRunRate}
      dailyAverages={dailyAverages}
      publishRate={publishRate}
    />
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <DashboardData />
    </Suspense>
  );
}
