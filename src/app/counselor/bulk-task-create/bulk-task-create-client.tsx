"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { DatePicker } from "@/components/ui/date-picker";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Check, ChevronsUpDown, Loader2, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import { createBulkTasks } from "@/lib/actions/counselor/bulk-tasks";
import toast from "react-hot-toast";
import dayjs from "dayjs";

interface Student {
  id: string;
  name: string;
  email: string;
  image: string | null;
}

interface TaskType {
  id: string;
  name: string;
  description: string | null;
  categoryId: string;
  categoryName: string;
}

interface BulkTaskCreateClientProps {
  students: Student[];
  taskTypes: TaskType[];
}

interface FormValues {
  title: string;
  description: string;
  typeId: string;
}

export function BulkTaskCreateClient({
  students,
  taskTypes,
}: BulkTaskCreateClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [selectedStudents, setSelectedStudents] = useState<Set<string>>(
    new Set()
  );
  const [dueDate, setDueDate] = useState<Date | null>(null);
  const [typePopoverOpen, setTypePopoverOpen] = useState(false);
  const [studentSearch, setStudentSearch] = useState("");

  const form = useForm<FormValues>({
    defaultValues: {
      title: "",
      description: "",
      typeId: "",
    },
  });

  const { register, handleSubmit, setValue, watch, reset } = form;
  const selectedTypeId = watch("typeId");
  const selectedType = taskTypes.find((t) => t.id === selectedTypeId);

  // Group task types by category
  const groupedTaskTypes = taskTypes.reduce(
    (acc, type) => {
      if (!acc[type.categoryName]) {
        acc[type.categoryName] = [];
      }
      acc[type.categoryName].push(type);
      return acc;
    },
    {} as Record<string, TaskType[]>
  );

  // Filter students based on search
  const filteredStudents = students.filter(
    (student) =>
      student.name.toLowerCase().includes(studentSearch.toLowerCase()) ||
      student.email.toLowerCase().includes(studentSearch.toLowerCase())
  );

  const handleSelectAll = () => {
    if (selectedStudents.size === students.length) {
      setSelectedStudents(new Set());
    } else {
      setSelectedStudents(new Set(students.map((s) => s.id)));
    }
  };

  const handleStudentToggle = (studentId: string) => {
    const newSelected = new Set(selectedStudents);
    if (newSelected.has(studentId)) {
      newSelected.delete(studentId);
    } else {
      newSelected.add(studentId);
    }
    setSelectedStudents(newSelected);
  };

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const onSubmit = handleSubmit((values) => {
    if (!values.title.trim()) {
      toast.error("Task title is required");
      return;
    }

    if (!values.typeId) {
      toast.error("Task type is required");
      return;
    }

    if (selectedStudents.size === 0) {
      toast.error("Please select at least one student");
      return;
    }

    startTransition(async () => {
      try {
        const result = await createBulkTasks(
          {
            title: values.title.trim(),
            description: values.description.trim() || undefined,
            typeId: values.typeId,
            dueDate: dueDate ? dayjs(dueDate).format("YYYY-MM-DD") : undefined,
            status: "pending",
          },
          Array.from(selectedStudents)
        );

        if (result.success) {
          toast.success(
            `Successfully created ${result.successCount} task(s)${
              result.errorCount ? ` (${result.errorCount} failed)` : ""
            }`
          );
          reset();
          setSelectedStudents(new Set());
          setDueDate(null);
          router.refresh();
        } else {
          toast.error(result.error || "Failed to create tasks");
        }
      } catch (error) {
        console.error("Error creating bulk tasks:", error);
        toast.error("Failed to create tasks");
      }
    });
  });

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      {/* Task Details Section */}
      <div className="space-y-4">
        <h3 className="text-lg font-medium">Task Details</h3>

        <div className="grid gap-4 md:grid-cols-2">
          {/* Title */}
          <div className="space-y-2">
            <Label htmlFor="title" className="flex items-center gap-1">
              Title <span className="text-red-500">*</span>
            </Label>
            <Input
              id="title"
              {...register("title")}
              placeholder="Enter task title"
              disabled={isPending}
            />
          </div>

          {/* Task Type */}
          <div className="space-y-2">
            <Label className="flex items-center gap-1">
              Task Type <span className="text-red-500">*</span>
            </Label>
            <Popover open={typePopoverOpen} onOpenChange={setTypePopoverOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  role="combobox"
                  aria-expanded={typePopoverOpen}
                  className="w-full justify-between"
                  disabled={isPending}
                >
                  {selectedType ? selectedType.name : "Select task type..."}
                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                <Command>
                  <CommandInput placeholder="Search task types..." />
                  <CommandList>
                    <CommandEmpty>No task type found.</CommandEmpty>
                    {Object.entries(groupedTaskTypes).map(
                      ([category, types]) => (
                        <CommandGroup key={category} heading={category}>
                          {types.map((type) => (
                            <CommandItem
                              key={type.id}
                              value={type.name}
                              onSelect={() => {
                                setValue("typeId", type.id);
                                setTypePopoverOpen(false);
                              }}
                            >
                              <Check
                                className={cn(
                                  "mr-2 h-4 w-4",
                                  selectedTypeId === type.id
                                    ? "opacity-100"
                                    : "opacity-0"
                                )}
                              />
                              {type.name}
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      )
                    )}
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </div>
        </div>

        {/* Description */}
        <div className="space-y-2">
          <Label htmlFor="description">Description</Label>
          <Textarea
            id="description"
            {...register("description")}
            placeholder="Enter task description (optional)"
            rows={3}
            disabled={isPending}
          />
        </div>

        {/* Due Date */}
        <div className="space-y-2 max-w-xs">
          <Label>Due Date</Label>
          <DatePicker
            selectedDate={dueDate}
            setDateFn={setDueDate}
            className="w-full"
            disabled={isPending}
          />
          <p className="text-xs text-muted-foreground">
            Optional: Set a due date for this task
          </p>
        </div>
      </div>

      {/* Student Selection Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-medium">Select Students</h3>
          <div className="flex items-center gap-4">
            <Badge variant="secondary" className="text-sm">
              <Users className="h-3 w-3 mr-1" />
              {selectedStudents.size} of {students.length} selected
            </Badge>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleSelectAll}
              disabled={isPending}
            >
              {selectedStudents.size === students.length
                ? "Deselect All"
                : "Select All"}
            </Button>
          </div>
        </div>

        {/* Student Search */}
        <Input
          placeholder="Search students..."
          value={studentSearch}
          onChange={(e) => setStudentSearch(e.target.value)}
          disabled={isPending}
        />

        {/* Student List */}
        <div className="border rounded-md max-h-[300px] overflow-y-auto">
          {filteredStudents.length === 0 ? (
            <div className="p-4 text-center text-muted-foreground">
              No students found
            </div>
          ) : (
            <div className="divide-y">
              {filteredStudents.map((student) => (
                <label
                  key={student.id}
                  className={cn(
                    "flex items-center gap-3 p-3 cursor-pointer hover:bg-muted/50 transition-colors",
                    selectedStudents.has(student.id) && "bg-muted/30"
                  )}
                >
                  <Checkbox
                    checked={selectedStudents.has(student.id)}
                    onCheckedChange={() => handleStudentToggle(student.id)}
                    disabled={isPending}
                  />
                  <Avatar className="h-8 w-8">
                    <AvatarImage src={student.image || undefined} />
                    <AvatarFallback className="text-xs">
                      {getInitials(student.name)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">{student.name}</p>
                    <p className="text-sm text-muted-foreground truncate">
                      {student.email}
                    </p>
                  </div>
                </label>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Submit Button */}
      <div className="flex justify-end gap-4 pt-4 border-t">
        <Button
          type="button"
          variant="outline"
          onClick={() => router.push("/counselor")}
          disabled={isPending}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={isPending || selectedStudents.size === 0}>
          {isPending ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Creating Tasks...
            </>
          ) : (
            <>
              Create Tasks for {selectedStudents.size} Student
              {selectedStudents.size !== 1 ? "s" : ""}
            </>
          )}
        </Button>
      </div>
    </form>
  );
}

