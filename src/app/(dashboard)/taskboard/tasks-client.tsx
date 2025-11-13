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
import {
  KanbanBoard,
  KanbanCard,
  KanbanCards,
  KanbanHeader,
  KanbanProvider,
} from "@/components/ui/shadcn-io/kanban";
import { updateTaskStatus } from "./actions/update-task-status";

interface TasksClientProps {
  tasksData: SimpleTask[];
  currentUserId: string;
  isLinked?: boolean;
  isPreviewMode?: boolean;
  onUpgradeClick?: () => void;
}

const STATUS_COLUMNS = [
  { id: "pending", name: "To Do", color: "#8B5CF6" },
  { id: "in_progress", name: "In Progress", color: "#F59E0B" },
  { id: "completed", name: "Completed", color: "#10B981" },
] as const;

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
  const [isCreateTaskOpen, setIsCreateTaskOpen] = useState(false);
  const [taskTypes, setTaskTypes] = useState<TaskTypeWithCategory[]>([]);
  const [isLoadingTaskTypes, setIsLoadingTaskTypes] = useState(false);
  const [isCreatingDefaultTasks, setIsCreatingDefaultTasks] = useState(false);
  const [isMounted, setIsMounted] = useState(false);
  const [mouseDownPos, setMouseDownPos] = useState<{
    x: number;
    y: number;
  } | null>(null);

  // Prevent hydration errors from dnd-kit by only rendering Kanban on client side
  // The DndContext component generates different aria-describedby IDs on server vs client
  useEffect(() => {
    setIsMounted(true);
  }, []);

  useEffect(() => {
    setTasks(tasksData);
  }, [tasksData]);

  // Prepare columns with task counts
  const columns = useMemo(() => {
    const cols = STATUS_COLUMNS.map((col) => ({
      id: col.id,
      name: col.name,
      color: col.color,
      tasks: tasks.filter((task) => task.status === col.id),
    }));
    return cols;
  }, [tasks]);

  const kanbanData = useMemo(() => {
    const data = tasks.map((task) => ({
      ...task,
      name: task.title,
      column: task.status || "pending",
    }));

    return data;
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

  const handleKanbanDataChange = async (newData: typeof kanbanData) => {
    // Find tasks that changed status
    const updatedTasks = await Promise.all(
      newData.map((newTask) => {
        const oldTask = tasks.find((t) => t.id === newTask.id);
        if (oldTask && oldTask.status !== newTask.column) {
          updateTaskStatus(newTask.id, newTask.column);
        }
        return {
          ...newTask,
          status: newTask.column,
        };
      })
    );

    setTasks(updatedTasks);
  };

  const handleCreateDefaultTasks = async () => {
    setIsCreatingDefaultTasks(true);
    const startTime = Date.now();
    const minimumLoadingTime = 5000;

    try {
      const result: CreateDefaultTasksResult = await createDefaultTasks();

      if (result.success) {
        const elapsedTime = Date.now() - startTime;
        const remainingTime = minimumLoadingTime - elapsedTime;

        if (remainingTime > 0) {
          await new Promise((resolve) => setTimeout(resolve, remainingTime));
        }
        toast.success(
          `Created ${result.created_tasks_count} default tasks successfully!`
        );
        router.refresh();
      } else {
        const elapsedTime = Date.now() - startTime;
        const remainingTime = minimumLoadingTime - elapsedTime;

        if (remainingTime > 0) {
          await new Promise((resolve) => setTimeout(resolve, remainingTime));
        }
        toast.error(result.error || "Failed to create default tasks");
      }
    } catch (error) {
      console.error("Error creating default tasks:", error);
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
                <div className="absolute inset-0 overflow-hidden pointer-events-none">
                  <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-gradient-to-r from-primary/10 to-primary/5 rounded-full blur-3xl animate-pulse"></div>
                </div>

                <div className="relative z-10 flex flex-col items-center max-w-md">
                  <div className="relative mb-8">
                    <div className="absolute inset-0 bg-primary/20 rounded-full blur-xl animate-pulse"></div>
                    <OllieLoader className="relative z-10" showBorder={false} />
                  </div>

                  <div className="text-center space-y-3">
                    <h2 className="text-2xl font-bold text-foreground">
                      Ollie is creating your tasks
                    </h2>
                    <p className="text-muted-foreground">
                      Analyzing your profile and tailoring suggestions just for
                      you
                    </p>
                  </div>

                  <div className="flex space-x-2 mt-8">
                    <div className="w-2 h-2 bg-primary rounded-full animate-bounce"></div>
                    <div className="w-2 h-2 bg-primary rounded-full animate-bounce delay-150"></div>
                    <div className="w-2 h-2 bg-primary rounded-full animate-bounce delay-300"></div>
                  </div>
                </div>
              </div>
            ) : isLinked ? (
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
                        Get personalized task suggestions based on your profile
                        and goals.
                      </p>
                      {!isPreviewMode ? (
                        <Button
                          onClick={handleCreateDefaultTasks}
                          className="font-semibold px-6 py-3 rounded-lg flex items-center gap-2 mx-auto"
                          size="lg"
                        >
                          <Sparkles className="h-5 w-5" />
                          Ask Ollie
                        </Button>
                      ) : (
                        <Button
                          onClick={onUpgradeClick}
                          className="font-semibold px-6 py-3 rounded-lg flex items-center gap-2 mx-auto"
                          size="lg"
                        >
                          <Sparkles className="h-5 w-5" />
                          Upgrade to Ask Ollie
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
        <div className="h-[calc(100vh-14.5rem)] overflow-hidden">
          {!isMounted ? (
            <div className="flex items-center justify-center h-full">
              <div className="text-muted-foreground">
                Loading kanban board...
              </div>
            </div>
          ) : (
            <KanbanProvider
              columns={columns}
              data={kanbanData}
              onDataChange={handleKanbanDataChange}
            >
              {(column) => (
                <KanbanBoard id={column.id} key={column.id}>
                  <KanbanHeader>
                    <div
                      className="flex items-center justify-between w-full px-4 py-3 rounded-lg"
                      style={{
                        backgroundColor: `${column.color}15`, // 15 = ~8% opacity
                      }}
                    >
                      <div className="flex items-center gap-2">
                        <div
                          className="h-2 w-2 rounded-full"
                          style={{
                            backgroundColor: column.color,
                          }}
                        />
                        <span
                          className="font-semibold text-sm uppercase tracking-wide"
                          style={{
                            color: column.color,
                          }}
                        >
                          {column.name}
                        </span>
                      </div>
                      <span
                        className="text-xs font-medium"
                        style={{
                          color: column.color,
                          opacity: 0.7,
                        }}
                      >
                        {column.tasks?.length || 0} task
                        {column.tasks?.length !== 1 ? "s" : ""}
                      </span>
                    </div>
                  </KanbanHeader>
                  <KanbanCards id={column.id}>
                    {(task: any) => (
                      <KanbanCard
                        column={task.column}
                        id={task.id}
                        key={task.id}
                        name={task.name}
                      >
                        <div
                          className="relative cursor-pointer"
                          onMouseDown={(e) => {
                            setMouseDownPos({ x: e.clientX, y: e.clientY });
                          }}
                          onMouseUp={(e) => {
                            if (mouseDownPos) {
                              const deltaX = Math.abs(
                                e.clientX - mouseDownPos.x
                              );
                              const deltaY = Math.abs(
                                e.clientY - mouseDownPos.y
                              );
                              // If mouse moved less than 5px, treat it as a click
                              if (deltaX < 5 && deltaY < 5) {
                                handleTaskClick(task);
                              }
                              setMouseDownPos(null);
                            }
                          }}
                        >
                          <TaskCard task={task} />
                          {isPreviewMode && (
                            <div className="absolute inset-0 bg-white/50 backdrop-blur-[1px] rounded-lg flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity duration-200 cursor-pointer">
                              <div className="bg-primary text-primary-foreground px-3 py-1 rounded-full text-xs font-medium shadow-lg">
                                🔒 Upgrade to interact
                              </div>
                            </div>
                          )}
                        </div>
                      </KanbanCard>
                    )}
                  </KanbanCards>
                </KanbanBoard>
              )}
            </KanbanProvider>
          )}
        </div>
      )}

      <TaskboardFormPanel
        taskTypes={taskTypes}
        open={isCreateTaskOpen}
        setOpen={(open) => {
          setIsCreateTaskOpen(open);
          if (!open) {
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
