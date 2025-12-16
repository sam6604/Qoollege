"use client";

import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Clock, University, Calendar } from "lucide-react";
import type { SimpleTask } from "./actions/get-tasks";
import dayjs from "dayjs";
import { TaskActions } from "../../../components/taskboard/task-actions";

interface TaskCardProps {
  task: SimpleTask;
  onClick?: () => void;
}

export function TaskCard({ task, onClick }: TaskCardProps) {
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
      className={`hover:shadow-lg transition-shadow duration-200 border border-border bg-background/80 dark:bg-background/60 rounded-xl group ${onClick ? "cursor-pointer" : ""}`}
    >
      <CardContent className="p-5 pt-2 flex flex-col gap-3">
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

          <TaskActions
            taskId={task.id}
            isArchived={task.is_archived ?? false}
          />
        </div>

        {/* Title */}
        <h4 className="font-semibold text-base leading-snug text-foreground line-clamp-2">
          {task.title}
        </h4>

        {/* DesonClick={(e) => e.stopPropagation()}
        {task.description && (
          <p className="text-sm text-muted-foreground line-clamp-2">
            {task.description}
          </p>
        )}

        {/* Divider */}
        <div className="border-t border-border/60 my-1" />

        {/* Task type & due date */}
        <div className="flex items-center justify-between gap-2">
          <div className="text-xs font-medium text-primary/80 ">
            {task.task_type?.name || "No type"}
          </div>
          {task.dueDate && (
            <div
              className={`flex items-center gap-1 text-xs leading-0 ${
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
