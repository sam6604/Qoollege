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
import {
  Save,
  Loader2,
  Check,
  ChevronsUpDown,
  Plus,
  Sparkles,
} from "lucide-react";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import toast from "react-hot-toast";
import OllieLoader from "@/components/ui/OllieLoader";
import { createTask } from "./actions/create-task";
import { getTaskTypes } from "./actions/get-task-types";
import { createDefaultTasks } from "./actions/create-default-tasks";
import type { SimpleTask } from "./actions/get-tasks";
import type { TaskTypeWithCategory } from "./actions/get-task-types";
import type { CreateTaskResult, CreateDefaultTasksResult } from "./types";

interface TasksClientProps {
  tasksData: SimpleTask[];
  currentUserId: string;
  isLinked?: boolean;
  isPreviewMode?: boolean;
  onUpgradeClick?: () => void;
}

export function TasksClient({
  tasksData,
  currentUserId,
  isLinked = false,
  isPreviewMode = false,
  onUpgradeClick,
}: TasksClientProps) {
  const router = useRouter();
  const [selectedTask, setSelectedTask] = useState<SimpleTask | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [tasks, setTasks] = useState<SimpleTask[]>(tasksData);

  // Task creation state
  const [isCreateTaskOpen, setIsCreateTaskOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [taskTypeId, setTaskTypeId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [taskTypes, setTaskTypes] = useState<TaskTypeWithCategory[]>([]);
  const [isLoadingTaskTypes, setIsLoadingTaskTypes] = useState(false);
  const [openTaskTypeCombobox, setOpenTaskTypeCombobox] = useState(false);

  // Default tasks state
  const [isCreatingDefaultTasks, setIsCreatingDefaultTasks] = useState(false);

  // Sync tasks with prop changes
  useEffect(() => {
    setTasks(tasksData);
  }, [tasksData]);

  // Group tasks by category
  const groupedTasks = useMemo(() => {
    const groups: Record<string, SimpleTask[]> = {};

    tasks.forEach((task) => {
      const categoryName = task.task_type?.category?.name || "Uncategorized";
      if (!groups[categoryName]) {
        groups[categoryName] = [];
      }
      groups[categoryName].push(task);
    });

    return groups;
  }, [tasks]);

  const fetchTaskTypes = useCallback(async () => {
    setIsLoadingTaskTypes(true);

    try {
      const taskTypesData = await getTaskTypes();
      setTaskTypes(taskTypesData);
    } catch (error) {
      console.error("Error fetching task types:", error);
      toast.error("Failed to load task types");
      setTaskTypes([]);
    } finally {
      setIsLoadingTaskTypes(false);
    }
  }, []);

  // Fetch task types when create task dialog opens
  useEffect(() => {
    if (isCreateTaskOpen) {
      fetchTaskTypes();
    }
  }, [isCreateTaskOpen, fetchTaskTypes]);

  const handleTaskClick = (task: SimpleTask) => {
    if (isPreviewMode) {
      // In preview mode, clicking a task should trigger upgrade popup
      if (onUpgradeClick) {
        onUpgradeClick();
      }
      return;
    }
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
      const result: CreateTaskResult = await createTask({
        title: title.trim(),
        description: description.trim(),
        type_id: taskTypeId,
        status: "pending",
        assigned_to: currentUserId, // Student assigns task to themselves
      });

      if (result.success) {
        toast.success("Task created successfully");
        handleCreateTaskClose();
        router.refresh();
      } else {
        toast.error(result.error || "Failed to create task");
      }
    } catch (error) {
      console.error("Error creating task:", error);
      toast.error("Failed to create task");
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

  const handleTaskUpdate = useCallback((taskId: string, newStatus: string) => {
    setTasks((prevTasks) =>
      prevTasks.map((task) =>
        task.id === taskId
          ? { ...task, status: newStatus, updated_at: new Date().toISOString() }
          : task
      )
    );
  }, []);

  const handleCreateDefaultTasks = async () => {
    setIsCreatingDefaultTasks(true);

    // Track start time for minimum loading duration
    const startTime = Date.now();
    const minimumLoadingTime = 5000; // 5 seconds

    try {
      const result: CreateDefaultTasksResult = await createDefaultTasks();

      if (result.success) {
        // Calculate remaining time to meet minimum loading duration
        const elapsedTime = Date.now() - startTime;
        const remainingTime = minimumLoadingTime - elapsedTime;

        if (remainingTime > 0) {
          // Wait for the remaining time to complete minimum loading duration
          await new Promise((resolve) => setTimeout(resolve, remainingTime));
        }

        toast.success(
          `Created ${result.created_tasks_count} default tasks successfully!`
        );
        router.refresh();
      } else {
        // Even on error, ensure minimum loading time
        const elapsedTime = Date.now() - startTime;
        const remainingTime = minimumLoadingTime - elapsedTime;

        if (remainingTime > 0) {
          await new Promise((resolve) => setTimeout(resolve, remainingTime));
        }

        toast.error(result.error || "Failed to create default tasks");
      }
    } catch (error) {
      console.error("Error creating default tasks:", error);

      // Even on error, ensure minimum loading time
      const elapsedTime = Date.now() - startTime;
      const remainingTime = minimumLoadingTime - elapsedTime;

      if (remainingTime > 0) {
        await new Promise((resolve) => setTimeout(resolve, remainingTime));
      }

      toast.error("Failed to create default tasks");
    } finally {
      setIsCreatingDefaultTasks(false);
    }
  };

  const getGradeName = (grade: number) => {
    switch (grade) {
      case 9:
        return "9th Grade (Freshman)";
      case 10:
        return "10th Grade (Sophomore)";
      case 11:
        return "11th Grade (Junior)";
      case 12:
        return "12th Grade (Senior)";
      default:
        return `Grade ${grade}`;
    }
  };

  const getTaskDescription = (grade: number) => {
    switch (grade) {
      case 9:
        return "foundational tasks like career exploration, study habits, athletic skill development, and college research.";
      case 10:
        return "test preparation, AP/IB course planning, resume building, and athletic recruitment activities.";
      case 11:
        return "official SAT/ACT testing, college visits, recommendation letters, and serious athletic recruitment.";
      case 12:
        return "college applications, financial aid forms, final decisions, and graduation preparation.";
      default:
        return "grade-appropriate college preparation tasks.";
    }
  };

  const selectedTaskType = Array.isArray(taskTypes)
    ? taskTypes.find((type) => type.id === taskTypeId)
    : null;

  return (
    <>
      {/* Header with Create Task Button */}
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start mb-6 gap-4">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <h1 className="text-2xl font-bold">My Tasks</h1>
            {isPreviewMode && (
              <span className="px-2 py-1 text-xs font-medium bg-primary/10 text-primary rounded-full border border-primary/20">
                Preview Mode
              </span>
            )}
          </div>
          <p className="text-muted-foreground mt-1">
            {isPreviewMode
              ? "See what you can accomplish with our task management system"
              : isLinked
              ? "View assigned tasks"
              : "Manage your assigned tasks and create new ones"}
          </p>
        </div>
        {!isLinked && !isPreviewMode && (
          <div className="flex justify-end">
            <Button
              onClick={handleCreateTaskOpen}
              className="flex items-center gap-2 w-full sm:w-auto"
            >
              <Plus className="h-4 w-4" />
              Create Task
            </Button>
          </div>
        )}
      </div>

      {/* Tasks Content */}
      {tasksData.length === 0 ? (
        <div className="min-h-[500px] py-12">
          <div className="max-w-4xl mx-auto px-6">
            {isCreatingDefaultTasks ? (
              <div className="relative flex flex-col items-center justify-center py-20 min-h-[60vh]">
                {/* Animated background elements */}
                <div className="absolute inset-0 overflow-hidden pointer-events-none">
                  <div className="absolute -top-40 -left-40 w-80 h-80 bg-gradient-to-br from-blue-400/20 to-purple-600/20 rounded-full blur-3xl animate-pulse"></div>
                  <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-gradient-to-br from-indigo-400/20 to-pink-600/20 rounded-full blur-3xl animate-pulse delay-1000"></div>
                  <div className="absolute top-20 right-20 w-32 h-32 bg-gradient-to-br from-yellow-400/30 to-orange-600/30 rounded-full blur-2xl animate-bounce delay-500"></div>

                  {/* Edge fade effects */}
                  <div className="absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-white via-white/80 to-transparent"></div>
                  <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-white via-white/80 to-transparent"></div>
                  <div className="absolute inset-y-0 left-0 w-20 bg-gradient-to-r from-white via-white/80 to-transparent"></div>
                  <div className="absolute inset-y-0 right-0 w-20 bg-gradient-to-l from-white via-white/80 to-transparent"></div>
                </div>

                {/* Main content */}
                <div className="relative z-10 flex flex-col items-center">
                  {/* Loader with glowing effect */}
                  <div className="relative">
                    <div className="absolute inset-0 animate-ping bg-blue-400/30 rounded-full blur-xl scale-150"></div>
                    <OllieLoader
                      className="relative z-10 drop-shadow-2xl"
                      showBorder={false}
                    />
                  </div>

                  {/* Animated text */}
                  <div className="mt-12 text-center space-y-4">
                    <h2 className="text-2xl md:text-3xl font-black bg-gradient-to-r from-blue-600 via-purple-600 to-indigo-600 bg-clip-text text-transparent animate-pulse">
                      ✨ Creating Magic ✨
                    </h2>
                    <p className="text-lg font-semibold text-gray-700 animate-bounce delay-300">
                      Crafting your personalized college journey...
                    </p>
                    <p className="text-sm text-gray-500 animate-pulse delay-700">
                      🚀 Initializing essential tasks • Building your success
                      roadmap
                    </p>
                  </div>

                  {/* Progress dots */}
                  <div className="flex space-x-2 mt-8">
                    <div className="w-3 h-3 bg-blue-500 rounded-full animate-bounce"></div>
                    <div className="w-3 h-3 bg-purple-500 rounded-full animate-bounce delay-150"></div>
                    <div className="w-3 h-3 bg-indigo-500 rounded-full animate-bounce delay-300"></div>
                  </div>
                </div>
              </div>
            ) : isLinked ? (
              // Read-only empty state for linked users
              <div className="text-center py-12">
                <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-6">
                  <Sparkles className="h-10 w-10 text-gray-400" />
                </div>
                <h2 className="text-2xl font-bold mb-3 text-gray-900">
                  No Tasks Yet
                </h2>
                <p className="text-lg text-muted-foreground leading-relaxed max-w-md mx-auto">
                  This student hasn't created any tasks yet. Tasks will appear
                  here once they're added.
                </p>
              </div>
            ) : (
              <>
                <div className="text-center mb-8">
                  <h2 className="text-2xl font-bold mb-3 text-gray-900">
                    Get Started with Your College Journey
                  </h2>
                  <p className="text-lg text-muted-foreground leading-relaxed">
                    Choose how you'd like to begin organizing your college
                    preparation tasks
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Default Tasks Section */}
                  <div className="bg-gradient-to-br from-blue-50 to-indigo-100 rounded-xl border-2 border-blue-200 p-8 text-center relative overflow-hidden">
                    <div className="relative z-10">
                      <div className="w-16 h-16 bg-blue-500 rounded-full flex items-center justify-center mx-auto mb-4">
                        <Sparkles className="h-8 w-8 text-white" />
                      </div>
                      <h3 className="text-xl font-bold mb-3 text-blue-900">
                        Start with Default Tasks
                      </h3>
                      <p className="text-blue-700 mb-6 leading-relaxed">
                        Get a comprehensive college prep checklist with
                        essential tasks covering academics, testing,
                        applications, and more.
                      </p>
                      {!isPreviewMode ? (
                        <Button
                          onClick={() => {
                            handleCreateDefaultTasks();
                          }}
                          className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-6 py-3 rounded-lg flex items-center gap-2 mx-auto"
                          size="lg"
                        >
                          <>
                            <Sparkles className="h-5 w-5" />
                            Create Default Tasks
                          </>
                        </Button>
                      ) : (
                        <Button
                          onClick={onUpgradeClick}
                          className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold px-6 py-3 rounded-lg flex items-center gap-2 mx-auto"
                          size="lg"
                        >
                          <>
                            <Sparkles className="h-5 w-5" />
                            Upgrade to Create Tasks
                          </>
                        </Button>
                      )}
                    </div>
                    <div className="absolute top-4 right-4 opacity-20">
                      <div className="text-6xl">🎓</div>
                    </div>
                  </div>

                  {/* Custom Tasks Section */}
                  <div className="bg-gradient-to-br from-gray-50 to-slate-100 rounded-xl border-2 border-gray-200 p-8 text-center relative overflow-hidden">
                    <div className="relative z-10">
                      <div className="w-16 h-16 bg-gray-600 rounded-full flex items-center justify-center mx-auto mb-4">
                        <Plus className="h-8 w-8 text-white" />
                      </div>
                      <h3 className="text-xl font-bold mb-3 text-gray-900">
                        Create Custom Task
                      </h3>
                      <p className="text-gray-700 mb-6 leading-relaxed">
                        Start from scratch with your own personalized tasks.
                        Perfect for unique goals and specific requirements.
                      </p>
                      <div className="flex items-end h-[52px]">
                        {!isPreviewMode ? (
                          <Button
                            onClick={handleCreateTaskOpen}
                            variant="outline"
                            className="border-gray-300 text-gray-700 hover:bg-gray-100 font-semibold px-6 py-3 rounded-lg flex items-center gap-2 mx-auto"
                            size="lg"
                          >
                            <Plus className="h-5 w-5" />
                            Create Your First Task
                          </Button>
                        ) : (
                          <Button
                            onClick={onUpgradeClick}
                            className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold px-6 py-3 rounded-lg flex items-center gap-2 mx-auto"
                            size="lg"
                          >
                            <Plus className="h-5 w-5" />
                            Upgrade to Create Tasks
                          </Button>
                        )}
                      </div>
                    </div>
                    <div className="absolute top-4 right-4 opacity-20">
                      <div className="text-6xl">✏️</div>
                    </div>
                  </div>
                </div>

                <div className="text-center mt-8">
                  <p className="text-sm text-muted-foreground">
                    Don't worry, you can always create custom tasks later and
                    mix both approaches!
                  </p>
                </div>
              </>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-0 h-[calc(100vh-14.5rem)] overflow-hidden">
          <div className="overflow-x-auto h-full">
            <div
              className="flex gap-6 min-w-max pb-4 h-full"
              style={{ minWidth: "fit-content" }}
            >
              {Object.entries(groupedTasks).map(([categoryName, tasks]) => (
                <div
                  key={categoryName}
                  className={`flex flex-col rounded-lg border-2 ${getCategoryColor(categoryName)} w-80 flex-shrink-0 h-full`}
                >
                  <div
                    className={`px-4 py-3 rounded-t-lg ${getCategoryHeaderColor(categoryName)} flex-shrink-0`}
                  >
                    <h3 className="font-semibold text-sm uppercase tracking-wide">
                      {categoryName}
                    </h3>
                    <p className="text-xs opacity-75 mt-1">
                      {tasks.length} task{tasks.length !== 1 ? "s" : ""}
                    </p>
                  </div>
                  <div className="flex-1 p-4 space-y-3 overflow-y-auto min-h-0">
                    {tasks.map((task) => (
                      <div key={task.id} className="relative">
                        <TaskCard
                          task={task}
                          onClick={() => handleTaskClick(task)}
                        />
                        {isPreviewMode && (
                          <div className="absolute inset-0 bg-white/50 backdrop-blur-[1px] rounded-lg flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity duration-200 cursor-pointer">
                            <div className="bg-primary text-primary-foreground px-3 py-1 rounded-full text-xs font-medium shadow-lg">
                              🔒 Upgrade to interact
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Task Detail Dialog */}
      <TaskDetailDialog
        task={selectedTask || null}
        isOpen={isDialogOpen}
        onClose={handleCloseDialog}
        currentUserId={currentUserId}
        onTaskUpdate={handleTaskUpdate}
        isLinked={isLinked}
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
                value="pending"
                disabled
                className="bg-muted"
              />
              <p className="text-xs text-muted-foreground">
                New tasks are automatically set to pending status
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
