"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  ArchiveIcon,
  ArchiveRestoreIcon,
  EllipsisIcon,
  Loader2,
} from "lucide-react";
import { toggleArchive } from "@/app/(dashboard)/taskboard/actions/toggle-archive";
import { toast } from "react-hot-toast";
import { useRouter } from "next/navigation";

interface TaskActionsProps {
  taskId: string;
  isArchived: boolean;
}

export function TaskActions({ taskId, isArchived }: TaskActionsProps) {
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  const handleArchiveToggle = async () => {
    setIsLoading(true);
    try {
      const result = await toggleArchive(taskId);

      if (result.success) {
        toast.success(
          result.task?.isArchived
            ? "Task archived successfully"
            : "Task unarchived successfully"
        );
        router.refresh();
      } else {
        toast.error(result.error || "Failed to archive task");
      }
    } catch (error) {
      toast.error("An unexpected error occurred");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button 
          size={"icon"} 
          variant={"ghost"} 
          disabled={isLoading}
          data-task-actions
        >
          {isLoading ? (
            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
          ) : (
            <EllipsisIcon className="text-muted-foreground" />
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        className="min-w-32 text-muted-foreground"
        align="start"
        data-task-actions
      >
        <DropdownMenuItem onSelect={handleArchiveToggle} disabled={isLoading}>
          {isArchived ? <ArchiveRestoreIcon /> : <ArchiveIcon />}
          {isArchived ? "Unarchive" : "Archive"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
