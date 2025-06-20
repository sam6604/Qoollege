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
import { Trash2, Save, Loader2, Check, ChevronsUpDown } from "lucide-react";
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

  useEffect(() => {
    if (isOpen) {
      if (isCreating) {
        setName("");
        setDescription("");
        setConfig({});
        setCategoryId(null);
      } else if (taskType) {
        setName(taskType.name);
        setDescription(taskType.description);
        setConfig(taskType.config || {});
        setCategoryId(taskType.category_id || null);
      }
    }
  }, [taskType, isCreating, isOpen]);

  const handleSave = async () => {
    if (!name.trim()) {
      toast.error("Name is required");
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
        ? `${process.env.NEXT_PUBLIC_API_URL}/api/v1/task-types/`
        : `${process.env.NEXT_PUBLIC_API_URL}/api/v1/task-types/${taskType?.id}`;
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
        `${process.env.NEXT_PUBLIC_API_URL}/api/v1/task-types/${taskType.id}`,
        { method: "DELETE" },
        backendToken
      );
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.detail || errorData.message || "Failed to delete task type");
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

  const selectedCategory = taskCategories.find((cat) => cat.id === categoryId);

  return (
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

        <div className="flex-grow overflow-y-auto pr-4 space-y-4 py-4">
          <div className="space-y-2 px-2">
            <Label htmlFor="name">Name</Label>
            <Input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter task type name"
            />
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
            <Label htmlFor="category">Category</Label>
            <Popover open={openCombobox} onOpenChange={setOpenCombobox}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  role="combobox"
                  className="w-full justify-between"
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
                      <CommandItem
                        value="no-category"
                        onSelect={() => {
                          setCategoryId(null);
                          setOpenCombobox(false);
                        }}
                      >
                        <Check
                          className={cn(
                            "mr-2 h-4 w-4",
                            !categoryId ? "opacity-100" : "opacity-0"
                          )}
                        />
                        No category
                      </CommandItem>
                      {taskCategories.map((category) => (
                        <CommandItem
                          key={category.id}
                          value={category.name}
                          onSelect={() => {
                            setCategoryId(category.id);
                            setOpenCombobox(false);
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
  );
}
