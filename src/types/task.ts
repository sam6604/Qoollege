export interface tUser {
    id: string;
    email: string;
    first_name: string | null;
    last_name?: string | null;
    is_active: boolean;
  }
  
export interface TaskCategory {
    id: string;
    name: string;
    description: string;
    config: any;
  }
  
  export interface TaskType {
    id: string;
    name: string;
    description: string;
    config: any;
    category: TaskCategory;
  }
  
  export interface Task {
    id: string;
    title: string;
    description: string;
    type_id: string;
    status: string;
    assigned_to: string;
    assigned_by: string;
    university_id: string | null;
    created_at: string;
    updated_at: string;
    creator: tUser;
    assignee: tUser;
    task_type: TaskType;
    university: any;
  }
  
  export interface Comment {
    id: string;
    content: string;
    task_id: string;
    author_id: string;
    created_at: string;
    updated_at: string;
    author: {
      first_name: string;
      last_name: string;
      email: string;
      id: string;
    };
  }