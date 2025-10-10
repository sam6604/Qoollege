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
import { Trash2, Save, Loader2 } from "lucide-react";
import toast from "react-hot-toast";
import { fetchWithAuth } from "@/lib/api";
import { tryCatch } from "@/lib/try-catch";
import { JsonBuilder } from "@/components/json-builder/json-builder";

interface TaskCategory {
  id: string;
  name: string;
  description: string;
  config: any;
}

interface TaskCategorySidebarProps {
  isOpen: boolean;
  onClose: () => void;
  category: TaskCategory | null;
  isCreating: boolean;
  backendToken: string;
  onSuccess: () => void;
}

export function TaskCategorySidebar({
  isOpen,
  onClose,
  category,
  isCreating,
  backendToken,
  onSuccess,
}: TaskCategorySidebarProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [config, setConfig] = useState<Record<string, any>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      if (isCreating) {
        setName("");
        setDescription("");
        setConfig({});
      } else if (category) {
        setName(category.name);
        setDescription(category.description);
        setConfig(category.config || {});
      }
    }
  }, [category, isCreating, isOpen]);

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
      };

      const url = isCreating
        ? `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/task-categories/`
        : `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/task-categories/${category?.id}`;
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
            `Failed to ${isCreating ? "create" : "update"} category`
        );
      }
    };

    const { error } = await tryCatch(promise());

    if (error) {
      console.error(
        `Error ${isCreating ? "creating" : "updating"} category:`,
        error
      );
      toast.error(
        error instanceof Error ? error.message : `An unknown error occurred`
      );
    } else {
      toast.success(
        `Category ${isCreating ? "created" : "updated"} successfully`
      );
      onSuccess();
    }

    setIsLoading(false);
  };

  const handleDelete = async () => {
    if (!category) return;
    if (!window.confirm("Are you sure you want to delete this category?"))
      return;

    setIsDeleting(true);

    const promise = async () => {
      const response = await fetchWithAuth(
        `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/task-categories/${category.id}`,
        { method: "DELETE" },
        backendToken
      );
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || "Failed to delete category");
      }
    };

    const { error } = await tryCatch(promise());

    if (error) {
      console.error("Error deleting category:", error);
      toast.error(
        error instanceof Error ? error.message : "Failed to delete category"
      );
    } else {
      toast.success("Category deleted successfully");
      onSuccess();
    }

    setIsDeleting(false);
  };

  return (
    <Sheet open={isOpen} onOpenChange={onClose}>
      <SheetContent className="w-[400px] sm:w-[640px] sm:max-w-[640px] flex flex-col">
        <SheetHeader>
          <SheetTitle>
            {isCreating ? "Create New Category" : "Edit Category"}
          </SheetTitle>
          <SheetDescription>
            {isCreating
              ? "Create a new task category with its configuration."
              : "Edit the selected task category and its configuration."}
          </SheetDescription>
        </SheetHeader>

        <div className="grow overflow-y-auto pr-4 space-y-4 py-4">
          <div className="space-y-2 px-2">
            <Label htmlFor="name">Name</Label>
            <Input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter category name"
            />
          </div>

          <div className="space-y-2 px-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Enter category description"
              rows={3}
            />
          </div>

          <div className="space-y-2 px-2">
            <Label>Settings</Label>
            <JsonBuilder value={config} onChange={setConfig} />
          </div>
        </div>

        <div className="flex justify-between pt-4 border-t">
          <div>
            {!isCreating && category && (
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
