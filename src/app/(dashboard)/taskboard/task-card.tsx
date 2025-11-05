"use client";

import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Clock, University, Calendar } from "lucide-react";
import type { SimpleTask } from "./actions/get-tasks";

interface TaskCardProps {
  task: SimpleTask;
  onClick: () => void;
}

export function TaskCard({ task, onClick }: TaskCardProps) {
  // Get status color
  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case "pending":
        return "bg-yellow-100 text-yellow-800 border-yellow-200";
      case "in progress":
      case "in_progress":
        return "bg-blue-100 text-blue-800 border-blue-200";
      case "completed":
        return "bg-green-100 text-green-800 border-green-200";
      case "on hold":
      case "on_hold":
        return "bg-gray-100 text-gray-800 border-gray-200";
      default:
        return "bg-gray-100 text-gray-800 border-gray-200";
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
    const date = new Date(dateString);
    const now = new Date();
    const isThisYear = date.getFullYear() === now.getFullYear();

    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      ...(isThisYear ? {} : { year: "numeric" }),
    });
  };

  // Check if due date is overdue
  const isOverdue = (dateString: string) => {
    const dueDate = new Date(dateString);
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    dueDate.setHours(0, 0, 0, 0);
    return dueDate < now && task.status !== "completed";
  };

  return (
    <Card
      className="cursor-pointer hover:shadow-md transition-shadow duration-200 border-l-4 border-l-primary"
      onClick={onClick}
    >
      <CardContent className="p-4">
        {/* Header with status and date */}
        <div className="flex items-center justify-between mb-3">
          <Badge
            variant="outline"
            className={`text-xs font-medium ${getStatusColor(task.status)}`}
          >
            {task.status}
          </Badge>
          <div className="flex items-center text-xs text-muted-foreground">
            <Clock className="h-3 w-3 mr-1" />
            {formatDate(task.created_at)}
          </div>
        </div>

        {/* Task title */}
        <h4 className="font-semibold text-sm mb-2 line-clamp-2 leading-tight">
          {task.title}
        </h4>

        {/* Task description */}
        <p className="text-xs text-muted-foreground mb-3 line-clamp-2">
          {task.description}
        </p>

        {/* Task type */}
        <div className="text-xs text-blue-600 font-medium mb-3">
          {task.task_type?.name || "No type"}
        </div>

        {/* Due date */}
        {task.dueDate && (
          <div
            className={`flex items-center text-xs mb-3 ${
              isOverdue(task.dueDate)
                ? "text-red-600 font-medium"
                : "text-muted-foreground"
            }`}
          >
            <Calendar className="h-3 w-3 mr-1" />
            <span>
              {isOverdue(task.dueDate) ? "Overdue: " : "Due: "}
              {formatDueDate(task.dueDate)}
            </span>
          </div>
        )}

        {/* Bottom section */}
        <div className="flex items-center justify-between">
          {/* Assignee placeholder */}
          <div className="flex items-center">
            <span className="text-xs text-muted-foreground truncate max-w-20">
              Assigned to me
            </span>
          </div>

          {/* University indicator */}
          {task.university_id && (
            <div className="flex items-center text-xs text-muted-foreground">
              <University className="h-3 w-3" />
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
