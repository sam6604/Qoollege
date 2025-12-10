export interface User {
  id: string;
  email: string;
  firstName: string | null;
  lastName?: string | null;
  isActive?: boolean;
}

export interface TaskCategory {
  id: string;
  name: string;
  description: string | null;
  config: any;
}

export interface TaskType {
  id: string;
  name: string;
  description: string | null;
  config: any;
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
  university?: any;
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
