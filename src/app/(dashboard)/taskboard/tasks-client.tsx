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
import { Save, Loader2, Check, ChevronsUpDown, Plus, Sparkles, GraduationCap } from "lucide-react";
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
import { fetchWithAuth } from "@/lib/api";
import toast from "react-hot-toast";
import OllieLoader from "@/components/ui/OllieLoader";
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

  // Default tasks state
  const [isCreatingDefaultTasks, setIsCreatingDefaultTasks] = useState(false);
  const [showGradeDialog, setShowGradeDialog] = useState(false);
  const [selectedGrade, setSelectedGrade] = useState<string>("");
  const [userGrade, setUserGrade] = useState<number | null>(null);
  const [isCheckingGrade, setIsCheckingGrade] = useState(false);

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

  const checkUserGrade = useCallback(async () => {
    setIsCheckingGrade(true);
    try {
      const response = await fetchWithAuth(
        `${process.env.NEXT_PUBLIC_API_URL}/api/v1/user-grade`,
        { method: "GET" },
        backendToken
      );

      if (!response.ok) {
        throw new Error("Failed to fetch user grade");
      }

      const data = await response.json();
      setUserGrade(data.grade);
      return data.has_grade;
    } catch (error) {
      console.error("Error checking user grade:", error);
      return false;
    } finally {
      setIsCheckingGrade(false);
    }
  }, [backendToken]);

  // Fetch task types when create task dialog opens
  useEffect(() => {
    if (isCreateTaskOpen) {
      fetchTaskTypes();
    }
  }, [isCreateTaskOpen, fetchTaskTypes]);

  // Fetch user grade when component loads (only if no tasks)
  useEffect(() => {
    if (tasksData.length === 0) {
      checkUserGrade();
    }
  }, [tasksData.length, checkUserGrade]); // Include dependencies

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
        status: "pending",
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

  const handleCreateDefaultTasks = async (grade?: number) => {
    // Always fetch user's current grade first
    if (!grade) {
      await checkUserGrade();
      setShowGradeDialog(true);
      return;
    }

    setIsCreatingDefaultTasks(true);

    // Track start time for minimum loading duration
    const startTime = Date.now();
    const minimumLoadingTime = 5000; // 5 seconds

    try {
      const requestBody = grade ? { grade: grade } : {};

      const response = await fetchWithAuth(
        `${process.env.NEXT_PUBLIC_API_URL}/api/v1/populate-default-tasks`,
        {
          method: "POST",
          body: JSON.stringify(requestBody)
        },
        backendToken
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(
          errorData.detail || errorData.message || "Failed to create default tasks"
        );
      }

      const result = await response.json();

      // Calculate remaining time to meet minimum loading duration
      const elapsedTime = Date.now() - startTime;
      const remainingTime = minimumLoadingTime - elapsedTime;

      if (remainingTime > 0) {
        // Wait for the remaining time to complete minimum loading duration
        await new Promise(resolve => setTimeout(resolve, remainingTime));
      }

      toast.success(`Created ${result.created_tasks_count} default tasks for grade ${result.grade} successfully!`);

      // Close grade dialog if open
      setShowGradeDialog(false);
      setSelectedGrade("");

      // Refresh the page to show the new tasks
      router.refresh();
    } catch (error) {
      console.error("Error creating default tasks:", error);

      // Even on error, ensure minimum loading time
      const elapsedTime = Date.now() - startTime;
      const remainingTime = minimumLoadingTime - elapsedTime;

      if (remainingTime > 0) {
        await new Promise(resolve => setTimeout(resolve, remainingTime));
      }

      toast.error(
        error instanceof Error ? error.message : "Failed to create default tasks"
      );
    } finally {
      setIsCreatingDefaultTasks(false);
    }
  };

  const handleGradeSubmit = () => {
    const grade = userGrade || parseInt(selectedGrade);
    if (!grade) {
      toast.error("Please select a grade");
      return;
    }
    handleCreateDefaultTasksWithGrade(grade);
  };

  const handleCreateDefaultTasksWithGrade = async (grade: number) => {
    setIsCreatingDefaultTasks(true);

    // Track start time for minimum loading duration
    const startTime = Date.now();
    const minimumLoadingTime = 5000; // 5 seconds

    try {
      const requestBody = { grade };

      const response = await fetchWithAuth(
        `${process.env.NEXT_PUBLIC_API_URL}/api/v1/populate-default-tasks`,
        {
          method: "POST",
          body: JSON.stringify(requestBody)
        },
        backendToken
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(
          errorData.detail || errorData.message || "Failed to create default tasks"
        );
      }

      const result = await response.json();

      // Calculate remaining time to meet minimum loading duration
      const elapsedTime = Date.now() - startTime;
      const remainingTime = minimumLoadingTime - elapsedTime;

      if (remainingTime > 0) {
        // Wait for the remaining time to complete minimum loading duration
        await new Promise(resolve => setTimeout(resolve, remainingTime));
      }

      toast.success(`Created ${result.created_tasks_count} default tasks for ${getGradeName(grade)} successfully!`);

      // Close grade selection if open
      setShowGradeDialog(false);
      setSelectedGrade("");

      // Refresh the page to show the new tasks
      router.refresh();
    } catch (error) {
      console.error("Error creating default tasks:", error);

      // Even on error, ensure minimum loading time
      const elapsedTime = Date.now() - startTime;
      const remainingTime = minimumLoadingTime - elapsedTime;

      if (remainingTime > 0) {
        await new Promise(resolve => setTimeout(resolve, remainingTime));
      }

      toast.error(
        error instanceof Error ? error.message : "Failed to create default tasks"
      );
    } finally {
      setIsCreatingDefaultTasks(false);
    }
  };

  const getGradeName = (grade: number) => {
    switch (grade) {
      case 9: return "9th Grade (Freshman)";
      case 10: return "10th Grade (Sophomore)";
      case 11: return "11th Grade (Junior)";
      case 12: return "12th Grade (Senior)";
      default: return `Grade ${grade}`;
    }
  };

  const getTaskDescription = (grade: number) => {
    switch (grade) {
      case 9: return "foundational tasks like career exploration, study habits, athletic skill development, and college research.";
      case 10: return "test preparation, AP/IB course planning, resume building, and athletic recruitment activities.";
      case 11: return "official SAT/ACT testing, college visits, recommendation letters, and serious athletic recruitment.";
      case 12: return "college applications, financial aid forms, final decisions, and graduation preparation.";
      default: return "grade-appropriate college preparation tasks.";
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
                    <OllieLoader className="relative z-10 drop-shadow-2xl" showBorder={false} />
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
                      🚀 Initializing essential tasks • Building your success roadmap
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
            ) : (
              <>
                <div className="text-center mb-8">
                  <h2 className="text-2xl font-bold mb-3 text-gray-900">
                    Get Started with Your College Journey
                  </h2>
                  <p className="text-lg text-muted-foreground leading-relaxed">
                    Choose how you'd like to begin organizing your college preparation tasks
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
                        {userGrade && (
                          <span className="block text-sm font-medium text-blue-600 mt-1">
                            For {getGradeName(userGrade)}
                          </span>
                        )}
                      </h3>
                      <p className="text-blue-700 mb-6 leading-relaxed">
                        {userGrade ? (
                          `Get a comprehensive college prep checklist designed for You, covering ${getTaskDescription(userGrade)}`
                        ) : (
                          "Get a comprehensive college prep checklist with grade-specific tasks covering academics, testing, applications, athletics, and more."
                        )}
                      </p>
                      <Button
                        onClick={() => {
                          if (userGrade) {
                            // If user has grade, directly create tasks
                            handleCreateDefaultTasksWithGrade(userGrade);
                          } else {
                            // If no grade, show grade selection
                            handleCreateDefaultTasks();
                          }
                        }}
                        className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-6 py-3 rounded-lg flex items-center gap-2 mx-auto"
                        size="lg"
                        disabled={isCheckingGrade}
                      >
                        {isCheckingGrade ? (
                          <>
                            <Loader2 className="h-5 w-5 animate-spin" />
                            Loading Grade Info...
                          </>
                        ) : (
                          <>
                            <Sparkles className="h-5 w-5" />
                            Create Default Tasks
                          </>
                        )}
                      </Button>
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
                        Start from scratch with your own personalized tasks. Perfect for unique goals and specific requirements.
                      </p>
                      <div className="flex items-end h-[52px]">
                        <Button
                          onClick={handleCreateTaskOpen}
                          variant="outline"
                          className="border-gray-300 text-gray-700 hover:bg-gray-100 font-semibold px-6 py-3 rounded-lg flex items-center gap-2 mx-auto"
                          size="lg"
                        >
                          <Plus className="h-5 w-5" />
                          Create Your First Task
                        </Button>
                      </div>
                    </div>
                    <div className="absolute top-4 right-4 opacity-20">
                      <div className="text-6xl">✏️</div>
                    </div>
                  </div>
                </div>

                <div className="text-center mt-8">
                  <p className="text-sm text-muted-foreground">
                    Don't worry, you can always create custom tasks later and mix both approaches!
                  </p>
                </div>
              </>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-0 h-[calc(100vh-14.5rem)] overflow-hidden">
          <div className="overflow-x-auto h-full">
            <div className="flex gap-6 min-w-max pb-4 h-full" style={{ minWidth: 'fit-content' }}>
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
