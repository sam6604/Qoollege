"use client";

import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Clock, University, Calendar } from "lucide-react";
import type { SimpleTask } from "./actions/get-tasks";
import dayjs from "dayjs";

interface TaskCardProps {
  task: SimpleTask;
  onClick: () => void;
}

export function TaskCard({ task, onClick }: TaskCardProps) {
  // Get status color using shadcn tokens and more subtle backgrounds
  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case "pending":
        return "bg-yellow-100/70 dark:bg-yellow-900/30 text-yellow-900 dark:text-yellow-200 border-yellow-200/60 dark:border-yellow-800/60";
      case "in progress":
      case "in_progress":
        return "bg-blue-100/60 dark:bg-blue-900/20 text-blue-900 dark:text-blue-200 border-blue-200/60 dark:border-blue-800/60";
      case "completed":
        return "bg-green-100/60 dark:bg-green-900/20 text-green-900 dark:text-green-200 border-green-200/60 dark:border-green-800/60";
      case "on hold":
      case "on_hold":
        return "bg-muted text-muted-foreground border-border";
      default:
        return "bg-muted text-muted-foreground border-border";
    }
  };

  // Format date
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });
  };

  // Format due date with year if needed
  const formatDueDate = (dateString: string) => {
    const date = dayjs(dateString);
    const now = dayjs();
    const isThisYear = date.year() === now.year();

    return date.format(isThisYear ? "MMM D" : "MMM D, YYYY");
  };

  // Check if due date is overdue
  const isOverdue = (dateString: string) => {
    const dueDate = dayjs(dateString).startOf("day");
    const now = dayjs().startOf("day");
    return dueDate.isBefore(now) && task.status !== "completed";
  };

  return (
    <Card
      className="cursor-pointer hover:shadow-lg transition-shadow duration-200 border border-border bg-background/80 dark:bg-background/60 rounded-xl group"
      onClick={onClick}
    >
      <CardContent className="p-5 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center justify-between mt-1">
            <span className="text-xs text-muted-foreground truncate max-w-24">
              Assigned to me
            </span>
            {task.university_id && (
              <span className="flex items-center text-xs text-muted-foreground">
                <University className="h-3 w-3" />
              </span>
            )}
          </div>

          <div className="flex items-center text-xs text-muted-foreground gap-1">
            <Clock className="h-3 w-3" />
            {formatDate(task.created_at)}
          </div>
        </div>

        {/* Title */}
        <h4 className="font-semibold text-base leading-snug text-foreground line-clamp-2">
          {task.title}
        </h4>

        {/* Description */}
        {task.description && (
          <p className="text-sm text-muted-foreground line-clamp-2">
            {task.description}
          </p>
        )}

        {/* Divider */}
        <div className="border-t border-border/60 my-1" />

        {/* Task type & due date */}
        <div className="flex items-center justify-between gap-2">
          <div className="text-xs font-medium text-primary/80 dark:text-primary-300/80">
            {task.task_type?.name || "No type"}
          </div>
          {task.dueDate && (
            <div
              className={`flex items-center gap-1 text-xs ${
                isOverdue(task.dueDate)
                  ? "text-red-600 font-semibold"
                  : "text-muted-foreground"
              }`}
            >
              <Calendar className="h-3 w-3" />
              <span>
                {isOverdue(task.dueDate) ? "Overdue: " : "Due: "}
                {formatDueDate(task.dueDate)}
              </span>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
