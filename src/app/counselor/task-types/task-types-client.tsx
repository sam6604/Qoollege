"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ServerPaginatedTable,
  PaginationInfo,
} from "@/components/ui/server-paginated-table";
import { TableRow, TableCell } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Plus, Edit } from "lucide-react";
import { TaskTypeSidebar } from "./task-type-sidebar";

interface TaskCategory {
  id: string;
  name: string;
  description: string;
  config: any;
}

interface TaskType {
  id: string;
  name: string;
  description: string;
  config: any;
  category_id?: string;
  category?: TaskCategory;
}

interface TaskTypesClientProps {
  taskTypesData: TaskType[];
  taskCategoriesData: TaskCategory[];
  pagination: PaginationInfo;
  backendToken: string;
  initialSelectedTaskType?: TaskType | null;
}

export function TaskTypesClient({
  taskTypesData,
  taskCategoriesData,
  pagination,
  backendToken,
  initialSelectedTaskType,
}: TaskTypesClientProps) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [selectedTaskType, setSelectedTaskType] = useState<TaskType | null>(
    null
  );
  const [isCreating, setIsCreating] = useState(false);
  const router = useRouter();

  // Handle initial selected task type from URL
  React.useEffect(() => {
    if (initialSelectedTaskType) {
      setSelectedTaskType(initialSelectedTaskType);
      setIsCreating(false);
      setIsSidebarOpen(true);
    }
  }, [initialSelectedTaskType]);

  const handleCreateNew = () => {
    setSelectedTaskType(null);
    setIsCreating(true);
    setIsSidebarOpen(true);
  };

  const handleEditTaskType = (taskType: TaskType) => {
    // Just navigate to the URL, let the server-side rendering handle the sidebar state
    router.push(`/counselor/task-types/${taskType.id}`);
  };

  const handleCloseSidebar = () => {
    setIsSidebarOpen(false);
    setSelectedTaskType(null);
    setIsCreating(false);
    // Reset URL to base path
    router.push("/counselor/task-types");
  };

  const headers = ["Name", "Description", "Category", "Actions"];

  // Helper function to get category name
  const getCategoryName = (taskType: TaskType) => {
    if (taskType.category) {
      return taskType.category.name;
    }
    if (taskType.category_id) {
      const category = taskCategoriesData.find(
        (cat) => cat.id === taskType.category_id
      );
      return category?.name || "Unknown Category";
    }
    return "No Category";
  };

  return (
    <>
      <div className="flex justify-between items-center mb-4">
        <div />
        <Button onClick={handleCreateNew} className="flex items-center gap-2">
          <Plus className="h-4 w-4" />
          Create New Task Type
        </Button>
      </div>

      <ServerPaginatedTable
        data={taskTypesData}
        pagination={pagination}
        title="Task Types"
        description="Manage all task types in the system"
        headers={headers}
        emptyMessage="No task types found."
      >
        {taskTypesData.map((taskType) => (
          <TableRow
            key={taskType.id}
            className="cursor-pointer hover:bg-muted/50"
            onClick={() => handleEditTaskType(taskType)}
          >
            <TableCell className="font-medium">{taskType.name}</TableCell>
            <TableCell>{taskType.description}</TableCell>
            <TableCell>
              <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                {getCategoryName(taskType)}
              </span>
            </TableCell>
            <TableCell>
              <Button
                variant="ghost"
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  handleEditTaskType(taskType);
                }}
              >
                <Edit className="h-4 w-4" />
              </Button>
            </TableCell>
          </TableRow>
        ))}
      </ServerPaginatedTable>

      <TaskTypeSidebar
        isOpen={isSidebarOpen}
        onClose={handleCloseSidebar}
        taskType={selectedTaskType}
        taskCategories={taskCategoriesData}
        isCreating={isCreating}
        backendToken={backendToken}
        onSuccess={() => {
          handleCloseSidebar();
          router.refresh(); // Refresh the page to get updated data
        }}
      />
    </>
  );
}
