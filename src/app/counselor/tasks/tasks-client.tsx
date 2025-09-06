"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { TaskCard } from "@/app/counselor/tasks/task-card";
import { TaskDetailDialog } from "@/app/counselor/tasks/task-detail-dialog";
import { TaskSidebar } from "@/components/counselor/task-sidebar";
// Import UI components for the combobox
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import type { Task } from "@/types/task";

interface Student {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  is_active: boolean;
  roles: string[];
}

interface TasksClientProps {
  tasksData: Task[];
  studentsData: Student[];
  backendToken: string;
  currentUserId: string;
  selectedStudentId: string | null;
}

export function TasksClient({
  tasksData,
  studentsData,
  backendToken,
  currentUserId,
  selectedStudentId,
}: TasksClientProps) {
  const router = useRouter();
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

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

  const handleStudentChange = (studentId: string) => {
    if (studentId === "all") {
      router.push("/counselor/tasks");
    } else {
      router.push(`/counselor/tasks?assigned_to=${studentId}`);
    }
  };

  // Function to handle task creation success
  const handleTaskCreated = () => {
    // Refresh the page to show the new task
    router.refresh();
  };

  // Get the selected student's name for display
  const selectedStudent = selectedStudentId
    ? studentsData.find((student) => student.id === selectedStudentId)
    : null;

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

  return (
    <>
      {/* Header - Fixed alignment and spacing */}
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start mb-6 gap-4">
        <div className="flex-1">
          <h1 className="text-2xl font-bold">Tasks</h1>
          <p className="text-muted-foreground mt-1">
            Manage and track all assigned tasks
          </p>
        </div>
        <div className="flex justify-end">
          <Button
            onClick={() => setIsSidebarOpen(true)}
            className="flex items-center gap-2 w-full sm:w-auto"
          >
            <Plus className="h-4 w-4" />
            Create New Task
          </Button>
        </div>
      </div>

      {/* Student Filter - Improved alignment */}
      <div className="mb-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <label
              htmlFor="student-filter"
              className="text-sm font-medium text-gray-700"
            >
              Filter by Student:
            </label>
            <Select
              value={selectedStudentId || "all"}
              onValueChange={handleStudentChange}
            >
              <SelectTrigger className="w-fit">
                <SelectValue placeholder="Select a student" />
              </SelectTrigger>
              <SelectContent className="text-left">
                <SelectItem value="all">All Students</SelectItem>
                {studentsData.map((student) => (
                  <SelectItem key={student.id} value={student.id}>
                    {student.first_name} {student.last_name} ({student.email})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {selectedStudent && (
            <div className="text-sm text-muted-foreground bg-gray-50 px-3 py-2 rounded-md border">
              <span>Showing tasks for: </span>
              <span className="font-medium text-gray-900">
                {selectedStudent.first_name} {selectedStudent.last_name}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Tasks Content - Improved responsive layout */}
      {tasksData.length === 0 ? (
        <div className="flex items-center justify-center min-h-[400px] py-12">
          <div className="text-center max-w-md mx-auto px-6">
            <h2 className="text-xl font-semibold mb-3 text-gray-900">
              No tasks found
            </h2>
            <p className="text-base text-muted-foreground mb-6 leading-relaxed">
              {selectedStudent
                ? `There are no tasks assigned to ${selectedStudent.first_name} ${selectedStudent.last_name} at the moment.`
                : "There are no tasks assigned at the moment."}
            </p>
            <Button
              onClick={() => setIsSidebarOpen(true)}
              className="flex items-center gap-2 mx-auto"
            >
              <Plus className="h-4 w-4" />
              Create First Task
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-6">
            {Object.entries(groupedTasks).map(([categoryName, tasks]) => (
              <div
                key={categoryName}
                className={`flex flex-col rounded-lg border-2 ${getCategoryColor(categoryName)} h-fit`}
              >
                {/* Category Header */}
                <div
                  className={`px-4 py-3 rounded-t-lg ${getCategoryHeaderColor(categoryName)}`}
                >
                  <h3 className="font-semibold text-sm uppercase tracking-wide">
                    {categoryName}
                  </h3>
                  <p className="text-xs opacity-75 mt-1">
                    {tasks.length} task{tasks.length !== 1 ? "s" : ""}
                  </p>
                </div>

                {/* Tasks List */}
                <div className="flex-1 p-4 space-y-3 max-h-[500px] overflow-y-auto">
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
        </div>
      )}

      {/* Task Detail Dialog */}
      <TaskDetailDialog
        task={selectedTask}
        isOpen={isDialogOpen}
        onClose={handleCloseDialog}
        backendToken={backendToken}
        currentUserId={currentUserId}
      />

      {/* Task Creation Sidebar */}
      <TaskSidebar
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        backendToken={backendToken}
        onSuccess={handleTaskCreated}
        currentUser={currentUserId}
        universityId={null} // If you have a universityId, pass it here
      />
    </>
  );
}
