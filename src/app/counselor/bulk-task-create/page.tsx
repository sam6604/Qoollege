import { Suspense } from "react";
import { getAllCounselorStudents } from "@/lib/actions/counselor/dashboard";
import { getTaskTypesForBulkCreate } from "@/lib/actions/counselor/bulk-tasks";
import { BulkTaskCreateClient } from "./bulk-task-create-client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2 } from "lucide-react";

// Loading skeleton
function FormLoading() {
  return (
    <div className="flex items-center justify-center py-12">
      <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
    </div>
  );
}

// Form content
async function BulkTaskForm() {
  const [studentsResult, taskTypesResult] = await Promise.all([
    getAllCounselorStudents(),
    getTaskTypesForBulkCreate(),
  ]);

  if (!studentsResult.success || !studentsResult.data) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        Failed to load students. Please try again.
      </div>
    );
  }

  if (!taskTypesResult.success || !taskTypesResult.data) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        Failed to load task types. Please try again.
      </div>
    );
  }

  if (studentsResult.data.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <p className="mb-2">No students assigned to you yet.</p>
        <p className="text-sm">
          Students need to be assigned to you before you can create tasks for them.
        </p>
      </div>
    );
  }

  return (
    <BulkTaskCreateClient
      students={studentsResult.data}
      taskTypes={taskTypesResult.data}
    />
  );
}

export default function BulkTaskCreatePage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Bulk Task Create</h1>
        <p className="text-muted-foreground">
          Create tasks for multiple students at once.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Create Tasks</CardTitle>
          <CardDescription>
            Fill out the task details and select which students should receive this task.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Suspense fallback={<FormLoading />}>
            <BulkTaskForm />
          </Suspense>
        </CardContent>
      </Card>
    </div>
  );
}

