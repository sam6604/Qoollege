import React, { useEffect, useState, useTransition } from "react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Loader2, ChevronsUpDown, Check, Save } from "lucide-react";
import { cn } from "@/lib/utils";
import dayjs from "dayjs";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetClose,
} from "@/components/ui/sheet";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/popover";
import {
  Command,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
} from "@/components/ui/command";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { createTask } from "@/app/(dashboard)/taskboard/actions/create-task";
import {
  CreateTaskResult,
  TaskStatus,
} from "@/app/(dashboard)/taskboard/types";
import { SimpleTask } from "@/app/(dashboard)/taskboard/actions/get-tasks";
import { updateTask } from "@/app/(dashboard)/taskboard/actions/update-task";
import { updateTaskStatus } from "@/app/(dashboard)/taskboard/actions/update-task-status";
import { TaskCommentsSection } from "./task-comments-section";

export default function TaskboardFormPanel({
  taskTypes,
  open,
  setOpen,
  isLoadingTaskTypes,
  currentUserId,
  task,
  isLinked = false,
}: {
  taskTypes: any;
  open: boolean;
  setOpen: (open: boolean) => void;
  isLoadingTaskTypes: boolean;
  task: SimpleTask | null;
  currentUserId: string;
  isLinked?: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [dueDate, setDueDate] = useState<Date | null>(
    task?.dueDate ? new Date(task.dueDate) : null
  );

  const form = useForm({
    defaultValues: {
      assigned_to: currentUserId,
      status: "pending",
      title: task ? task.title : "",
      description: task ? task.description || "" : "",
      type_id: task ? task.type_id : "",
      due_date: task?.dueDate || undefined,
    },
  });
  const {
    register,
    formState: { isSubmitting },
    handleSubmit,
    reset,
  } = form;

  // Update form values when task prop changes
  useEffect(() => {
    if (task && open) {
      setDueDate(task.dueDate ? new Date(task.dueDate) : null);
      reset({
        title: task.title,
        description: task.description || "",
        type_id: task.type_id,
        assigned_to: currentUserId,
        status: task.status || TaskStatus.PENDING,
        due_date: task.dueDate || undefined,
      });
    } else if (!task && open) {
      // Reset to empty form when creating new task
      setDueDate(null);
      reset({
        title: "",
        description: "",
        type_id: "",
        assigned_to: currentUserId,
        status: "pending",
        due_date: undefined,
      });
    }
  }, [task, open, reset, currentUserId]);

  const handleCreateTask = handleSubmit(async (values) => {
    if (!values.title) {
      toast.error("Title is required");
      return;
    }
    if (!values.type_id) {
      toast.error("Task Type is required");
      return;
    }
    try {
      const taskData = {
        ...values,
        title: values.title.trim(),
        description: values.description.trim(),
        due_date: dueDate ? dayjs(dueDate).format("YYYY-MM-DD") : undefined,
      };

      const result: CreateTaskResult =
        task && task.id
          ? await updateTask(task.id, taskData)
          : await createTask(taskData);

      if (result.success) {
        toast.success(`Task ${task ? "updated" : "created"} successfully`);
        setOpen(false);
        form.reset({
          title: "",
          description: "",
          type_id: "",
          assigned_to: currentUserId,
          status: task ? task.status : TaskStatus.PENDING,
        });
        router.refresh();
      } else {
        toast.error(
          result.error || `Failed to ${task ? "update" : "create"} task`
        );
      }
    } catch (error) {
      console.error(`Error ${task ? "updating" : "creating task"}:`, error);
      toast.error(`Failed to ${task ? "update" : "create"} task`);
    }
  });

  const handleMarkAsCompleted = () => {
    if (!task) return;

    startTransition(async () => {
      try {
        const result = await updateTaskStatus(task.id, "completed");

        if (result.success) {
          toast.success("Task marked as completed!");
          setOpen(false);
          router.refresh();
        } else {
          toast.error(result.error || "Failed to update task status");
        }
      } catch (error) {
        console.error("Error updating task status:", error);
        toast.error("Failed to update task status");
      }
    });
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetContent className="w-full sm:w-[540px] sm:max-w-[540px] flex flex-col">
        <SheetHeader>
          <div className="flex items-center justify-between">
            <div className="flex-1">
              <SheetTitle>
                {task
                  ? isLinked
                    ? "View Task"
                    : "Edit Task"
                  : "Create New Task"}
              </SheetTitle>
              <SheetDescription>
                {task
                  ? isLinked
                    ? "View the details of this task."
                    : "Edit the details of your task."
                  : "Create a new task for yourself to track your goals and progress."}
              </SheetDescription>
            </div>
            {task &&
              !isLinked &&
              task.status.toLowerCase() === TaskStatus.PENDING && (
                <Button
                  onClick={handleMarkAsCompleted}
                  disabled={isPending}
                  size="sm"
                  className="flex items-center gap-2 ml-4"
                  variant="outline"
                >
                  {isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Check className="h-4 w-4" />
                  )}
                  {isPending ? "Updating..." : "Mark Complete"}
                </Button>
              )}
          </div>
        </SheetHeader>

        <div className="grow overflow-y-auto pr-4 space-y-4 py-4">
          <div className="space-y-2 px-2">
            <Label htmlFor="title" className="flex items-center gap-1">
              Title <span className="text-red-500">*</span>
            </Label>
            <Input
              id="title"
              {...register("title")}
              placeholder="Enter task title"
              disabled={isLinked}
            />
          </div>

          <div className="space-y-2 px-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              {...register("description")}
              placeholder="Enter task description (optional)"
              rows={3}
              disabled={isLinked}
            />
          </div>

          <div className="space-y-2 px-2">
            <Label htmlFor="taskType" className="flex items-center gap-1">
              Task Type <span className="text-red-500">*</span>
            </Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  role="combobox"
                  className="w-full justify-between"
                  disabled={isLoadingTaskTypes || isLinked}
                >
                  {isLoadingTaskTypes ? (
                    <div className="flex items-center">
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Loading task types...
                    </div>
                  ) : form.getValues("type_id") ? (
                    taskTypes.find(
                      (type: { id: string }) =>
                        type.id === form.getValues("type_id")
                    )?.name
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
                            value={taskType.id}
                            onSelect={() => {
                              form.setValue("type_id", taskType.id);
                            }}
                          >
                            <Check
                              className={cn(
                                "mr-2 h-4 w-4",
                                form.watch("type_id") === taskType.id
                                  ? "opacity-100"
                                  : "opacity-0"
                              )}
                            />
                            {taskType.name}
                          </CommandItem>
                        ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </div>

          <div className="space-y-2 px-2">
            <Label htmlFor="dueDate">Due Date</Label>
            <DatePicker
              selectedDate={dueDate}
              setDateFn={(date) => {
                setDueDate(date);
                form.setValue(
                  "due_date",
                  date ? date.toISOString() : undefined
                );
              }}
              className="w-full"
              disabled={isLinked}
            />
            <p className="text-xs text-muted-foreground">
              Optional: Set a due date for this task
            </p>
          </div>

          <div className="space-y-2 px-2">
            <Label htmlFor="status">Status</Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  role="combobox"
                  className="w-full justify-between"
                  disabled={isLinked}
                >
                  {form.watch("status") === "pending" && "Pending"}
                  {form.watch("status") === "in_progress" && "In Progress"}
                  {form.watch("status") === "completed" && "Completed"}
                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                <Command>
                  <CommandList>
                    <CommandGroup>
                      <CommandItem
                        value="pending"
                        onSelect={() => {
                          form.setValue("status", "pending");
                        }}
                      >
                        <Check
                          className={cn(
                            "mr-2 h-4 w-4",
                            form.watch("status") === "pending"
                              ? "opacity-100"
                              : "opacity-0"
                          )}
                        />
                        Pending
                      </CommandItem>
                      <CommandItem
                        value="in_progress"
                        onSelect={() => {
                          form.setValue("status", "in_progress");
                        }}
                      >
                        <Check
                          className={cn(
                            "mr-2 h-4 w-4",
                            form.watch("status") === "in_progress"
                              ? "opacity-100"
                              : "opacity-0"
                          )}
                        />
                        In Progress
                      </CommandItem>
                      <CommandItem
                        value="completed"
                        onSelect={() => {
                          form.setValue("status", "completed");
                        }}
                      >
                        <Check
                          className={cn(
                            "mr-2 h-4 w-4",
                            form.watch("status") === "completed"
                              ? "opacity-100"
                              : "opacity-0"
                          )}
                        />
                        Completed
                      </CommandItem>
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
            <p className="text-xs text-muted-foreground">
              Select the current status of this task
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

          {/* Comments Section - Only show when editing existing task */}
          {task && (
            <TaskCommentsSection
              taskId={task.id}
              isOpen={open}
              isLinked={isLinked}
            />
          )}
        </div>

        {!isLinked && (
          <div className="flex justify-end pt-4 border-t">
            <div className="flex gap-2">
              <SheetClose asChild>
                <Button variant="outline">Cancel</Button>
              </SheetClose>
              <Button
                onClick={handleCreateTask}
                disabled={isSubmitting}
                className="flex items-center gap-2"
              >
                {isSubmitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}

                {isSubmitting
                  ? task
                    ? "Updating"
                    : "Creating..."
                  : task
                    ? "Update Task"
                    : "Create Task"}
              </Button>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
