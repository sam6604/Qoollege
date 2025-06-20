"use client"

import { useState, useEffect, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet"
import { Save, Loader2, Check, ChevronsUpDown } from "lucide-react"
import toast from "react-hot-toast"
import { fetchWithAuth } from "@/lib/api"
import { cn } from "@/lib/utils"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { useRouter } from "next/navigation"

interface TaskType {
  id: string
  name: string
  description: string
  config: any
  category?: {
    id: string
    name: string
    description: string
    config: any
  }
}

interface AssignedStudent {
  id: string
  email: string
  first_name: string
  last_name: string
}

interface TaskSidebarProps {
  isOpen: boolean
  onClose: () => void
  backendToken: string
  onSuccess: () => void
  currentUser: string // This is just the ID in your case
  universityId: string | null
  editTask?: any // Add this for the task being edited
  isEditMode?: boolean // Add this to determine if we're editing
}

const statusOptions = ["Pending", "Completed"]

export function TaskSidebar({ isOpen, onClose, backendToken, onSuccess, currentUser, universityId,editTask, isEditMode = false, }: TaskSidebarProps) {
  const router = useRouter()
  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [taskTypeId, setTaskTypeId] = useState<string | null>(null)
  const [status, setStatus] = useState("Pending")
  const [assignedTo, setAssignedTo] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [taskTypes, setTaskTypes] = useState<TaskType[]>([])
  const [isLoadingTaskTypes, setIsLoadingTaskTypes] = useState(false)
  const [assignedStudents, setAssignedStudents] = useState<AssignedStudent[]>([])
  const [isLoadingStudents, setIsLoadingStudents] = useState(false)
  const [currentUserDetails, setCurrentUserDetails] = useState<{ email: string; full_name: string | null }>({
    email: "",
    full_name: null,
  })

  const [openTaskTypeCombobox, setOpenTaskTypeCombobox] = useState(false)
  const [openStatusCombobox, setOpenStatusCombobox] = useState(false)
  const [openAssigneeCombobox, setOpenAssigneeCombobox] = useState(false)

  const fetchTaskTypes = useCallback(async () => {
    setIsLoadingTaskTypes(true)

    try {
      const response = await fetchWithAuth(
        `${process.env.NEXT_PUBLIC_API_URL}/api/v1/task-types/?skip=0&limit=100`,
        { method: "GET" },
        backendToken,
      )

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        throw new Error(errorData.detail || errorData.message || "Failed to fetch task types")
      }

      const data = await response.json()
      console.log("Task types API response:", data) // Debug log

      // Check if the response is an array or has a data property
      let taskTypesArray: TaskType[] = []

      if (Array.isArray(data)) {
        taskTypesArray = data
      } else if (data && Array.isArray(data.data)) {
        taskTypesArray = data.data
      } else if (data && Array.isArray(data.items)) {
        taskTypesArray = data.items
      } else if (data && Array.isArray(data.results)) {
        taskTypesArray = data.results
      } else {
        console.error("Unexpected API response structure:", data)
        throw new Error("Invalid response format from task types API")
      }

      setTaskTypes(taskTypesArray)
      console.log("Task types set:", taskTypesArray) // Debug log
    } catch (error) {
      console.error("Error fetching task types:", error)
      toast.error("Failed to load task types")
      setTaskTypes([]) // Set empty array on error
    } finally {
      setIsLoadingTaskTypes(false)
    }
  }, [backendToken])

  const fetchAssignedStudents = useCallback(async () => {
    setIsLoadingStudents(true)

    try {
      const response = await fetchWithAuth(
        `${process.env.NEXT_PUBLIC_API_URL}/api/v1/counselor-students/assigned-students`,
        { method: "GET" },
        backendToken,
      )

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        throw new Error(errorData.detail || errorData.message || "Failed to fetch assigned students")
      }

      const data = await response.json()
      console.log("Assigned students API response:", data) // Debug log

      // The API returns an array directly
      if (Array.isArray(data)) {
        setAssignedStudents(data)
        console.log("Assigned students set:", data) // Debug log
      } else {
        console.error("Unexpected assigned students API response structure:", data)
        throw new Error("Invalid response format from assigned students API")
      }
    } catch (error) {
      console.error("Error fetching assigned students:", error)
      toast.error("Failed to load assigned students")
      setAssignedStudents([]) // Set empty array on error
    } finally {
      setIsLoadingStudents(false)
    }
  }, [backendToken])

  const populateFormForEdit = useCallback(() => {
    if (editTask) {
      setTitle(editTask.title || "")
      setDescription(editTask.description || "")
      setTaskTypeId(editTask.type_id || null)
      setStatus(editTask.status || "Pending")
      setAssignedTo(editTask.assigned_to || null)
    }
  }, [editTask])

  const resetForm = useCallback(() => {
    setTitle("")
    setDescription("")
    setTaskTypeId(null)
    setStatus("Pending")
    setAssignedTo(null)
  }, [])  

  
  // Fetch data when the sidebar opens
  useEffect(() => {
    if (isOpen) {
      fetchTaskTypes()
      fetchAssignedStudents()
      if (isEditMode && editTask) {
        populateFormForEdit()
      } else {
        resetForm()
      }
    }
  }, [isOpen, isEditMode, editTask, fetchTaskTypes, fetchAssignedStudents, populateFormForEdit, resetForm])


  const handleSave = useCallback(async () => {
    if (!title.trim()) {
      toast.error("Title is required")
      return
    }

    if (!taskTypeId) {
      toast.error("Task type is required")
      return
    }

    if (!assignedTo) {
      toast.error("Assignee is required")
      return
    }

    setIsLoading(true)

    try {
      const requestData = {
        title: title.trim(),
        description: description.trim(),
        type_id: taskTypeId,
        status: status,
        assigned_to: assignedTo,
        university_id: universityId,
      }

      const url =
        isEditMode && editTask
          ? `${process.env.NEXT_PUBLIC_API_URL}/api/v1/tasks/${editTask.id}`
          : `${process.env.NEXT_PUBLIC_API_URL}/api/v1/tasks/`

          const method = isEditMode ? "PUT" : "POST"

          const response = await fetchWithAuth(url, { method, body: JSON.stringify(requestData) }, backendToken)
    
          if (!response.ok) {
            const errorData = await response.json().catch(() => ({}))
            throw new Error(errorData.detail || errorData.message || `Failed to ${isEditMode ? "update" : "create"} task`)
          }
    
          toast.success(`Task ${isEditMode ? "updated" : "created"} successfully`)
          onSuccess()
          onClose()
    
          // Refresh the page to show the updated task
          router.refresh()
    } catch (error) {
      console.error(`Error ${isEditMode ? "updating" : "creating"} task:`, error)
      toast.error(error instanceof Error ? error.message : `Failed to ${isEditMode ? "update" : "create"} task`)
    } finally {
      setIsLoading(false)
    }
  }, [status, assignedTo, backendToken, isEditMode, editTask, onSuccess, onClose, router, title, description, taskTypeId, universityId])

  // Safely find selected task type and assignee with array checks
  const selectedTaskType = Array.isArray(taskTypes) ? taskTypes.find((type) => type.id === taskTypeId) : null
  const selectedAssignee = Array.isArray(assignedStudents)
    ? assignedStudents.find((student) => student.id === assignedTo)
    : null

  return (
    <Sheet open={isOpen} onOpenChange={onClose}>
      <SheetContent className="w-full sm:w-[540px] sm:max-w-[540px] flex flex-col">
        <SheetHeader>
        <SheetTitle>{isEditMode ? "Edit Task" : "Create New Task"}</SheetTitle>
          <SheetDescription>
            {isEditMode ? "Update the task details below." : "Create a new task and assign it to a student."}
          </SheetDescription>
        </SheetHeader>

        <div className="flex-grow overflow-y-auto pr-4 space-y-4 py-4">
          <div className="space-y-2 px-2">
            <Label htmlFor="title">Title</Label>
            <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Enter task title" />
          </div>

          <div className="space-y-2 px-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Enter task description"
              rows={3}
            />
          </div>

          <div className="space-y-2 px-2">
            <Label htmlFor="taskType">Task Type</Label>
            <Popover open={openTaskTypeCombobox} onOpenChange={setOpenTaskTypeCombobox}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  role="combobox"
                  className="w-full justify-between"
                  disabled={isLoadingTaskTypes}
                >
                  {isLoadingTaskTypes ? (
                    <div className="flex items-center">
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Loading...
                    </div>
                  ) : selectedTaskType ? (
                    selectedTaskType.name
                  ) : (
                    "Select task type..."
                  )}
                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                <Command>
                  <CommandInput placeholder="Search task types..." />
                  <CommandList>
                    <CommandEmpty>No task type found.</CommandEmpty>
                    <CommandGroup>
                      {Array.isArray(taskTypes) &&
                        taskTypes.map((taskType) => (
                          <CommandItem
                            key={taskType.id}
                            value={taskType.name}
                            onSelect={() => {
                              setTaskTypeId(taskType.id)
                              setOpenTaskTypeCombobox(false)
                            }}
                          >
                            <Check
                              className={cn("mr-2 h-4 w-4", taskTypeId === taskType.id ? "opacity-100" : "opacity-0")}
                            />
                            {taskType.name}
                            {taskType.category && (
                              <span className="ml-2 text-xs text-muted-foreground">({taskType.category.name})</span>
                            )}
                          </CommandItem>
                        ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </div>

          <div className="space-y-2 px-2">
            <Label htmlFor="status">Status</Label>
            <Popover open={openStatusCombobox} onOpenChange={setOpenStatusCombobox}>
              <PopoverTrigger asChild>
                <Button variant="outline" role="combobox" className="w-full justify-between">
                  {status || "Select status..."}
                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                <Command>
                  <CommandInput placeholder="Search status..." />
                  <CommandList>
                    <CommandEmpty>No status found.</CommandEmpty>
                    <CommandGroup>
                      {statusOptions.map((statusOption) => (
                        <CommandItem
                          key={statusOption}
                          value={statusOption}
                          onSelect={() => {
                            setStatus(statusOption)
                            setOpenStatusCombobox(false)
                          }}
                        >
                          <Check
                            className={cn("mr-2 h-4 w-4", status === statusOption ? "opacity-100" : "opacity-0")}
                          />
                          {statusOption}
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </div>

          <div className="space-y-2 px-2">
            <Label htmlFor="assignTo">Assign To</Label>
            <Popover open={openAssigneeCombobox} onOpenChange={setOpenAssigneeCombobox}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  role="combobox"
                  className="w-full justify-between"
                  disabled={isLoadingStudents}
                >
                  {isLoadingStudents ? (
                    <div className="flex items-center">
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Loading students...
                    </div>
                  ) : selectedAssignee ? (
                    `${selectedAssignee.first_name} ${selectedAssignee.last_name}`
                  ) : (
                    "Select assignee..."
                  )}
                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                <Command>
                  <CommandInput placeholder="Search students..." />
                  <CommandList>
                    <CommandEmpty>No student found.</CommandEmpty>
                    <CommandGroup>
                      {Array.isArray(assignedStudents) &&
                        assignedStudents.map((student) => (
                          <CommandItem
                            key={student.id}
                            value={`${student.first_name} ${student.last_name}`}
                            onSelect={() => {
                              setAssignedTo(student.id)
                              setOpenAssigneeCombobox(false)
                            }}
                          >
                            <Check
                              className={cn("mr-2 h-4 w-4", assignedTo === student.id ? "opacity-100" : "opacity-0")}
                            />
                            {student.first_name} {student.last_name} ({student.email})
                          </CommandItem>
                        ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </div>

          <div className="space-y-2 px-2">
            <Label htmlFor="assignedBy">Assigned By</Label>
            <Input
              id="assignedBy"
              value={currentUserDetails.full_name || currentUserDetails.email || "Current User"}
              disabled
              className="bg-muted"
            />
          </div>
        </div>

        <div className="flex justify-end pt-4 border-t">
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose} disabled={isLoading}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={isLoading} className="flex items-center gap-2">
              {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {isLoading ? (isEditMode ? "Updating..." : "Creating...") : isEditMode ? "Update Task" : "Create Task"}
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}
