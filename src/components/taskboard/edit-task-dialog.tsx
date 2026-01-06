"use client";

import {
  useState,
  useEffect,
  useTransition,
  useCallback,
  useRef,
  useMemo,
} from "react";
import { useForm } from "react-hook-form";
import { useRouter } from "next/navigation";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { DatePicker } from "@/components/ui/date-picker";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import {
  Loader2,
  Check,
  Calendar,
  Clock,
  X,
  User as UserIcon,
} from "lucide-react";
import { toast } from "react-hot-toast";
import dayjs from "dayjs";
import { updateTask } from "@/app/(dashboard)/taskboard/actions/update-task";
import { updateTaskStatus } from "@/app/(dashboard)/taskboard/actions/update-task-status";
import { TaskCommentsSection } from "@/components/taskboard/task-comments-section";
import { authClient } from "@/lib/auth-client";
import type { TaskTypeWithCategory } from "@/app/(dashboard)/taskboard/actions/get-task-types";
import type { SimpleTask } from "@/app/(dashboard)/taskboard/actions/get-tasks";
import type { CreateTaskResult } from "@/app/(dashboard)/taskboard/types";
import { TaskStatus } from "@/app/(dashboard)/taskboard/types";
import type { User } from "@/types/task";
import { TaskActions } from "./task-actions";

interface EditTaskDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  task: SimpleTask | null;
  taskTypes: TaskTypeWithCategory[];
  isLoadingTaskTypes: boolean;
  currentUserId: string;
  canEdit: boolean;
  onOptimisticUpdate?: (id: string, data: Partial<SimpleTask>) => void;
}

interface TaskFormData {
  title: string;
  description: string;
  type_id: string;
  status: "pending" | "in_progress" | "completed";
  due_date?: string;
}

const statusConfig = {
  pending: {
    label: "Pending",
    color: "bg-yellow-100 text-yellow-800 border-yellow-300",
  },
  in_progress: {
    label: "In Progress",
    color: "bg-blue-100 text-blue-800 border-blue-300",
  },
  completed: {
    label: "Completed",
    color: "bg-green-100 text-green-800 border-green-300",
  },
};

