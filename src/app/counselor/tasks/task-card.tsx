"use client";

import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Clock, User, University } from "lucide-react";

interface User {
  id: string;
  email: string;
  full_name: string | null;
  is_active: boolean;
}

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
  category: TaskCategory;
}

interface Task {
  id: string;
  title: string;
  description: string;
  type_id: string;
  status: string;
  assigned_to: string;
  assigned_by: string;
  university_id: string | null;
  created_at: string;
  updated_at: string;
  creator: User;
  assignee: User;
  task_type: TaskType;
  university: any;
}

interface TaskCardProps {
  task: Task;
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

  // Get user initials
  const getUserInitials = (user: User) => {
    const displayName = user.full_name || "Unknown";
    return displayName
      .split(" ")
      .map((name) => name[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  // Get display name
  const getDisplayName = (user: User) => {
    console.log(user);
    return user.full_name || "John Doe";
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
          {task.task_type.name}
        </div>

        {/* Bottom section */}
        <div className="flex items-center justify-between">
          {/* Assignee */}
          <div className="flex items-center">
            {/* <Avatar className="h-6 w-6 mr-2">
              <AvatarFallback className="text-xs bg-primary/10 text-primary">
                {getUserInitials(task.assignee)}
              </AvatarFallback>
            </Avatar> */}
            <span className="text-xs text-muted-foreground truncate max-w-20">
              {/* {getDisplayName(task.assignee)} */}
              {task.assignee.email}
            </span>
          </div>

          {/* University indicator */}
          {task.university && (
            <div className="flex items-center text-xs text-muted-foreground">
              <University className="h-3 w-3" />
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
