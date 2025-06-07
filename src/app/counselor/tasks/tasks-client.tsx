"use client";

import React, { useState, useMemo } from "react";
import { TaskCard } from "@/app/counselor/tasks/task-card";
import { TaskDetailDialog } from "@/app/counselor/tasks/task-detail-dialog";

interface User {
  id: string;
  email: string;
  full_name: string | null;
  is_active: boolean;
}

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
  category: TaskCategory;
}

interface Task {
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
  creator: User;
  assignee: User;
  task_type: TaskType;
  university: any;
}

interface TasksClientProps {
  tasksData: Task[];
  backendToken: string;
  currentUserId: string;
}

export function TasksClient({
  tasksData,
  backendToken,
  currentUserId,
}: TasksClientProps) {
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  // Group tasks by category
  const groupedTasks = useMemo(() => {
    const groups: Record<string, Task[]> = {};

    tasksData.forEach((task) => {
      const categoryName = task.task_type?.category?.name || "Uncategorized";
      if (!groups[categoryName]) {
        groups[categoryName] = [];
      }
      groups[categoryName].push(task);
    });

    return groups;
  }, [tasksData]);

  const handleTaskClick = (task: Task) => {
    setSelectedTask(task);
    setIsDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setSelectedTask(null);
  };

  // Get category color for visual distinction
  const getCategoryColor = (categoryName: string) => {
    const colors = [
      "bg-blue-50 border-blue-200",
      "bg-green-50 border-green-200",
      "bg-purple-50 border-purple-200",
      "bg-orange-50 border-orange-200",
      "bg-pink-50 border-pink-200",
      "bg-indigo-50 border-indigo-200",
    ];

    // Simple hash function to consistently assign colors
    let hash = 0;
    for (let i = 0; i < categoryName.length; i++) {
      hash = categoryName.charCodeAt(i) + ((hash << 5) - hash);
    }
    return colors[Math.abs(hash) % colors.length];
  };

  const getCategoryHeaderColor = (categoryName: string) => {
    const colors = [
      "bg-blue-100 text-blue-800",
      "bg-green-100 text-green-800",
      "bg-purple-100 text-purple-800",
      "bg-orange-100 text-orange-800",
      "bg-pink-100 text-pink-800",
      "bg-indigo-100 text-indigo-800",
    ];

    let hash = 0;
    for (let i = 0; i < categoryName.length; i++) {
      hash = categoryName.charCodeAt(i) + ((hash << 5) - hash);
    }
    return colors[Math.abs(hash) % colors.length];
  };

  if (tasksData.length === 0) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <h2 className="text-xl font-semibold mb-2">No tasks found</h2>
          <p className="text-muted-foreground">
            There are no tasks assigned at the moment.
          </p>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="flex gap-6 overflow-x-auto pb-4">
        {Object.entries(groupedTasks).map(([categoryName, tasks]) => (
          <div
            key={categoryName}
            className={`flex-shrink-0 w-80 rounded-lg border-2 ${getCategoryColor(
              categoryName
            )}`}
          >
            {/* Category Header */}
            <div
              className={`px-4 py-3 rounded-t-lg ${getCategoryHeaderColor(
                categoryName
              )}`}
            >
              <h3 className="font-semibold text-sm uppercase tracking-wide">
                {categoryName}
              </h3>
              <p className="text-xs opacity-75">
                {tasks.length} task{tasks.length !== 1 ? "s" : ""}
              </p>
            </div>

            {/* Tasks List */}
            <div className="p-4 space-y-3 max-h-[calc(100vh-200px)] overflow-y-auto">
              {tasks.map((task) => (
                <TaskCard
                  key={task.id}
                  task={task}
                  onClick={() => handleTaskClick(task)}
                />
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Task Detail Dialog */}
      <TaskDetailDialog
        task={selectedTask}
        isOpen={isDialogOpen}
        onClose={handleCloseDialog}
        backendToken={backendToken}
        currentUserId={currentUserId}
      />
    </>
  );
}
