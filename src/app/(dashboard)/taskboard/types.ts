export interface CreateTaskSuccessResult {
  success: true;
  task: {
    id: string;
    title: string;
    description: string | null;
    typeId: string;
    status: string;
    assignedBy: string | null;
    assignedTo: string | null;
    universityId: string | null;
    dueDate: string | null;
    isArchived: boolean | null;
    archivedAt: string | null;
    createdAt: string;
    updatedAt: string;
  };
  message: string;
}

export interface CreateTaskErrorResult {
  success: false;
  error: string;
}

export type CreateTaskResult = CreateTaskSuccessResult | CreateTaskErrorResult;

export interface CreateDefaultTasksSuccessResult {
  success: true;
  message: string;
  created_categories_count: number;
  created_task_types_count: number;
  created_tasks_count: number;
  skipped_tasks_count: number;
  grade: number;
  user_id: string;
}

export interface CreateDefaultTasksErrorResult {
  success: false;
  error: string;
}

export enum TaskStatus {
  PENDING = "pending",
  IN_PROGRESS = "in_progress", 
  COMPLETED = "completed"
}

export type CreateDefaultTasksResult =
  | CreateDefaultTasksSuccessResult
  | CreateDefaultTasksErrorResult;
