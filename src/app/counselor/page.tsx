import { Suspense } from "react";
import { getCounselorStats, getCounselorStudents } from "@/lib/actions/counselor/dashboard";
import { CounselorDashboardClient } from "./dashboard-client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, ClipboardList, Clock, CheckCircle2, Loader2, Play } from "lucide-react";

// Stats Card Component
function StatsCard({
  title,
  value,
  icon: Icon,
  description,
}: {
  title: string;
  value: number;
  icon: React.ElementType;
  description?: string;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        <Icon className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value}</div>
        {description && (
          <p className="text-xs text-muted-foreground">{description}</p>
        )}
      </CardContent>
    </Card>
  );
}

// Loading skeleton for stats
function StatsLoading() {
  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
      {[1, 2, 3, 4, 5].map((i) => (
        <Card key={i}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <div className="h-4 w-24 bg-muted animate-pulse rounded" />
            <div className="h-4 w-4 bg-muted animate-pulse rounded" />
          </CardHeader>
          <CardContent>
            <div className="h-8 w-16 bg-muted animate-pulse rounded" />
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

// Stats section component
async function StatsSection() {
  const statsResult = await getCounselorStats();

  if (!statsResult.success || !statsResult.data) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        Failed to load statistics.
      </div>
    );
  }

  const stats = statsResult.data;

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
      <StatsCard
        title="Total Students"
        value={stats.totalStudents}
        icon={Users}
        description="Students you're managing"
      />
      <StatsCard
        title="Total Tasks"
        value={stats.totalTasks}
        icon={ClipboardList}
        description="Tasks assigned to students"
      />
      <StatsCard
        title="Pending Tasks"
        value={stats.pendingTasks}
        icon={Clock}
        description="Awaiting student action"
      />
      <StatsCard
        title="In Progress"
        value={stats.inProgressTasks}
        icon={Play}
        description="Currently being worked on"
      />
      <StatsCard
        title="Completed Tasks"
        value={stats.completedTasks}
        icon={CheckCircle2}
        description="Finished by students"
      />
    </div>
  );
}

// Table loading skeleton
function TableLoading() {
  return (
    <div className="flex items-center justify-center py-12">
      <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
    </div>
  );
}

// Students table section
async function StudentsSection({
  page,
  search,
}: {
  page: number;
  search?: string;
}) {
  const studentsResult = await getCounselorStudents(page, 10, search);

  if (!studentsResult.success || !studentsResult.data) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        Failed to load students.
      </div>
    );
  }

  return <CounselorDashboardClient initialData={studentsResult.data} />;
}

export default async function CounselorDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; search?: string }>;
}) {
  const params = await searchParams;
  const page = params.page ? parseInt(params.page, 10) : 1;
  const search = params.search;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Counselor Dashboard</h1>
        <p className="text-muted-foreground">
          Manage your students and track their progress.
        </p>
      </div>

      {/* Stats Section */}
      <Suspense fallback={<StatsLoading />}>
        <StatsSection />
      </Suspense>

      {/* Students Table Section */}
      <Card>
        <CardHeader>
          <CardTitle>Your Students</CardTitle>
        </CardHeader>
        <CardContent>
          <Suspense fallback={<TableLoading />}>
            <StudentsSection page={page} search={search} />
          </Suspense>
        </CardContent>
      </Card>
    </div>
  );
}
