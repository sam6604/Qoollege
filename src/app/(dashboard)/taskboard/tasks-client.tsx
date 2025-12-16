"use client";

import { useState, useMemo, useCallback, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { TaskCard } from "./task-card";
import { Button } from "@/components/ui/button";
import { Plus, Sparkles, Archive, CheckCircle2 } from "lucide-react";
import toast from "react-hot-toast";
import OllieLoader from "@/components/ui/OllieLoader";
import {
  Tabs,
  TabsList,
  TabsTab,
} from "@/components/animate-ui/components/base/tabs";
import { getTaskTypes } from "./actions/get-task-types";
import { createDefaultTasks } from "./actions/create-default-tasks";
import type { SimpleTask } from "./actions/get-tasks";
import type { TaskTypeWithCategory } from "./actions/get-task-types";
import type { CreateDefaultTasksResult } from "./types";
import { CreateTaskDialog } from "@/components/taskboard/create-task-dialog";
import { EditTaskDialog } from "@/components/taskboard/edit-task-dialog";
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
  canEdit?: boolean;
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
  canEdit = true,
  isPreviewMode = false,
  onUpgradeClick,
}: TasksClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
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
  const [archiveFilter, setArchiveFilter] = useState<
    "active" | "archived" | "all"
  >("active");

  useEffect(() => {
    // Prevent hydration errors from dnd-kit by only rendering Kanban on client side
    // The DndContext component generates different aria-describedby IDs on server vs client
    setIsMounted(true);
  }, []);

  useEffect(() => {
    const taskId = searchParams.get("id");
    if (taskId) {
      const task = tasksData.find((task) => task.id == taskId);
      if (task) {
        setSelectedTask(task);
        setIsCreateTaskOpen(true);
      }
    }
  }, [searchParams, tasksData]);

  useEffect(() => {
    setTasks(tasksData);
  }, [tasksData]);

  // Filter tasks based on archive status
  const filteredTasks = useMemo(() => {
    if (archiveFilter === "active") {
      // Show only non-archived tasks (for now, all tasks are considered active)
      return tasks.filter((task) => !(task as any).isArchived);
    } else if (archiveFilter === "archived") {
      // Show only archived tasks
      return tasks.filter((task) => (task as any).isArchived);
    } else {
      // Show all tasks
      return tasks;
    }
  }, [tasks, archiveFilter]);

  // Count archived and active tasks
  const archivedCount = useMemo(() => {
    return tasks.filter((task) => (task as any).isArchived).length;
  }, [tasks]);

  const activeCount = useMemo(() => {
    return tasks.filter((task) => !(task as any).isArchived).length;
  }, [tasks]);

  // Prepare columns with task counts
  const columns = useMemo(() => {
    const cols = STATUS_COLUMNS.map((col) => ({
      id: col.id,
      name: col.name,
      color: col.color,
      tasks: filteredTasks.filter((task) => task.status === col.id),
    }));
    return cols;
  }, [filteredTasks]);

  const kanbanData = useMemo(() => {
    return filteredTasks.map((task) => ({
      ...task,
      name: task.title,
      column: task.status || "pending",
    }));
  }, [filteredTasks]);

  const fetchTaskTypes = useCallback(async () => {
    setIsLoadingTaskTypes(true);

    try {
      const taskTypesData = await getTaskTypes();
      setTaskTypes(taskTypesData);
    } catch (error) {
      toast.error("Failed to load task types");
      setTaskTypes([]);
    } finally {
      setIsLoadingTaskTypes(false);
    }
  }, []);

  useEffect(() => {
    if (isCreateTaskOpen && taskTypes.length === 0) {
      fetchTaskTypes();
    }
  }, [isCreateTaskOpen, fetchTaskTypes, taskTypes.length]);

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
        {canEdit && !isPreviewMode && (
          <Button
            onClick={() => {
              setSelectedTask(null);
              setIsCreateTaskOpen(true);
            }}
            className="flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span className="hidden sm:inline">Create Task</span>
            <span className="sm:hidden">Create</span>
          </Button>
        )}
      </div>

      {/* Archive Filter Bar */}
      {tasksData.length > 0 && (
        <div className="flex items-center gap-2 mb-6 pb-4 border-b border-border/50">
          <Tabs
            value={archiveFilter}
            onValueChange={(value: string) =>
              setArchiveFilter(value as "active" | "archived" | "all")
            }
            className="gap-0"
          >
            <TabsList className="bg-transparent p-0 gap-2 h-auto">
              <TabsTab
                value="active"
                className="data-selected:bg-background data-selected:shadow-sm rounded-full px-3 py-1.5 h-auto bg-muted/50 hover:bg-muted transition-all"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Active
                <span
                  className={`ml-0.5 px-1.5 py-0.5 text-xs font-semibold rounded-md transition-colors ${
                    archiveFilter === "active"
                      ? "bg-primary/10 text-primary"
                      : "bg-muted-foreground/10 text-muted-foreground"
                  }`}
                >
                  {activeCount}
                </span>
              </TabsTab>

              <TabsTab
                value="archived"
                className="data-selected:bg-background data-selected:shadow-sm rounded-full px-3 py-1.5 h-auto bg-muted/50 hover:bg-muted transition-all"
              >
                <Archive className="h-3.5 w-3.5" />
                Archived
                <span
                  className={`ml-0.5 px-1.5 py-0.5 text-xs font-semibold rounded-md transition-colors ${
                    archiveFilter === "archived"
                      ? "bg-primary/10 text-primary"
                      : "bg-muted-foreground/10 text-muted-foreground"
                  }`}
                >
                  {archivedCount}
                </span>
              </TabsTab>

              <TabsTab
                value="all"
                className="data-selected:bg-background data-selected:shadow-sm rounded-full px-3 py-1.5 h-auto bg-muted/50 hover:bg-muted transition-all"
              >
                All
                <span
                  className={`ml-0.5 px-1.5 py-0.5 text-xs font-semibold rounded-md transition-colors ${
                    archiveFilter === "all"
                      ? "bg-primary/10 text-primary"
                      : "bg-muted-foreground/10 text-muted-foreground"
                  }`}
                >
                  {tasksData.length}
                </span>
              </TabsTab>
            </TabsList>
          </Tabs>

          {archiveFilter === "archived" && archivedCount > 0 && (
            <div className="ml-auto text-xs text-muted-foreground flex items-center gap-1.5">
              <Archive className="h-3.5 w-3.5" />
              Viewing archived tasks
            </div>
          )}
        </div>
      )}

      {/* Tasks Content */}
      {filteredTasks.length === 0 && tasksData.length > 0 ? (
        <div className="flex flex-col items-center justify-center py-20 min-h-[400px]">
          <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mb-4">
            <Archive className="h-8 w-8 text-muted-foreground" />
          </div>
          <h3 className="text-lg font-semibold mb-2">
            {archiveFilter === "archived"
              ? "No Archived Tasks"
              : "No Tasks Found"}
          </h3>
          <p className="text-sm text-muted-foreground max-w-sm text-center">
            {archiveFilter === "archived"
              ? "You haven't archived any tasks yet. Archived tasks will appear here."
              : "No tasks match the current filter."}
          </p>
          {archiveFilter !== "active" && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setArchiveFilter("active")}
              className="mt-4"
            >
              View Active Tasks
            </Button>
          )}
        </div>
      ) : tasksData.length === 0 ? (
        <div className="min-h-[500px] py-12">
          <div className="max-w-4xl mx-auto px-6">
            {isCreatingDefaultTasks ? (
              <div className="relative flex flex-col items-center justify-center py-20 min-h-[60vh]">
                <div className="absolute inset-0 overflow-hidden pointer-events-none">
                  <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-linear-to-r from-primary/10 to-primary/5 rounded-full blur-3xl animate-pulse"></div>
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
                <div className="text-center mb-12">
                  <h2 className="text-3xl font-bold mb-4 text-foreground">
                    Ready to get organized?
                  </h2>
                  <p className="text-base text-muted-foreground max-w-lg mx-auto">
                    Start managing your college application journey with
                    personalized tasks
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl mx-auto">
                  {/* AI Suggestions Card */}
                  <div className="group relative bg-card hover:bg-accent/5 rounded-2xl border border-border hover:border-primary/30 p-10 text-center transition-all duration-300 hover:shadow-lg">
                    <div className="absolute inset-0 bg-linear-to-br from-primary/5 via-transparent to-transparent rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

                    <div className="relative z-10 flex flex-col items-center">
                      <div className="w-20 h-20 bg-primary/10 group-hover:bg-primary/20 rounded-2xl flex items-center justify-center mb-6 transition-all duration-300 group-hover:scale-110">
                        <Sparkles className="h-10 w-10 text-primary" />
                      </div>

                      <h3 className="text-xl font-semibold mb-3 text-foreground">
                        AI-Powered Suggestions
                      </h3>

                      <p className="text-sm text-muted-foreground mb-8 leading-relaxed max-w-xs">
                        Let Ollie analyze your profile and create personalized
                        tasks tailored to your goals
                      </p>

                      {!isPreviewMode ? (
                        <Button
                          onClick={handleCreateDefaultTasks}
                          size="lg"
                          className="w-full max-w-xs group-hover:shadow-md transition-shadow"
                        >
                          <Sparkles className="h-4 w-4" />
                          Ask Ollie
                        </Button>
                      ) : (
                        <Button
                          onClick={onUpgradeClick}
                          size="lg"
                          className="w-full max-w-xs group-hover:shadow-md transition-shadow"
                        >
                          <Sparkles className="h-4 w-4" />
                          Upgrade to Use AI
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* Manual Creation Card */}
                  <div className="group relative bg-card hover:bg-accent/5 rounded-2xl border border-border hover:border-primary/30 p-10 text-center transition-all duration-300 hover:shadow-lg">
                    <div className="absolute inset-0 bg-linear-to-br from-muted/30 via-transparent to-transparent rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

                    <div className="relative z-10 flex flex-col items-center">
                      <div className="w-20 h-20 bg-muted group-hover:bg-muted/80 rounded-2xl flex items-center justify-center mb-6 transition-all duration-300 group-hover:scale-110">
                        <Plus className="h-10 w-10 text-foreground" />
                      </div>

                      <h3 className="text-xl font-semibold mb-3 text-foreground">
                        Create Manually
                      </h3>

                      <p className="text-sm text-muted-foreground mb-8 leading-relaxed max-w-xs">
                        Build your task list from scratch with complete control
                        over every detail
                      </p>

                      {!isPreviewMode ? (
                        <Button
                          onClick={() => {
                            setSelectedTask(null);
                            setIsCreateTaskOpen(true);
                          }}
                          variant="outline"
                          size="lg"
                          className="w-full max-w-xs group-hover:shadow-md transition-shadow"
                        >
                          <Plus className="h-4 w-4" />
                          Create Task
                        </Button>
                      ) : (
                        <Button
                          onClick={onUpgradeClick}
                          size="lg"
                          className="w-full max-w-xs group-hover:shadow-md transition-shadow"
                        >
                          <Plus className="h-4 w-4" />
                          Upgrade to Create
                        </Button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="text-center mt-12">
                  <p className="text-sm text-muted-foreground">
                    💡 Tip: You can always switch between AI suggestions and
                    manual creation
                  </p>
                </div>
              </>
            )}
          </div>
        </div>
      ) : (
        <div className="h-[calc(100vh-14.5rem)] w-full overflow-hidden">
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
              className="px-1 sm:px-0"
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
                            <div className="absolute inset-0 bg-background/50 backdrop-blur-[1px] rounded-lg flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity duration-200 cursor-pointer">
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

      {/* Create Task Dialog */}
      <CreateTaskDialog
        open={isCreateTaskOpen && !selectedTask}
        onOpenChange={(open) => {
          setIsCreateTaskOpen(open);
        }}
        taskTypes={taskTypes}
        isLoadingTaskTypes={isLoadingTaskTypes}
        currentUserId={currentUserId}
      />

      {/* Edit/View Task Dialog */}
      <EditTaskDialog
        open={!!selectedTask}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedTask(null);
            setIsCreateTaskOpen(false);
          }
        }}
        task={selectedTask}
        taskTypes={taskTypes}
        isLoadingTaskTypes={isLoadingTaskTypes}
        currentUserId={currentUserId}
        canEdit={canEdit}
        onOptimisticUpdate={(id, data) =>
          setTasks((prev) =>
            prev.map((t) => (t.id === id ? { ...t, ...data } : t))
          )
        }
      />
    </>
  );
}
