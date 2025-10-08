"use client";

import { useState, useEffect, useCallback } from "react";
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
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Save, Loader2, Check, ChevronsUpDown, Plus } from "lucide-react";
import toast from "react-hot-toast";
import { fetchWithAuth } from "@/lib/api";
import { cn } from "@/lib/utils";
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
import { useRouter } from "next/navigation";
import { tryCatch } from "@/lib/try-catch";
import { JsonBuilder } from "@/components/json-builder/json-builder";

interface TaskCategory {
  id: string;
  name: string;
  description: string;
  config: any;
}

interface TaskType {
  id: string;
  name: string;
  description: string;
  config: any;
  category_id?: string;
  category?: TaskCategory;
}

interface AssignedStudent {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
}

interface TaskSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  backendToken: string;
  onSuccess: () => void;
  currentUser: string; // This is just the ID in your case
  universityId: string | null;
  editTask?: any; // Add this for the task being edited
  isEditMode?: boolean; // Add this to determine if we're editing
}

const statusOptions = ["Pending", "Completed"];

export function TaskSidebar({
  isOpen,
  onClose,
  backendToken,
  onSuccess,
  currentUser,
  universityId,
  editTask,
  isEditMode = false,
}: TaskSidebarProps) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [taskTypeId, setTaskTypeId] = useState<string | null>(null);
  const [status, setStatus] = useState("Pending");
  const [assignedTo, setAssignedTo] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [taskTypes, setTaskTypes] = useState<TaskType[]>([]);
  const [isLoadingTaskTypes, setIsLoadingTaskTypes] = useState(false);
  const [assignedStudents, setAssignedStudents] = useState<AssignedStudent[]>(
    []
  );
  const [isLoadingStudents, setIsLoadingStudents] = useState(false);
  const [currentUserDetails, setCurrentUserDetails] = useState<{
    email: string;
    full_name: string | null;
  }>({
    email: "",
    full_name: null,
  });

  const [openTaskTypeCombobox, setOpenTaskTypeCombobox] = useState(false);
  const [openStatusCombobox, setOpenStatusCombobox] = useState(false);
  const [openAssigneeCombobox, setOpenAssigneeCombobox] = useState(false);

  // Task Type creation state
  const [showNewTaskTypeDialog, setShowNewTaskTypeDialog] = useState(false);
  const [newTaskTypeName, setNewTaskTypeName] = useState("");
  const [newTaskTypeDescription, setNewTaskTypeDescription] = useState("");
  const [newTaskTypeConfig, setNewTaskTypeConfig] = useState<
    Record<string, any>
  >({});
  const [newTaskTypeCategoryId, setNewTaskTypeCategoryId] = useState<
    string | null
  >(null);
  const [isCreatingTaskType, setIsCreatingTaskType] = useState(false);
  const [openNewTaskTypeCategoryCombobox, setOpenNewTaskTypeCategoryCombobox] =
    useState(false);

  // Task Category creation state
  const [showNewCategoryDialog, setShowNewCategoryDialog] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newCategoryDescription, setNewCategoryDescription] = useState("");
  const [newCategoryConfig, setNewCategoryConfig] = useState<
    Record<string, any>
  >({});
  const [isCreatingCategory, setIsCreatingCategory] = useState(false);

  // Categories state for task type creation
  const [taskCategories, setTaskCategories] = useState<TaskCategory[]>([]);
  const [isLoadingCategories, setIsLoadingCategories] = useState(false);

  const fetchTaskCategories = useCallback(async () => {
    setIsLoadingCategories(true);
    try {
      const response = await fetchWithAuth(
        `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/task-categories/?skip=0&limit=999`,
        { method: "GET" },
        backendToken
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(
          errorData.detail ||
            errorData.message ||
            "Failed to fetch task categories"
        );
      }

      const data = await response.json();
      const categoriesArray = Array.isArray(data.data) ? data.data : [];
      setTaskCategories(categoriesArray);
    } catch (error) {
      console.error("Error fetching task categories:", error);
      toast.error("Failed to load task categories");
      setTaskCategories([]);
    } finally {
      setIsLoadingCategories(false);
    }
  }, [backendToken]);

  const fetchTaskTypes = useCallback(async () => {
    setIsLoadingTaskTypes(true);

    try {
      const response = await fetchWithAuth(
        `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/task-types/?skip=0&limit=100`,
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
      console.log("Task types API response:", data); // Debug log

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
      console.log("Task types set:", taskTypesArray); // Debug log
    } catch (error) {
      console.error("Error fetching task types:", error);
      toast.error("Failed to load task types");
      setTaskTypes([]); // Set empty array on error
    } finally {
      setIsLoadingTaskTypes(false);
    }
  }, [backendToken]);

  const fetchAssignedStudents = useCallback(async () => {
    setIsLoadingStudents(true);

    try {
      const response = await fetchWithAuth(
        `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/counselor-students/assigned-students`,
        { method: "GET" },
        backendToken
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(
          errorData.detail ||
            errorData.message ||
            "Failed to fetch assigned students"
        );
      }

      const data = await response.json();
      console.log("Assigned students API response:", data); // Debug log

      // The API returns an array directly
      if (Array.isArray(data)) {
        setAssignedStudents(data);
        console.log("Assigned students set:", data); // Debug log
      } else {
        console.error(
          "Unexpected assigned students API response structure:",
          data
        );
        throw new Error("Invalid response format from assigned students API");
      }
    } catch (error) {
      console.error("Error fetching assigned students:", error);
      toast.error("Failed to load assigned students");
      setAssignedStudents([]); // Set empty array on error
    } finally {
      setIsLoadingStudents(false);
    }
  }, [backendToken]);

  const populateFormForEdit = useCallback(() => {
    if (editTask) {
      setTitle(editTask.title || "");
      setDescription(editTask.description || "");
      setTaskTypeId(editTask.type_id || null);
      setStatus(editTask.status || "Pending");
      setAssignedTo(editTask.assigned_to || null);
    }
  }, [editTask]);

  const resetForm = useCallback(() => {
    setTitle("");
    setDescription("");
    setTaskTypeId(null);
    setStatus("Pending");
    setAssignedTo(null);
  }, []);

  // Fetch data when the sidebar opens
  useEffect(() => {
    if (isOpen) {
      fetchTaskTypes();
      fetchAssignedStudents();
      fetchTaskCategories();
      if (isEditMode && editTask) {
        populateFormForEdit();
      } else {
        resetForm();
      }
    }
  }, [
    isOpen,
    isEditMode,
    editTask,
    fetchTaskTypes,
    fetchAssignedStudents,
    fetchTaskCategories,
    populateFormForEdit,
    resetForm,
  ]);

  const handleCreateNewCategory = async () => {
    if (!newCategoryName.trim()) {
      toast.error("Category name is required");
      return;
    }

    setIsCreatingCategory(true);

    const promise = async () => {
      const requestData = {
        name: newCategoryName.trim(),
        description: newCategoryDescription.trim(),
        config: newCategoryConfig,
      };

      const response = await fetchWithAuth(
        `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/task-categories/`,
        { method: "POST", body: JSON.stringify(requestData) },
        backendToken
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || "Failed to create category");
      }

      return response.json();
    };

    const { data: newCategory, error } = await tryCatch(promise());

    if (error) {
      console.error("Error creating category:", error);
      toast.error(
        error instanceof Error ? error.message : "Failed to create category"
      );
    } else {
      toast.success("Category created successfully");
      // Add the new category to the local list
      setTaskCategories((prev) => [...prev, newCategory]);
      // Select the newly created category for the task type
      setNewTaskTypeCategoryId(newCategory.id);
      // Reset dialog state
      setNewCategoryName("");
      setNewCategoryDescription("");
      setNewCategoryConfig({});
      setShowNewCategoryDialog(false);
    }

    setIsCreatingCategory(false);
  };

  const handleCreateNewTaskType = async () => {
    if (!newTaskTypeName.trim()) {
      toast.error("Task type name is required");
      return;
    }

    if (!newTaskTypeCategoryId) {
      toast.error("Category is required");
      return;
    }

    setIsCreatingTaskType(true);

    const promise = async () => {
      const requestData = {
        name: newTaskTypeName.trim(),
        description: newTaskTypeDescription.trim(),
        config: newTaskTypeConfig,
        category_id: newTaskTypeCategoryId,
      };

      const response = await fetchWithAuth(
        `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/task-types/`,
        { method: "POST", body: JSON.stringify(requestData) },
        backendToken
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || "Failed to create task type");
      }

      return response.json();
    };

    const { data: newTaskType, error } = await tryCatch(promise());

    if (error) {
      console.error("Error creating task type:", error);
      toast.error(
        error instanceof Error ? error.message : "Failed to create task type"
      );
    } else {
      toast.success("Task type created successfully");
      // Add the new task type to the local list
      setTaskTypes((prev) => [...prev, newTaskType]);
      // Select the newly created task type
      setTaskTypeId(newTaskType.id);
      // Reset dialog state
      setNewTaskTypeName("");
      setNewTaskTypeDescription("");
      setNewTaskTypeConfig({});
      setNewTaskTypeCategoryId(null);
      setShowNewTaskTypeDialog(false);
    }

    setIsCreatingTaskType(false);
  };

  const handleSave = useCallback(async () => {
    if (!title.trim()) {
      toast.error("Title is required");
      return;
    }

    if (!taskTypeId) {
      toast.error("Task type is required");
      return;
    }

    if (!assignedTo) {
      toast.error("Assignee is required");
      return;
    }

    setIsLoading(true);

    try {
      const requestData = {
        title: title.trim(),
        description: description.trim(),
        type_id: taskTypeId,
        status: status,
        assigned_to: assignedTo,
        university_id: universityId,
      };

      const url =
        isEditMode && editTask
          ? `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/tasks/${editTask.id}`
          : `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/tasks/`;

      const method = isEditMode ? "PUT" : "POST";

      const response = await fetchWithAuth(
        url,
        { method, body: JSON.stringify(requestData) },
        backendToken
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(
          errorData.detail ||
            errorData.message ||
            `Failed to ${isEditMode ? "update" : "create"} task`
        );
      }

      toast.success(`Task ${isEditMode ? "updated" : "created"} successfully`);
      onSuccess();
      onClose();

      // Refresh the page to show the updated task
      router.refresh();
    } catch (error) {
      console.error(
        `Error ${isEditMode ? "updating" : "creating"} task:`,
        error
      );
      toast.error(
        error instanceof Error
          ? error.message
          : `Failed to ${isEditMode ? "update" : "create"} task`
      );
    } finally {
      setIsLoading(false);
    }
  }, [
    status,
    assignedTo,
    backendToken,
    isEditMode,
    editTask,
    onSuccess,
    onClose,
    router,
    title,
    description,
    taskTypeId,
    universityId,
  ]);

  // Safely find selected task type and assignee with array checks
  const selectedTaskType = Array.isArray(taskTypes)
    ? taskTypes.find((type) => type.id === taskTypeId)
    : null;
  const selectedAssignee = Array.isArray(assignedStudents)
    ? assignedStudents.find((student) => student.id === assignedTo)
    : null;
  const selectedNewTaskTypeCategory = taskCategories.find(
    (cat) => cat.id === newTaskTypeCategoryId
  );

  return (
    <>
      <Sheet open={isOpen} onOpenChange={onClose}>
        <SheetContent className="w-full sm:w-[540px] sm:max-w-[540px] flex flex-col">
          <SheetHeader>
            <SheetTitle>
              {isEditMode ? "Edit Task" : "Create New Task"}
            </SheetTitle>
            <SheetDescription>
              {isEditMode
                ? "Update the task details below."
                : "Create a new task and assign it to a student."}
            </SheetDescription>
          </SheetHeader>

          <div className="grow overflow-y-auto pr-4 space-y-4 py-4">
            <div className="space-y-2 px-2">
              <Label htmlFor="title">Title</Label>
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
                placeholder="Enter task description"
                rows={3}
              />
            </div>

            <div className="space-y-2 px-2">
              <Label htmlFor="taskType">Task Type</Label>
              <div className="flex gap-2">
                <Popover
                  open={openTaskTypeCombobox}
                  onOpenChange={setOpenTaskTypeCombobox}
                >
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      role="combobox"
                      className="flex-1 justify-between"
                      disabled={isLoadingTaskTypes}
                    >
                      {isLoadingTaskTypes ? (
                        <div className="flex items-center">
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Loading...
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
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={() => setShowNewTaskTypeDialog(true)}
                  title="Create new task type"
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="space-y-2 px-2">
              <Label htmlFor="status">Status</Label>
              <Popover
                open={openStatusCombobox}
                onOpenChange={setOpenStatusCombobox}
              >
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    role="combobox"
                    className="w-full justify-between"
                  >
                    {status || "Select status..."}
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                  <Command>
                    <CommandInput placeholder="Search status..." />
                    <CommandList>
                      <CommandEmpty>No status found.</CommandEmpty>
                      <CommandGroup>
                        {statusOptions.map((statusOption) => (
                          <CommandItem
                            key={statusOption}
                            value={statusOption}
                            onSelect={() => {
                              setStatus(statusOption);
                              setOpenStatusCombobox(false);
                            }}
                          >
                            <Check
                              className={cn(
                                "mr-2 h-4 w-4",
                                status === statusOption
                                  ? "opacity-100"
                                  : "opacity-0"
                              )}
                            />
                            {statusOption}
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
            </div>

            <div className="space-y-2 px-2">
              <Label htmlFor="assignTo">Assign To</Label>
              <Popover
                open={openAssigneeCombobox}
                onOpenChange={setOpenAssigneeCombobox}
              >
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    role="combobox"
                    className="w-full justify-between"
                    disabled={isLoadingStudents}
                  >
                    {isLoadingStudents ? (
                      <div className="flex items-center">
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Loading students...
                      </div>
                    ) : selectedAssignee ? (
                      `${selectedAssignee.first_name} ${selectedAssignee.last_name}`
                    ) : (
                      "Select assignee..."
                    )}
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                  <Command>
                    <CommandInput placeholder="Search students..." />
                    <CommandList>
                      <CommandEmpty>No student found.</CommandEmpty>
                      <CommandGroup>
                        {Array.isArray(assignedStudents) &&
                          assignedStudents.map((student) => (
                            <CommandItem
                              key={student.id}
                              value={`${student.first_name} ${student.last_name}`}
                              onSelect={() => {
                                setAssignedTo(student.id);
                                setOpenAssigneeCombobox(false);
                              }}
                            >
                              <Check
                                className={cn(
                                  "mr-2 h-4 w-4",
                                  assignedTo === student.id
                                    ? "opacity-100"
                                    : "opacity-0"
                                )}
                              />
                              {student.first_name} {student.last_name} (
                              {student.email})
                            </CommandItem>
                          ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
            </div>

            <div className="space-y-2 px-2">
              <Label htmlFor="assignedBy">Assigned By</Label>
              <Input
                id="assignedBy"
                value={
                  currentUserDetails.full_name ||
                  currentUserDetails.email ||
                  "Current User"
                }
                disabled
                className="bg-muted"
              />
            </div>
          </div>

          <div className="flex justify-end pt-4 border-t">
            <div className="flex gap-2">
              <Button variant="outline" onClick={onClose} disabled={isLoading}>
                Cancel
              </Button>
              <Button
                onClick={handleSave}
                disabled={isLoading}
                className="flex items-center gap-2"
              >
                {isLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                {isLoading
                  ? isEditMode
                    ? "Updating..."
                    : "Creating..."
                  : isEditMode
                    ? "Update Task"
                    : "Create Task"}
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      {/* New Task Type Creation Dialog */}
      <Dialog
        open={showNewTaskTypeDialog}
        onOpenChange={setShowNewTaskTypeDialog}
      >
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Create New Task Type</DialogTitle>
            <DialogDescription>
              Add a new task type that can be used when creating tasks.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="space-y-2">
              <Label
                htmlFor="new-task-type-name"
                className="flex items-center gap-1"
              >
                Name <span className="text-red-500">*</span>
              </Label>
              <Input
                id="new-task-type-name"
                value={newTaskTypeName}
                onChange={(e) => setNewTaskTypeName(e.target.value)}
                placeholder="Enter task type name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="new-task-type-description">Description</Label>
              <Textarea
                id="new-task-type-description"
                value={newTaskTypeDescription}
                onChange={(e) => setNewTaskTypeDescription(e.target.value)}
                placeholder="Enter task type description (optional)"
                rows={3}
              />
            </div>
            <div className="space-y-2">
              <Label
                htmlFor="new-task-type-category"
                className="flex items-center gap-1"
              >
                Category <span className="text-red-500">*</span>
              </Label>
              <div className="flex gap-2">
                <Popover
                  open={openNewTaskTypeCategoryCombobox}
                  onOpenChange={setOpenNewTaskTypeCategoryCombobox}
                >
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      role="combobox"
                      className="flex-1 justify-between"
                      disabled={isLoadingCategories}
                    >
                      {isLoadingCategories ? (
                        <div className="flex items-center">
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Loading...
                        </div>
                      ) : selectedNewTaskTypeCategory ? (
                        selectedNewTaskTypeCategory.name
                      ) : (
                        "Select category..."
                      )}
                      <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                    <Command>
                      <CommandInput placeholder="Search categories..." />
                      <CommandList>
                        <CommandEmpty>No category found.</CommandEmpty>
                        <CommandGroup>
                          {taskCategories.map((category) => (
                            <CommandItem
                              key={category.id}
                              value={category.name}
                              onSelect={() => {
                                setNewTaskTypeCategoryId(category.id);
                                setOpenNewTaskTypeCategoryCombobox(false);
                              }}
                            >
                              <Check
                                className={cn(
                                  "mr-2 h-4 w-4",
                                  newTaskTypeCategoryId === category.id
                                    ? "opacity-100"
                                    : "opacity-0"
                                )}
                              />
                              {category.name}
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={() => setShowNewCategoryDialog(true)}
                  title="Create new category"
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Settings (Optional)</Label>
              <JsonBuilder
                value={newTaskTypeConfig}
                onChange={setNewTaskTypeConfig}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowNewTaskTypeDialog(false);
                setNewTaskTypeName("");
                setNewTaskTypeDescription("");
                setNewTaskTypeConfig({});
                setNewTaskTypeCategoryId(null);
              }}
              disabled={isCreatingTaskType}
            >
              Cancel
            </Button>
            <Button
              onClick={handleCreateNewTaskType}
              disabled={isCreatingTaskType}
              className="flex items-center gap-2"
            >
              {isCreatingTaskType ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              {isCreatingTaskType ? "Creating..." : "Create Task Type"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* New Category Creation Dialog */}
      <Dialog
        open={showNewCategoryDialog}
        onOpenChange={setShowNewCategoryDialog}
      >
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Create New Category</DialogTitle>
            <DialogDescription>
              Add a new task category that can be used for organizing task
              types.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="space-y-2">
              <Label
                htmlFor="new-category-name"
                className="flex items-center gap-1"
              >
                Name <span className="text-red-500">*</span>
              </Label>
              <Input
                id="new-category-name"
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                placeholder="Enter category name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="new-category-description">Description</Label>
              <Textarea
                id="new-category-description"
                value={newCategoryDescription}
                onChange={(e) => setNewCategoryDescription(e.target.value)}
                placeholder="Enter category description (optional)"
                rows={3}
              />
            </div>
            <div className="space-y-2">
              <Label>Settings (Optional)</Label>
              <JsonBuilder
                value={newCategoryConfig}
                onChange={setNewCategoryConfig}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowNewCategoryDialog(false);
                setNewCategoryName("");
                setNewCategoryDescription("");
                setNewCategoryConfig({});
              }}
              disabled={isCreatingCategory}
            >
              Cancel
            </Button>
            <Button
              onClick={handleCreateNewCategory}
              disabled={isCreatingCategory}
              className="flex items-center gap-2"
            >
              {isCreatingCategory ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              {isCreatingCategory ? "Creating..." : "Create Category"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