export function EditTaskDialog({
  open,
  onOpenChange,
  task,
  taskTypes,
  isLoadingTaskTypes,
  currentUserId,
  canEdit,
  onOptimisticUpdate,
}: EditTaskDialogProps) {
  const router = useRouter();
  const [dueDate, setDueDate] = useState<Date | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [isSaving, setIsSaving] = useState(false);
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isInitializedRef = useRef(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<TaskFormData>();

  const selectedTypeId = watch("type_id");
  const selectedStatus = watch("status");
  const watchedTitle = watch("title");
  const watchedDescription = watch("description");

  // Auto-save function with debouncing
  const autoSave = useCallback(
    async (data: TaskFormData) => {
      if (!task || !canEdit) return;

      // Apply optimistic update immediately so UI feels snappy
      try {
        onOptimisticUpdate?.(task.id, {
          title: data.title?.trim() || task.title,
          description: data.description?.trim() || "",
          type_id: data.type_id || task.type_id,
          status: data.status || task.status,
          dueDate: dueDate ? dayjs(dueDate).format("YYYY-MM-DD") : task.dueDate,
        } as Partial<SimpleTask>);
      } catch (e) {
        // ignore optimistic update errors
      }

      // Clear existing timeout
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }

      // Set new timeout for debounced save
      saveTimeoutRef.current = setTimeout(async () => {
        setIsSaving(true);
        try {
          const taskData = {
            title: data.title?.trim() || task.title,
            description: data.description?.trim() || "",
            type_id: data.type_id || task.type_id,
            status: data.status || task.status,
            due_date: dueDate ? dayjs(dueDate).format("YYYY-MM-DD") : undefined,
          };

          const result: CreateTaskResult = await updateTask(task.id, taskData);

          if (result.success) {
            router.refresh();
          }
        } catch (error) {
          // Silent fail for auto-save
        } finally {
          setIsSaving(false);
        }
      }, 1000);
    },
    [task, canEdit, dueDate, router]
  );

  // Update form when task changes
  useEffect(() => {
    if (task && open) {
      reset({
        title: task.title || "",
        description: task.description || "",
        type_id: task.type_id || "",
        status:
          (task.status?.toLowerCase() as
            | "pending"
            | "in_progress"
            | "completed") || "pending",
        due_date: task.dueDate || undefined,
      });
      setDueDate(task.dueDate ? new Date(task.dueDate) : null);
      // Reset the initialization flag when dialog opens
      isInitializedRef.current = false;
      // Set it to true after a brief delay to allow form to settle
      setTimeout(() => {
        isInitializedRef.current = true;
        // Adjust title textarea height on load
        const titleElement = document.getElementById(
          "title"
        ) as HTMLTextAreaElement;
        if (titleElement) {
          titleElement.style.height = "auto";
          titleElement.style.height = titleElement.scrollHeight + "px";
        }
      }, 100);
    }
  }, [task, open, reset]);

  // Auto-save on field changes
  useEffect(() => {
    if (!task || !open || !canEdit) return;

    const subscription = watch((data) => {
      if (!isInitializedRef.current) return;
      autoSave(data as TaskFormData);
    });

    return () => subscription.unsubscribe();
  }, [watch, autoSave, task, open, canEdit]);

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, []);

  // Fetch current user info
  useEffect(() => {
    let isCancelled = false;

    const loadUser = async () => {
      try {
        const session = await authClient.getSession();

        if (!isCancelled && session?.data?.user) {
          const user = session.data.user as any;
          setCurrentUser({
            id: user.id,
            email: user.email,
            firstName: user.firstName || null,
            lastName: user.lastName || null,
          });
        }
      } catch (error) {
        if (!isCancelled) {
          toast.error("Failed to load user session");
        }
      }
    };

    if (open && !currentUser) {
      loadUser();
    }

    return () => {
      isCancelled = true;
    };
  }, [open, currentUser]);

  // Group task types by category
  const groupedTaskTypes = useMemo(() => {
    return taskTypes.reduce(
      (acc, type) => {
        const category = type.category?.name || "Other";
        if (!acc[category]) {
          acc[category] = [];
        }
        acc[category].push(type);
        return acc;
      },
      {} as Record<string, TaskTypeWithCategory[]>
    );
  }, [taskTypes]);

  // Trigger auto-save when due date changes
  useEffect(() => {
    if (!task || !open || !canEdit || !isInitializedRef.current) return;
    const currentData = watch();
    if (currentData.title) {
      autoSave(currentData as TaskFormData);
    }
  }, [dueDate, task, open, canEdit, watch, autoSave]);

  const onSubmit = async (data: TaskFormData) => {
    if (!task) return;

    if (!data.title.trim()) {
      toast.error("Title is required");
      return;
    }
    if (!data.type_id) {
      toast.error("Task type is required");
      return;
    }

    setIsSubmitting(true);

    try {
      const taskData = {
        title: data.title.trim(),
        description: data.description.trim(),
        type_id: data.type_id,
        status: data.status,
        due_date: dueDate ? dayjs(dueDate).format("YYYY-MM-DD") : undefined,
      };

      const result: CreateTaskResult = await updateTask(task.id, taskData);

      if (result.success) {
        toast.success("Task updated successfully!");
        onOpenChange(false);
        router.refresh();
      } else {
        toast.error(result.error || "Failed to update task");
      }
    } catch (error) {
      toast.error("An unexpected error occurred");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleMarkAsCompleted = () => {
    if (!task) return;

    startTransition(async () => {
      try {
        // Optimistically update the UI through parent callback
        if (onOptimisticUpdate) {
          onOptimisticUpdate(task.id, { status: "completed" });
        }

        const result = await updateTaskStatus(task.id, "completed");

        if (result.success) {
          toast.success("Task marked as completed!");
          onOpenChange(false);
          // No router.refresh() needed - optimistic update already applied
        } else {
          toast.error(result.error || "Failed to update task status");
          // Revert optimistic update on error
          if (onOptimisticUpdate) {
            onOptimisticUpdate(task.id, { status: task.status });
          }
        }
      } catch (error) {
        toast.error("Failed to update task status");
        // Revert optimistic update on error
        if (onOptimisticUpdate) {
          onOptimisticUpdate(task.id, { status: task.status });
        }
      }
    });
  };

  if (!task) return null;

  const taskType = taskTypes.find((t) => t.id === task.type_id);
  const statusInfo =
    statusConfig[task.status?.toLowerCase() as keyof typeof statusConfig] ||
    statusConfig.pending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="w-[min(95vw,700px)] sm:max-w-[1000px] max-h-[95vh] sm:max-h-[90vh] overflow-hidden flex flex-col p-0"
        showClose={false}
      >
        <DialogTitle className="sr-only">
          {canEdit ? "Edit Task" : "View Task"}
        </DialogTitle>

        {/* Header with subtle background */}
        <div className="px-4 sm:px-6 pt-4 sm:pt-6 pb-2 bg-muted/30 border-b relative">
          <div className="flex items-center gap-2 text-xs text-muted-foreground flex-wrap pr-8">
            {taskType && <span className="font-medium">{taskType.name}</span>}
            {taskType && (task.dueDate || task.created_at) && <span>•</span>}
            {task.dueDate && (
              <span className="flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                Due: {dayjs(task.dueDate).format("MMM D, YYYY")}
              </span>
            )}
            {task.dueDate && task.created_at && <span>•</span>}
            {task.created_at && (
              <span className="flex items-center gap-1">
                <Clock className="h-3 w-3" />
                Created: {dayjs(task.created_at).format("MMM D, YYYY")}
              </span>
            )}
          </div>

          <div className="absolute right-4 top-3">
            <TaskActions
              taskId={task.id}
              isArchived={task.is_archived ?? false}
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          <form
            onSubmit={handleSubmit(onSubmit)}
            id="edit-task-form"
            className="space-y-4 sm:space-y-6 py-4 sm:py-6 px-4 sm:px-6"
          >
            {/* Title */}
            <div className="space-y-2">
              <Textarea
                id="title"
                {...register("title", { required: true })}
                disabled={!canEdit}
                placeholder="Task title..."
                rows={1}
                className="text-2xl! sm:text-4xl! font-bold border-none shadow-none focus-visible:ring-0 focus-visible:ring-offset-0 outline-none px-0 resize-none placeholder:text-muted-foreground/40 disabled:opacity-100 leading-tight overflow-hidden min-h-0"
                style={{ cursor: canEdit ? "text" : "default" }}
                onInput={(e) => {
                  const target = e.target as HTMLTextAreaElement;
                  target.style.height = "auto";
                  target.style.height = target.scrollHeight + "px";
                }}
              />
              {errors.title && (
                <p className="text-sm text-destructive">Title is required</p>
              )}
            </div>

            {/* Description */}
            <div className="space-y-2">
              <Textarea
                id="description"
                {...register("description")}
                disabled={!canEdit}
                placeholder="Add description..."
                rows={4}
                className="resize-none text-base placeholder:text-muted-foreground/50 disabled:opacity-100 min-h-[100px] border-none shadow-none focus-visible:ring-0 focus-visible:ring-offset-0 outline-none px-0 leading-relaxed"
                style={{ cursor: canEdit ? "text" : "default" }}
              />
            </div>

            {/* Task Type and Due Date */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 pb-2 border-t">
              {/* Task Type */}
              <div className="space-y-2 pt-3">
                <Label
                  htmlFor="type_id"
                  className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                >
                  Task Type <span className="text-destructive">*</span>
                </Label>
                <Select
                  value={selectedTypeId}
                  onValueChange={(value) => setValue("type_id", value)}
                  disabled={isLoadingTaskTypes || !canEdit}
                >
                  <SelectTrigger className="h-11 border-none shadow-none bg-accent hover:bg-accent transition-colors rounded-lg">
                    <SelectValue placeholder="Select a task type" />
                  </SelectTrigger>
                  <SelectContent className="max-h-[300px]">
                    {isLoadingTaskTypes ? (
                      <div className="flex items-center justify-center py-6">
                        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                      </div>
                    ) : (
                      (
                        Object.entries(groupedTaskTypes) as [
                          string,
                          TaskTypeWithCategory[],
                        ][]
                      ).map(([category, types]) => (
                        <div key={category} className="py-1 px-2">
                          {types.map((type) => (
                            <SelectItem key={type.id} value={type.id}>
                              {type.name}
                            </SelectItem>
                          ))}
                        </div>
                      ))
                    )}
                  </SelectContent>
                </Select>
              </div>

              {/* Due Date */}
              <div className="space-y-2 pt-3">
                <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Due Date
                </Label>
                <div className="[&_button]:border-none [&_button]:shadow-none [&_button]:bg-accent [&_button]:hover:bg-accent [&_button]:transition-colors [&_button]:rounded-lg">
                  <DatePicker
                    selectedDate={dueDate}
                    setDateFn={setDueDate}
                    disabled={!canEdit}
                    className="w-full h-11"
                  />
                </div>
              </div>
            </div>

            {/* Status and Assigned To */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 pb-4 border-b">
              {/* Status */}
              <div className="space-y-2">
                <Label
                  htmlFor="status"
                  className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                >
                  Status
                </Label>
                <Select
                  value={selectedStatus}
                  onValueChange={(value) => {
                    if (
                      ["pending", "in_progress", "completed"].includes(value)
                    ) {
                      setValue("status", value as TaskFormData["status"]);
                    }
                  }}
                  disabled={!canEdit}
                >
                  <SelectTrigger className="h-11 border-none shadow-none bg-accent hover:bg-accent transition-colors rounded-lg">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="in_progress">In Progress</SelectItem>
                    <SelectItem value="completed">Completed</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Assigned To */}
              {/* <div className="space-y-2">
                <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Assigned To
                </Label>
                <div className="flex items-center gap-2 h-11 px-3 py-2 rounded-lg bg-accent/50">
                  <UserIcon className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm">Yourself</span>
                </div>
              </div> */}
            </div>
          </form>

          {/* Comments Section */}
          {task && (
            <div className="pt-5">
              <TaskCommentsSection
                taskId={task.id}
                isOpen={open}
                canEdit={canEdit}
                currentUser={currentUser || undefined}
              />
            </div>
          )}
        </div>

        {canEdit && (
          <>
            <DialogFooter className="gap-2 sm:gap-0 pt-3 pb-3 sm:pt-4 sm:pb-4 px-4 sm:px-6 bg-muted/20 border-t">
              <div className="flex items-center justify-between w-full">
                <div className="text-xs text-muted-foreground">
                  {isSaving && (
                    <span className="flex items-center gap-1.5 text-amber-600">
                      <Loader2 className="h-3 w-3 animate-spin" />
                      Saving...
                    </span>
                  )}
                  {!isSaving && watchedTitle && (
                    <span className="flex items-center gap-1.5 text-emerald-600">
                      <Check className="h-3 w-3" />
                      Saved
                    </span>
                  )}
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => onOpenChange(false)}
                >
                  Close
                </Button>
              </div>
            </DialogFooter>
          </>
        )}
        {!canEdit && (
          <>
            <Separator />
            <DialogFooter className="gap-2 sm:gap-0 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                Close
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
