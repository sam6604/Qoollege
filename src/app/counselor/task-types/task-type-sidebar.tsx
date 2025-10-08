"use client";

import { useState, useEffect } from "react";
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
import {
  Trash2,
  Save,
  Loader2,
  Check,
  ChevronsUpDown,
  Plus,
} from "lucide-react";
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
import { tryCatch } from "@/lib/try-catch";
import { JsonBuilder } from "@/components/json-builder/json-builder";

interface TaskCategory {
  id: string;
  name: string;
}

interface TaskType {
  id: string;
  name: string;
  description: string;
  config: any;
  category_id?: string;
  category?: TaskCategory;
}

interface TaskTypeSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  taskType: TaskType | null;
  taskCategories: TaskCategory[];
  isCreating: boolean;
  backendToken: string;
  onSuccess: () => void;
}

export function TaskTypeSidebar({
  isOpen,
  onClose,
  taskType,
  taskCategories,
  isCreating,
  backendToken,
  onSuccess,
}: TaskTypeSidebarProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [config, setConfig] = useState<Record<string, any>>({});
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [openCombobox, setOpenCombobox] = useState(false);
  const [validationErrors, setValidationErrors] = useState<{
    name?: boolean;
    category?: boolean;
  }>({});

  // New category creation state
  const [showNewCategoryDialog, setShowNewCategoryDialog] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newCategoryDescription, setNewCategoryDescription] = useState("");
  const [isCreatingCategory, setIsCreatingCategory] = useState(false);
  const [updatedCategories, setUpdatedCategories] =
    useState<TaskCategory[]>(taskCategories);

  useEffect(() => {
    setUpdatedCategories(taskCategories);
  }, [taskCategories]);

  useEffect(() => {
    if (isOpen) {
      if (isCreating) {
        setName("");
        setDescription("");
        setConfig({});
        setCategoryId(null);
        setValidationErrors({});
      } else if (taskType) {
        setName(taskType.name);
        setDescription(taskType.description);
        setConfig(taskType.config || {});

        // Handle both category_id and full category object
        const categoryIdToSet =
          taskType.category?.id || taskType.category_id || null;
        setCategoryId(categoryIdToSet);

        setValidationErrors({});
      }
    }
  }, [taskType, isCreating, isOpen]);

  // Separate effect to handle adding missing categories to the list
  useEffect(() => {
    if (taskType?.category && !isCreating) {
      setUpdatedCategories((prev) => {
        const categoryExists = prev.find(
          (cat) => cat.id === taskType.category!.id
        );
        if (!categoryExists) {
          return [...prev, taskType.category!];
        }
        return prev;
      });
    }
  }, [taskType, isCreating]);

  const validateForm = () => {
    const errors: { name?: boolean; category?: boolean } = {};

    if (!name.trim()) {
      errors.name = true;
    }

    if (!categoryId) {
      errors.category = true;
    }

    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSave = async () => {
    if (!validateForm()) {
      toast.error("Please fill in all required fields");
      return;
    }

    setIsLoading(true);

    const promise = async () => {
      const requestData = {
        name: name.trim(),
        description: description.trim(),
        config: config,
        category_id: categoryId,
      };

      const url = isCreating
        ? `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/task-types/`
        : `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/task-types/${taskType?.id}`;
      const method = isCreating ? "POST" : "PUT";

      const response = await fetchWithAuth(
        url,
        { method, body: JSON.stringify(requestData) },
        backendToken
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(
          errorData.message ||
            `Failed to ${isCreating ? "create" : "update"} task type`
        );
      }
    };

    const { error } = await tryCatch(promise());

    if (error) {
      console.error(
        `Error ${isCreating ? "creating" : "updating"} task type:`,
        error
      );
      toast.error(
        error instanceof Error ? error.message : `An unknown error occurred`
      );
    } else {
      toast.success(
        `Task type ${isCreating ? "created" : "updated"} successfully`
      );
      onSuccess();
    }

    setIsLoading(false);
  };

  const handleDelete = async () => {
    if (!taskType) return;
    if (!window.confirm("Are you sure you want to delete this task type?"))
      return;

    setIsDeleting(true);

    const promise = async () => {
      const response = await fetchWithAuth(
        `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/task-types/${taskType.id}`,
        { method: "DELETE" },
        backendToken
      );
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(
          errorData.detail || errorData.message || "Failed to delete task type"
        );
      }
    };

    const { error } = await tryCatch(promise());

    if (error) {
      console.error("Error deleting task type:", error);
      toast.error(
        error instanceof Error ? error.message : "Failed to delete task type"
      );
    } else {
      toast.success("Task type deleted successfully");
      onSuccess();
    }

    setIsDeleting(false);
  };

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
        config: {},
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
      setUpdatedCategories((prev) => [...prev, newCategory]);
      // Select the newly created category
      setCategoryId(newCategory.id);
      // Clear validation error for category
      setValidationErrors((prev) => ({ ...prev, category: false }));
      // Reset dialog state
      setNewCategoryName("");
      setNewCategoryDescription("");
      setShowNewCategoryDialog(false);
    }

    setIsCreatingCategory(false);
  };

  const selectedCategory = updatedCategories.find(
    (cat) => cat.id === categoryId
  );

  return (
    <>
      <Sheet open={isOpen} onOpenChange={onClose}>
        <SheetContent className="w-[400px] sm:w-[640px] sm:max-w-[640px] flex flex-col">
          <SheetHeader>
            <SheetTitle>
              {isCreating ? "Create New Task Type" : "Edit Task Type"}
            </SheetTitle>
            <SheetDescription>
              {isCreating
                ? "Create a new task type with its configuration."
                : "Edit the selected task type and its configuration."}
            </SheetDescription>
          </SheetHeader>

          <div className="grow overflow-y-auto pr-4 space-y-4 py-4">
            <div className="space-y-2 px-2">
              <Label htmlFor="name" className="flex items-center gap-1">
                Name <span className="text-red-500">*</span>
              </Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (validationErrors.name) {
                    setValidationErrors((prev) => ({ ...prev, name: false }));
                  }
                }}
                placeholder="Enter task type name"
                className={cn(
                  validationErrors.name &&
                    "border-red-500 focus-visible:ring-red-500"
                )}
              />
              {validationErrors.name && (
                <p className="text-sm text-red-500">Name is required</p>
              )}
            </div>

            <div className="space-y-2 px-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Enter task type description"
                rows={3}
              />
            </div>

            <div className="space-y-2 px-2">
              <Label htmlFor="category" className="flex items-center gap-1">
                Category <span className="text-red-500">*</span>
              </Label>
              <div className="flex gap-2">
                <Popover open={openCombobox} onOpenChange={setOpenCombobox}>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      role="combobox"
                      className={cn(
                        "flex-1 justify-between",
                        validationErrors.category && "border-red-500"
                      )}
                    >
                      {selectedCategory
                        ? selectedCategory.name
                        : "Select category..."}
                      <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                    <Command>
                      <CommandInput placeholder="Search categories..." />
                      <CommandList>
                        <CommandEmpty>No category found.</CommandEmpty>
                        <CommandGroup>
                          {updatedCategories.map((category) => (
                            <CommandItem
                              key={category.id}
                              value={category.name}
                              onSelect={() => {
                                setCategoryId(category.id);
                                setOpenCombobox(false);
                                if (validationErrors.category) {
                                  setValidationErrors((prev) => ({
                                    ...prev,
                                    category: false,
                                  }));
                                }
                              }}
                            >
                              <Check
                                className={cn(
                                  "mr-2 h-4 w-4",
                                  categoryId === category.id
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
              {validationErrors.category && (
                <p className="text-sm text-red-500">Category is required</p>
              )}
            </div>

            <div className="space-y-2 px-2">
              <Label>Settings</Label>
              <JsonBuilder value={config} onChange={setConfig} />
            </div>
          </div>

          <div className="flex justify-between pt-4 border-t">
            <div>
              {!isCreating && taskType && (
                <Button
                  variant="destructive"
                  onClick={handleDelete}
                  disabled={isDeleting || isLoading}
                  className="flex items-center gap-2"
                >
                  {isDeleting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Trash2 className="h-4 w-4" />
                  )}
                  {isDeleting ? "Deleting..." : "Delete"}
                </Button>
              )}
            </div>

            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={onClose}
                disabled={isLoading || isDeleting}
              >
                Cancel
              </Button>
              <Button
                onClick={handleSave}
                disabled={isLoading || isDeleting}
                className="flex items-center gap-2"
              >
                {isLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                {isLoading ? "Saving..." : "Save"}
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>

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
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowNewCategoryDialog(false);
                setNewCategoryName("");
                setNewCategoryDescription("");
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
