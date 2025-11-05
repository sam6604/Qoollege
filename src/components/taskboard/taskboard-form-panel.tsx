import React, { useEffect, useState, useCallback } from "react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import {
  Loader2,
  ChevronsUpDown,
  Check,
  Save,
  MessageSquare,
  Send,
} from "lucide-react";
import { cn } from "@/lib/utils";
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
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { createTask } from "@/app/(dashboard)/taskboard/actions/create-task";
import { CreateTaskResult } from "@/app/(dashboard)/taskboard/types";
import { CreateTaskSchema } from "@/types/create-task";
import { SimpleTask } from "@/app/(dashboard)/taskboard/actions/get-tasks";
import { updateTask } from "@/app/(dashboard)/taskboard/actions/update-task";
import {
  getComments,
  type CommentWithAuthor,
} from "@/app/(dashboard)/taskboard/actions/get-comments";
import { createComment } from "@/app/(dashboard)/taskboard/actions/create-comment";

export default function TaskboardFormPanel({
  taskTypes,
  open,
  setOpen,
  isLoadingTaskTypes,
  currentUserId,
  task,
}: {
  taskTypes: any;
  open: boolean;
  setOpen: (open: boolean) => void;
  isLoadingTaskTypes: boolean;
  task: SimpleTask | null;
  currentUserId: string;
}) {
  const router = useRouter();

  const [dueDate, setDueDate] = useState<Date | null>(
    task?.dueDate ? new Date(task.dueDate) : null
  );

  // Comments state
  const [comments, setComments] = useState<CommentWithAuthor[]>([]);
  const [newComment, setNewComment] = useState("");
  const [isLoadingComments, setIsLoadingComments] = useState(false);
  const [isPostingComment, setIsPostingComment] = useState(false);

  const form = useForm<CreateTaskSchema>({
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
        status: task.status || "pending",
        due_date: task.dueDate || undefined,
      });
    } else if (!task && open) {
      // Reset to empty form when creating new task
      setDueDate(null);
      setComments([]);
      setNewComment("");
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

  // Fetch comments when editing an existing task
  const fetchComments = useCallback(async () => {
    if (!task) return;

    setIsLoadingComments(true);
    try {
      const commentsData = await getComments(task.id);
      setComments(commentsData);
    } catch (error) {
      console.error("Error fetching comments:", error);
      toast.error("Failed to load comments");
      setComments([]);
    } finally {
      setIsLoadingComments(false);
    }
  }, [task]);

  useEffect(() => {
    if (task && open) {
      fetchComments();
    }
  }, [task, open, fetchComments]);

  const handlePostComment = useCallback(async () => {
    if (!task || !newComment.trim()) return;

    setIsPostingComment(true);
    try {
      const result = await createComment({
        taskId: task.id,
        content: newComment.trim(),
      });

      if (result.success) {
        toast.success("Comment posted successfully");
        setNewComment("");
        await fetchComments(); // Refetch comments
      } else {
        toast.error(result.error || "Failed to post comment");
      }
    } catch (error) {
      console.error("Error posting comment:", error);
      toast.error("Failed to post comment");
    } finally {
      setIsPostingComment(false);
    }
  }, [task, newComment, fetchComments]);

  // Helper functions
  const getUserInitials = (
    firstName: string | null,
    lastName: string | null
  ) => {
    const first = firstName || "U";
    const last = lastName || "U";
    return `${first[0]}${last[0]}`.toUpperCase();
  };

  const getDisplayName = (
    firstName: string | null,
    lastName: string | null
  ) => {
    if (firstName && lastName) {
      return `${firstName} ${lastName}`;
    } else if (firstName) {
      return firstName;
    } else if (lastName) {
      return lastName;
    }
    return "Unknown User";
  };

  const formatDateTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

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
        due_date: dueDate ? dueDate.toISOString() : undefined,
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
          status: "pending",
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

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetContent className="w-full sm:w-[540px] sm:max-w-[540px] flex flex-col">
        <SheetHeader>
          <SheetTitle>{task ? "Edit Task" : "Create New Task"}</SheetTitle>
          <SheetDescription>
            {task
              ? "Edit the details of your task."
              : "Create a new task for yourself to track your goals and progress."}
          </SheetDescription>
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
            />
          </div>

          <div className="space-y-2 px-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              {...register("description")}
              placeholder="Enter task description (optional)"
              rows={3}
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
                  disabled={isLoadingTaskTypes}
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
                            value={taskType.name}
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
            <Label htmlFor="dueDate">Due Date</Label>
            <DatePicker
              selectedDate={dueDate}
              setDateFn={(date) => {
                setDueDate(date);
                form.setValue("due_date", date.toISOString());
              }}
              startYear={new Date().getFullYear()}
              endYear={new Date().getFullYear() + 10}
              className="w-full"
            />
            <p className="text-xs text-muted-foreground">
              Optional: Set a due date for this task
            </p>
          </div>

          <div className="space-y-2 px-2">
            <Label htmlFor="status">Status</Label>
            <Input id="status" value="pending" disabled className="bg-muted" />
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

          {/* Comments Section - Only show when editing existing task */}
          {task && (
            <>
              <Separator className="my-4" />
              <div className="space-y-4 px-2">
                <div className="flex items-center">
                  <MessageSquare className="h-5 w-5 mr-2" />
                  <h3 className="text-lg font-semibold">Comments</h3>
                  <span className="text-sm text-muted-foreground ml-2">
                    ({comments.length})
                  </span>
                </div>

                {/* Comments List */}
                {isLoadingComments ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="h-6 w-6 animate-spin" />
                  </div>
                ) : comments.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    No comments yet. Be the first to comment!
                  </div>
                ) : (
                  <div className="h-60 mb-4 overflow-scroll">
                    <div className="space-y-4 pr-4">
                      {comments.map((comment) => (
                        <div key={comment.id} className="flex space-x-3">
                          <Avatar className="h-8 w-8 flex-shrink-0">
                            <AvatarFallback className="text-sm">
                              {getUserInitials(
                                comment.author.firstName,
                                comment.author.lastName
                              )}
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex-1 min-w-0">
                            <div className="bg-muted rounded-lg p-3">
                              <div className="flex items-center justify-between mb-1 gap-2">
                                <span className="font-medium text-sm truncate">
                                  {getDisplayName(
                                    comment.author.firstName,
                                    comment.author.lastName
                                  )}
                                </span>
                                <span className="text-xs text-muted-foreground flex-shrink-0">
                                  {formatDateTime(comment.createdAt)}
                                </span>
                              </div>
                              <p className="text-sm break-words overflow-wrap-anywhere">
                                {comment.content}
                              </p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* New Comment Input */}
                <div className="space-y-3">
                  <Textarea
                    placeholder="Add a comment..."
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    rows={3}
                    className="resize-none"
                  />
                  <div className="flex justify-end">
                    <Button
                      onClick={handlePostComment}
                      disabled={!newComment.trim() || isPostingComment}
                      size="sm"
                    >
                      {isPostingComment ? (
                        <Loader2 className="h-4 w-4 animate-spin mr-2" />
                      ) : (
                        <Send className="h-4 w-4 mr-2" />
                      )}
                      Post Comment
                    </Button>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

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
      </SheetContent>
    </Sheet>
  );
}
