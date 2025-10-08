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
  rawData: Array<{ validator: string; daily: number[] }>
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
        (entry.published && entry.published > 0)
    );
}

async function DashboardData() {
  // Fetch all data in parallel
  const [
    summary,
    userAssignment,
    rawHeatmapData,
    stateMetrics,
    dailyRunRate,
    dailyAverages,
    publishRate,
  ] = await Promise.all([
    getUniversitySummary(),
    getUserAssignmentTable(),
    getAssignmentHeatmap(),
    getStateMetrics(),
    getDailyRunRate(),
    getDailyAverages(),
    getPublishRate(),
  ]);

  // Format heatmap data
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
