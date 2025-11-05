"use client";

import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  CheckCircle2,
  Clock,
  Tag,
  Building2,
  FileText,
  Loader2,
} from "lucide-react";
import { motion } from "framer-motion";

export interface TaskProposalData {
  title: string;
  description?: string;
  taskType: string;
  category: string;
  universityName?: string;
  status?: string;
  dueDate?: string;
}

interface TaskProposalCardProps {
  task: TaskProposalData;
  onConfirm: () => void;
  onCancel: () => void;
  isLoading?: boolean;
}

export function TaskProposalCard({
  task,
  onConfirm,
  onCancel,
  isLoading,
}: TaskProposalCardProps) {
  return (
    <Card className="border-2 border-primary/20 shadow-lg max-w-md">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1">
            <CardTitle className="text-lg flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-primary" />
              Create New Task
            </CardTitle>
            <CardDescription className="mt-1">
              Review the task details below
            </CardDescription>
          </div>
          <Badge
            variant="outline"
            className="bg-primary/5 text-primary border-primary/20"
          >
            {task.category}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
            <FileText className="h-4 w-4" />
            Task Title
          </div>
          <p className="text-base font-semibold text-foreground pl-6">
            {task.title}
          </p>
        </div>

        {task.description && (
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
              <Tag className="h-4 w-4" />
              Description
            </div>
            <p className="text-sm text-muted-foreground pl-6 leading-relaxed">
              {task.description}
            </p>
          </div>
        )}

        <div className="space-y-1">
          <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
            <Tag className="h-4 w-4" />
            Task Type
          </div>
          <p className="text-sm text-foreground pl-6">{task.taskType}</p>
        </div>

        {task.universityName && (
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
              <Building2 className="h-4 w-4" />
              Related University
            </div>
            <p className="text-sm text-foreground pl-6">
              {task.universityName}
            </p>
          </div>
        )}

        {task.dueDate && (
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
              <Clock className="h-4 w-4" />
              Due Date
            </div>
            <p className="text-sm text-foreground pl-6">
              {new Date(task.dueDate).toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
                year: "numeric",
              })}
            </p>
          </div>
        )}

        <div className="space-y-1">
          <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
            <Clock className="h-4 w-4" />
            Initial Status
          </div>
          <div className="pl-6">
            <Badge variant="secondary" className="text-xs">
              {task.status || "Pending"}
            </Badge>
          </div>
        </div>
      </CardContent>

      <CardFooter className="flex gap-3 pt-4 border-t">
        <motion.div
          className="flex-1"
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
        >
          <Button
            variant="outline"
            className="w-full"
            onClick={onCancel}
            disabled={isLoading}
          >
            Cancel
          </Button>
        </motion.div>
        <motion.div
          className="flex-1"
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
        >
          <Button
            className="w-full bg-primary hover:bg-primary/90"
            onClick={onConfirm}
            disabled={isLoading}
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Creating...
              </>
            ) : (
              <>
                <CheckCircle2 className="h-4 w-4 mr-2" />
                Create Task
              </>
            )}
          </Button>
        </motion.div>
      </CardFooter>
    </Card>
  );
}
