export interface User {
  id: string;
  email: string;
  firstName: string | null;
  lastName?: string | null;
  isActive?: boolean;
}

export interface TaskCategoryConfig {
  color?: string;
  icon?: string;
  priority?: number;
  [key: string]: unknown;
}

export interface TaskTypeConfig {
  defaultDueDate?: number; // days
  requiredFields?: string[];
  permissions?: string[];
  [key: string]: unknown;
}

export interface TaskCategory {
  id: string;
  name: string;
  description: string | null;
  config: TaskCategoryConfig | null;
}

export interface TaskType {
  id: string;
  name: string;
  description: string | null;
  config: TaskTypeConfig | null;
  category?: TaskCategory;
}

export interface Task {
  id: string;
  title: string;
  description: string | null;
  type_id: string;
  status: string;
  assigned_to: string;
  assigned_by: string;
  university_id: string | null;
  dueDate?: string | null;
  created_at: string;
  updated_at: string;
  creator?: User;
  assignee?: User;
  task_type?: TaskType;
  university?: {
    id: string;
    name: string;
    [key: string]: unknown;
  } | null;
}

export interface Comment {
  id: string;
  content: string;
  taskId: string;
  authorId: string;
  createdAt: string;
  updatedAt?: string;
  author: {
    id: string;
    firstName: string | null;
    lastName: string | null;
    email: string;
  };
}

// Legacy export for backwards compatibility
export interface tUser extends User {
  first_name: string | null;
  last_name?: string | null;
  is_active: boolean;
}
