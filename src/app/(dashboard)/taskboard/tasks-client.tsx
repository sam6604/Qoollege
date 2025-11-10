"use client";

import { useState, useMemo, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import { TaskCard } from "./task-card";
import { Button } from "@/components/ui/button";
import { Plus, Sparkles } from "lucide-react";
import toast from "react-hot-toast";
import OllieLoader from "@/components/ui/OllieLoader";
import { getTaskTypes } from "./actions/get-task-types";
import { createDefaultTasks } from "./actions/create-default-tasks";
import type { SimpleTask } from "./actions/get-tasks";
import type { TaskTypeWithCategory } from "./actions/get-task-types";
import type { CreateDefaultTasksResult } from "./types";
import TaskboardFormPanel from "@/components/taskboard/taskboard-form-panel";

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
  const [tasks, setTasks] = useState<SimpleTask[]>(tasksData);
  const [selectedTask, setSelectedTask] = useState<SimpleTask | null>(null);

  // Task creation state
  const [isCreateTaskOpen, setIsCreateTaskOpen] = useState(false);
  const [taskTypes, setTaskTypes] = useState<TaskTypeWithCategory[]>([]);
  const [isLoadingTaskTypes, setIsLoadingTaskTypes] = useState(false);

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
    setIsCreateTaskOpen(true);
  };

  // Get category color for visual distinction
  const getCategoryColor = (categoryName: string) => {
    const colors = [
      "bg-blue-50 border-blue-200 dark:bg-blue-950/30 dark:border-blue-800/50",
      "bg-green-50 border-green-200 dark:bg-green-950/30 dark:border-green-800/50",
      "bg-purple-50 border-purple-200 dark:bg-purple-950/30 dark:border-purple-800/50",
      "bg-orange-50 border-orange-200 dark:bg-orange-950/30 dark:border-orange-800/50",
      "bg-pink-50 border-pink-200 dark:bg-pink-950/30 dark:border-pink-800/50",
      "bg-indigo-50 border-indigo-200 dark:bg-indigo-950/30 dark:border-indigo-800/50",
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
      "bg-blue-100 text-blue-800 dark:bg-blue-900/50 dark:text-blue-200",
      "bg-green-100 text-green-800 dark:bg-green-900/50 dark:text-green-200",
      "bg-purple-100 text-purple-800 dark:bg-purple-900/50 dark:text-purple-200",
      "bg-orange-100 text-orange-800 dark:bg-orange-900/50 dark:text-orange-200",
      "bg-pink-100 text-pink-800 dark:bg-pink-900/50 dark:text-pink-200",
      "bg-indigo-100 text-indigo-800 dark:bg-indigo-900/50 dark:text-indigo-200",
    ];

    let hash = 0;
    for (let i = 0; i < categoryName.length; i++) {
      hash = categoryName.charCodeAt(i) + ((hash << 5) - hash);
    }
    return colors[Math.abs(hash) % colors.length];
  };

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

  return (
    <>
      {/* Header with Create Task Button */}
      <div className="flex flex-col gap-4 mb-6 sm:flex-row sm:justify-between sm:items-start">
        <div className="flex-1 min-w-0 overflow-hidden">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <h1 className="text-2xl font-bold">My Tasks</h1>
            {isPreviewMode && (
              <span className="px-2 py-1 text-xs font-medium bg-primary/10 text-primary rounded-full border border-primary/20 whitespace-nowrap">
                Preview Mode
              </span>
            )}
          </div>
          <p className="text-muted-foreground mt-1 text-sm sm:text-base">
            {isPreviewMode
              ? "See what you can accomplish with our task management system"
              : isLinked
                ? "View assigned tasks"
                : "Manage your assigned tasks and create new ones"}
          </p>
        </div>
        {!isLinked && !isPreviewMode && (
          <Button
            onClick={() => {
              setSelectedTask(null);
              setIsCreateTaskOpen(true);
            }}
            className="flex items-center gap-2 whitespace-nowrap flex-shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span className="hidden sm:inline">Create Task</span>
            <span className="sm:hidden">Create</span>
          </Button>
        )}
      </div>

      {/* Tasks Content */}
      {tasksData.length === 0 ? (
        <div className="min-h-[500px] py-12">
          <div className="max-w-4xl mx-auto px-6">
            {isCreatingDefaultTasks ? (
              <div className="relative flex flex-col items-center justify-center py-20 min-h-[60vh]">
                {/* Subtle background glow */}
                <div className="absolute inset-0 overflow-hidden pointer-events-none">
                  <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-gradient-to-r from-primary/10 to-primary/5 rounded-full blur-3xl animate-pulse"></div>
                </div>

                {/* Main content */}
                <div className="relative z-10 flex flex-col items-center max-w-md">
                  {/* Ollie loader with subtle glow */}
                  <div className="relative mb-8">
                    <div className="absolute inset-0 bg-primary/20 rounded-full blur-xl animate-pulse"></div>
                    <OllieLoader
                      className="relative z-10"
                      showBorder={false}
                    />
                  </div>

                  {/* Clean text */}
                  <div className="text-center space-y-3">
                    <h2 className="text-2xl font-bold text-foreground">
                      Ollie is creating your tasks
                    </h2>
                    <p className="text-muted-foreground">
                      Analyzing your profile and tailoring suggestions just for you
                    </p>
                  </div>

                  {/* Simple progress dots */}
                  <div className="flex space-x-2 mt-8">
                    <div className="w-2 h-2 bg-primary rounded-full animate-bounce"></div>
                    <div className="w-2 h-2 bg-primary rounded-full animate-bounce delay-150"></div>
                    <div className="w-2 h-2 bg-primary rounded-full animate-bounce delay-300"></div>
                  </div>
                </div>
              </div>
            ) : isLinked ? (
              // Read-only empty state for linked users
              <div className="text-center py-12">
                <div className="w-20 h-20 bg-muted rounded-full flex items-center justify-center mx-auto mb-6">
                  <Sparkles className="h-10 w-10 text-muted-foreground" />
                </div>
                <h2 className="text-2xl font-bold mb-3 text-foreground">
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
                  <h2 className="text-2xl font-bold mb-3 text-foreground">
                    Get Started with Your College Journey
                  </h2>
                  <p className="text-lg text-muted-foreground leading-relaxed">
                    Choose how you'd like to begin organizing your college
                    preparation tasks
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Default Tasks Section */}
                  <div className="bg-gradient-to-br from-primary/5 to-primary/10 rounded-xl border-2 border-primary/20 p-8 text-center relative overflow-hidden">
                    <div className="relative z-10">
                      <div className="w-16 h-16 bg-primary rounded-full flex items-center justify-center mx-auto mb-4">
                      <Sparkles className="h-8 w-8 text-primary-foreground" />
                      </div>
                      <h3 className="text-xl font-bold mb-3 text-foreground">
                      Get Suggestions from Ollie
                      </h3>
                      <p className="text-muted-foreground mb-6 leading-relaxed">
                      Get personalized task suggestions based on your profile and goals.
                      </p>
                      {!isPreviewMode ? (
                      <Button
                        onClick={() => {
                        handleCreateDefaultTasks();
                        }}
                        className="font-semibold px-6 py-3 rounded-lg flex items-center gap-2 mx-auto"
                        size="lg"
                      >
                        <>
                        <Sparkles className="h-5 w-5" />
                        Ask Ollie
                        </>
                      </Button>
                      ) : (
                      <Button
                        onClick={onUpgradeClick}
                        className="font-semibold px-6 py-3 rounded-lg flex items-center gap-2 mx-auto"
                        size="lg"
                      >
                        <>
                        <Sparkles className="h-5 w-5" />
                        Upgrade to Ask Ollie
                        </>
                      </Button>
                      )}
                    </div>
                    <div className="absolute top-4 right-4 opacity-20">
                      <div className="text-6xl">🎓</div>
                    </div>
                  </div>

                  {/* Custom Tasks Section */}
                  <div className="bg-gradient-to-br from-muted/50 to-muted rounded-xl border-2 border-border p-8 text-center relative overflow-hidden">
                    <div className="relative z-10">
                      <div className="w-16 h-16 bg-secondary rounded-full flex items-center justify-center mx-auto mb-4">
                        <Plus className="h-8 w-8 text-secondary-foreground" />
                      </div>
                      <h3 className="text-xl font-bold mb-3 text-foreground">
                        Create Custom Task
                      </h3>
                      <p className="text-muted-foreground mb-6 leading-relaxed">
                        Start from scratch with your own personalized tasks.
                        Perfect for unique goals and specific requirements.
                      </p>
                      <div className="flex items-end h-[52px]">
                        {!isPreviewMode ? (
                          <Button
                            onClick={() => {
                              setSelectedTask(null);
                              setIsCreateTaskOpen(true);
                            }}
                            variant="outline"
                            className="font-semibold px-6 py-3 rounded-lg flex items-center gap-2 mx-auto"
                            size="lg"
                          >
                            <Plus className="h-5 w-5" />
                            Create Your First Task
                          </Button>
                        ) : (
                          <Button
                            onClick={onUpgradeClick}
                            className="font-semibold px-6 py-3 rounded-lg flex items-center gap-2 mx-auto"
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
                          onClick={() => {
                            handleTaskClick(task);
                          }}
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

      <TaskboardFormPanel
        taskTypes={taskTypes}
        open={isCreateTaskOpen}
        setOpen={(open) => {
          setIsCreateTaskOpen(open);
          if (!open) {
            // Clear selected task when panel closes
            setSelectedTask(null);
          }
        }}
        isLoadingTaskTypes={isLoadingTaskTypes}
        currentUserId={currentUserId}
        task={selectedTask}
        isLinked={isLinked}
      />
    </>
  );
}
