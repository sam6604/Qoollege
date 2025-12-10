"use client";

import { useState, useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { useRouter } from "next/navigation";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { Loader2, User as UserIcon } from "lucide-react";
import { toast } from "react-hot-toast";
import dayjs from "dayjs";
import { createTask } from "@/app/(dashboard)/taskboard/actions/create-task";
import type { TaskTypeWithCategory } from "@/app/(dashboard)/taskboard/actions/get-task-types";
import type { CreateTaskResult } from "@/app/(dashboard)/taskboard/types";

interface CreateTaskDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  taskTypes: TaskTypeWithCategory[];
  isLoadingTaskTypes: boolean;
  currentUserId: string;
}

interface TaskFormData {
  title: string;
  description: string;
  type_id: string;
  status: "pending" | "in_progress" | "completed";
  due_date?: string;
}

export function CreateTaskDialog({
  open,
  onOpenChange,
  taskTypes,
  isLoadingTaskTypes,
  currentUserId,
}: CreateTaskDialogProps) {
  const router = useRouter();
  const [dueDate, setDueDate] = useState<Date | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<TaskFormData>({
    defaultValues: {
      title: "",
      description: "",
      type_id: "",
      status: "pending",
      due_date: undefined,
    },
  });

  const selectedTypeId = watch("type_id");
  const selectedStatus = watch("status");

  // Reset form when dialog closes
  useEffect(() => {
    if (!open) {
      reset({
        title: "",
        description: "",
        type_id: "",
        status: "pending",
        due_date: undefined,
      });
      setDueDate(null);
    }
  }, [open, reset]);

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

  const onSubmit = async (data: TaskFormData) => {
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
        assigned_to: currentUserId,
        status: data.status,
        due_date: dueDate ? dayjs(dueDate).format("YYYY-MM-DD") : undefined,
      };

      const result: CreateTaskResult = await createTask(taskData);

      if (result.success) {
        toast.success("Task created successfully!");
        onOpenChange(false);
        router.refresh();
      } else {
        toast.error(result.error || "Failed to create task");
      }
    } catch (error) {
      toast.error("An unexpected error occurred");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[min(95vw,500px)] sm:max-w-[800px] max-h-[95vh] sm:max-h-[90vh] overflow-y-auto border-2">
        <DialogHeader className="pb-3 sm:pb-4">
          <DialogTitle className="text-xl sm:text-2xl font-bold">
            Create New Task
          </DialogTitle>
          <DialogDescription className="text-base">
            Add a new task to organize your college application journey.
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={handleSubmit(onSubmit)}
          className="space-y-4 sm:space-y-6 py-2"
        >
          {/* Title */}
          <div className="space-y-2">
            <Label htmlFor="title" className="text-sm font-semibold">
              Title <span className="text-destructive">*</span>
            </Label>
            <Input
              id="title"
              placeholder="E.g., Complete Common App essay"
              {...register("title", { required: true })}
              className="h-12 border-2"
            />
            {errors.title && (
              <p className="text-sm text-destructive">Title is required</p>
            )}
          </div>

          {/* Description */}
          <div className="space-y-2">
            <Label htmlFor="description" className="text-sm font-semibold">
              Description
            </Label>
            <Textarea
              id="description"
              placeholder="Add any additional details or notes..."
              rows={5}
              {...register("description")}
              className="resize-none min-h-[120px] border-2"
            />
          </div>

          {/* Task Type and Due Date */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
            {/* Task Type */}
            <div className="space-y-2">
              <Label htmlFor="type_id" className="text-sm font-semibold">
                Task Type <span className="text-destructive">*</span>
              </Label>
              <Select
                value={selectedTypeId}
                onValueChange={(value) => setValue("type_id", value)}
                disabled={isLoadingTaskTypes}
              >
                <SelectTrigger className="h-12 border-2">
                  <SelectValue placeholder="Select a task type" />
                </SelectTrigger>
                <SelectContent className="max-h-[300px]">
                  {isLoadingTaskTypes ? (
                    <div className="flex items-center justify-center py-6">
                      <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                    </div>
                  ) : Object.keys(groupedTaskTypes).length === 0 ? (
                    <div className="py-6 text-center text-sm text-muted-foreground">
                      No task types available
                    </div>
                  ) : (
                    Object.entries(groupedTaskTypes).map(
                      ([category, types]) => (
                        <div key={category} className="py-2">
                          <div className="px-2 pb-2 text-xs font-semibold text-muted-foreground">
                            {category}
                          </div>
                          {types.map((type) => (
                            <SelectItem
                              key={type.id}
                              value={type.id}
                              className="pl-6"
                            >
                              {type.name}
                            </SelectItem>
                          ))}
                        </div>
                      )
                    )
                  )}
                </SelectContent>
              </Select>
              {errors.type_id && (
                <p className="text-sm text-destructive">
                  Task type is required
                </p>
              )}
            </div>

            {/* Due Date */}
            <div className="space-y-2">
              <Label className="text-sm font-semibold">Due Date</Label>
              <DatePicker
                selectedDate={dueDate}
                setDateFn={setDueDate}
                className="w-full h-12"
              />
            </div>
          </div>

          {/* Status and Assigned To */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
            {/* Status */}
            <div className="space-y-2">
              <Label htmlFor="status" className="text-sm font-semibold">
                Status
              </Label>
              <Select
                value={selectedStatus}
                onValueChange={(value) => {
                  if (["pending", "in_progress", "completed"].includes(value)) {
                    setValue("status", value as TaskFormData["status"]);
                  }
                }}
              >
                <SelectTrigger className="h-12 border-2">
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
            <div className="space-y-2">
              <Label className="text-sm font-semibold">Assigned To</Label>
              <div className="flex items-center gap-2 h-12 px-3 py-2 rounded-lg border-2 bg-muted/30">
                <UserIcon className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm">Yourself</span>
              </div>
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0 pt-4 sm:pt-6">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Create Task
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
