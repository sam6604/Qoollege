"use client";

import { useState, useMemo, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import { TaskCard } from "./task-card";
import { TaskDetailDialog } from "./task-detail-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { Save, Loader2, Check, ChevronsUpDown, Plus } from "lucide-react";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { fetchWithAuth } from "@/lib/api";
import toast from "react-hot-toast";
import type { Task, tUser } from "@/types/task";

interface TaskType {
  id: string;
  name: string;
  description: string;
  config: any;
  category?: {
    id: string;
    name: string;
    description: string;
    config: any;
  };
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
  const router = useRouter();
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  // Task creation state
  const [isCreateTaskOpen, setIsCreateTaskOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [taskTypeId, setTaskTypeId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [taskTypes, setTaskTypes] = useState<TaskType[]>([]);
  const [isLoadingTaskTypes, setIsLoadingTaskTypes] = useState(false);
  const [openTaskTypeCombobox, setOpenTaskTypeCombobox] = useState(false);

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

  const fetchTaskTypes = useCallback(async () => {
    setIsLoadingTaskTypes(true);

    try {
      const response = await fetchWithAuth(
        `${process.env.NEXT_PUBLIC_API_URL}/api/v1/task-types/?skip=0&limit=100`,
        { method: "GET" },
        backendToken
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(
          errorData.detail || errorData.message || "Failed to fetch task types"
        );
      }

      const data = await response.json();

      // Check if the response is an array or has a data property
      let taskTypesArray: TaskType[] = [];

      if (Array.isArray(data)) {
        taskTypesArray = data;
      } else if (data && Array.isArray(data.data)) {
        taskTypesArray = data.data;
      } else if (data && Array.isArray(data.items)) {
        taskTypesArray = data.items;
      } else if (data && Array.isArray(data.results)) {
        taskTypesArray = data.results;
      } else {
        console.error("Unexpected API response structure:", data);
        throw new Error("Invalid response format from task types API");
      }

      setTaskTypes(taskTypesArray);
    } catch (error) {
      console.error("Error fetching task types:", error);
      toast.error("Failed to load task types");
      setTaskTypes([]);
    } finally {
      setIsLoadingTaskTypes(false);
    }
  }, [backendToken]);

  // Fetch task types when create task dialog opens
  useEffect(() => {
    if (isCreateTaskOpen) {
      fetchTaskTypes();
    }
  }, [isCreateTaskOpen, fetchTaskTypes]);

  const handleTaskClick = (task: Task) => {
    setSelectedTask(task);
    setIsDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setSelectedTask(null);
  };

  const handleCreateTaskOpen = () => {
    setIsCreateTaskOpen(true);
    // Reset form
    setTitle("");
    setDescription("");
    setTaskTypeId(null);
  };

  const handleCreateTaskClose = () => {
    setIsCreateTaskOpen(false);
    // Reset form
    setTitle("");
    setDescription("");
    setTaskTypeId(null);
  };

  const handleCreateTask = async () => {
    if (!title.trim()) {
      toast.error("Title is required");
      return;
    }

    if (!taskTypeId) {
      toast.error("Task type is required");
      return;
    }

    setIsLoading(true);

    try {
      const requestData = {
        title: title.trim(),
        description: description.trim(),
        type_id: taskTypeId,
        status: "Pending",
        assigned_to: currentUserId, // Student assigns task to themselves
      };

      const response = await fetchWithAuth(
        `${process.env.NEXT_PUBLIC_API_URL}/api/v1/tasks/`,
        { method: "POST", body: JSON.stringify(requestData) },
        backendToken
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(
          errorData.detail || errorData.message || "Failed to create task"
        );
      }

      toast.success("Task created successfully");
      handleCreateTaskClose();

      // Refresh the page to show the new task
      router.refresh();
    } catch (error) {
      console.error("Error creating task:", error);
      toast.error(
        error instanceof Error ? error.message : "Failed to create task"
      );
    } finally {
      setIsLoading(false);
    }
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

  const selectedTaskType = Array.isArray(taskTypes)
    ? taskTypes.find((type) => type.id === taskTypeId)
    : null;

  return (
    <>
      {/* Header with Create Task Button */}
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start mb-6 gap-4">
        <div className="flex-1">
          <h1 className="text-2xl font-bold">My Tasks</h1>
          <p className="text-muted-foreground mt-1">
            Manage your assigned tasks and create new ones
          </p>
        </div>
        <div className="flex justify-end">
          <Button
            onClick={handleCreateTaskOpen}
            className="flex items-center gap-2 w-full sm:w-auto"
          >
            <Plus className="h-4 w-4" />
            Create Task
          </Button>
        </div>
      </div>

      {/* Tasks Content */}
      {tasksData.length === 0 ? (
        <div className="flex items-center justify-center min-h-[400px] py-12">
          <div className="text-center max-w-md mx-auto px-6">
            <h2 className="text-xl font-semibold mb-3 text-gray-900">
              No tasks assigned
            </h2>
            <p className="text-base text-muted-foreground mb-6 leading-relaxed">
              You currently have no tasks assigned to you. Create your first
              task to get started!
            </p>
            <Button
              onClick={handleCreateTaskOpen}
              className="flex items-center gap-2 mx-auto"
            >
              <Plus className="h-4 w-4" />
              Create Your First Task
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
        task={selectedTask || null}
        isOpen={isDialogOpen}
        onClose={handleCloseDialog}
        backendToken={backendToken}
        currentUserId={currentUserId}
      />

      {/* Create Task Sidebar */}
      <Sheet open={isCreateTaskOpen} onOpenChange={setIsCreateTaskOpen}>
        <SheetContent className="w-full sm:w-[540px] sm:max-w-[540px] flex flex-col">
          <SheetHeader>
            <SheetTitle>Create New Task</SheetTitle>
            <SheetDescription>
              Create a new task for yourself to track your goals and progress.
            </SheetDescription>
          </SheetHeader>

          <div className="grow overflow-y-auto pr-4 space-y-4 py-4">
            <div className="space-y-2 px-2">
              <Label htmlFor="title" className="flex items-center gap-1">
                Title <span className="text-red-500">*</span>
              </Label>
              <Input
                id="title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Enter task title"
              />
            </div>

            <div className="space-y-2 px-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Enter task description (optional)"
                rows={3}
              />
            </div>

            <div className="space-y-2 px-2">
              <Label htmlFor="taskType" className="flex items-center gap-1">
                Task Type <span className="text-red-500">*</span>
              </Label>
              <Popover
                open={openTaskTypeCombobox}
                onOpenChange={setOpenTaskTypeCombobox}
              >
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    role="combobox"
                    className="w-full justify-between"
                    disabled={isLoadingTaskTypes}
                  >
                    {isLoadingTaskTypes ? (
                      <div className="flex items-center">
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Loading task types...
                      </div>
                    ) : selectedTaskType ? (
                      selectedTaskType.name
                    ) : (
                      "Select task type..."
                    )}
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                  <Command>
                    <CommandInput placeholder="Search task types..." />
                    <CommandList>
                      <CommandEmpty>No task type found.</CommandEmpty>
                      <CommandGroup>
                        {Array.isArray(taskTypes) &&
                          taskTypes.map((taskType) => (
                            <CommandItem
                              key={taskType.id}
                              value={taskType.name}
                              onSelect={() => {
                                setTaskTypeId(taskType.id);
                                setOpenTaskTypeCombobox(false);
                              }}
                            >
                              <Check
                                className={cn(
                                  "mr-2 h-4 w-4",
                                  taskTypeId === taskType.id
                                    ? "opacity-100"
                                    : "opacity-0"
                                )}
                              />
                              {taskType.name}
                              {taskType.category && (
                                <span className="ml-2 text-xs text-muted-foreground">
                                  ({taskType.category.name})
                                </span>
                              )}
                            </CommandItem>
                          ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
            </div>

            <div className="space-y-2 px-2">
              <Label htmlFor="status">Status</Label>
              <Input
                id="status"
                value="Pending"
                disabled
                className="bg-muted"
              />
              <p className="text-xs text-muted-foreground">
                New tasks are automatically set to Pending status
              </p>
            </div>

            <div className="space-y-2 px-2">
              <Label htmlFor="assignedTo">Assigned To</Label>
              <Input
                id="assignedTo"
                value="Yourself"
                disabled
                className="bg-muted"
              />
              <p className="text-xs text-muted-foreground">
                You are creating this task for yourself
              </p>
            </div>
          </div>

          <div className="flex justify-end pt-4 border-t">
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={handleCreateTaskClose}
                disabled={isLoading}
              >
                Cancel
              </Button>
              <Button
                onClick={handleCreateTask}
                disabled={isLoading}
                className="flex items-center gap-2"
              >
                {isLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                {isLoading ? "Creating..." : "Create Task"}
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
