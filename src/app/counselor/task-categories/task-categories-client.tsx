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
import { TaskCategorySidebar } from "./task-category-sidebar";

interface TaskCategory {
  id: string;
  name: string;
  description: string;
  config: any;
}

interface TaskCategoriesClientProps {
  categoriesData: TaskCategory[];
  pagination: PaginationInfo;
  backendToken: string;
  initialSelectedCategory?: TaskCategory | null;
}

export function TaskCategoriesClient({
  categoriesData,
  pagination,
  backendToken,
  initialSelectedCategory,
}: TaskCategoriesClientProps) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<TaskCategory | null>(
    null
  );
  const [isCreating, setIsCreating] = useState(false);
  const router = useRouter();

  // Handle initial selected category from URL
  React.useEffect(() => {
    if (initialSelectedCategory) {
      setSelectedCategory(initialSelectedCategory);
      setIsCreating(false);
      setIsSidebarOpen(true);
    }
  }, [initialSelectedCategory]);

  const handleCreateNew = () => {
    setSelectedCategory(null);
    setIsCreating(true);
    setIsSidebarOpen(true);
  };

  const handleEditCategory = (category: TaskCategory) => {
    // Just navigate to the URL, let the server-side rendering handle the sidebar state
    router.push(`/counselor/task-categories/${category.id}`);
  };

  const handleCloseSidebar = () => {
    setIsSidebarOpen(false);
    setSelectedCategory(null);
    setIsCreating(false);
    // Reset URL to base path
    router.push("/counselor/task-categories");
  };

  const headers = ["Name", "Description", "Actions"];

  return (
    <>
      <div className="flex justify-between items-center mb-4">
        <div />
        <Button onClick={handleCreateNew} className="flex items-center gap-2">
          <Plus className="h-4 w-4" />
          Create New Category
        </Button>
      </div>

      <ServerPaginatedTable
        data={categoriesData}
        pagination={pagination}
        title="Task Categories"
        description="Manage all task categories in the system"
        headers={headers}
        emptyMessage="No task categories found."
      >
        {categoriesData.map((category) => (
          <TableRow
            key={category.id}
            className="cursor-pointer hover:bg-muted/50"
            onClick={() => handleEditCategory(category)}
          >
            <TableCell className="font-medium">{category.name}</TableCell>
            <TableCell>{category.description}</TableCell>
            {/* <TableCell>
              <pre className="text-xs bg-muted p-1 rounded max-w-xs overflow-hidden">
                {JSON.stringify(category.config, null, 2)}
              </pre>
            </TableCell> */}
            <TableCell>
              <Button
                variant="ghost"
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  handleEditCategory(category);
                }}
              >
                <Edit className="h-4 w-4" />
              </Button>
            </TableCell>
          </TableRow>
        ))}
      </ServerPaginatedTable>

      <TaskCategorySidebar
        isOpen={isSidebarOpen}
        onClose={handleCloseSidebar}
        category={selectedCategory}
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
