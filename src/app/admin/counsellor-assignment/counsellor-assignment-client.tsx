"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Trash2,
  UserPlus,
  Users,
  GraduationCap,
  Check,
  ChevronsUpDown,
  MoreHorizontal,
} from "lucide-react";
import toast from "react-hot-toast";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ServerPaginatedTable } from "@/components/ui/server-paginated-table";

// Types
interface User {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  roles: Array<{ role: string }>;
}

interface Assignment {
  id: string;
  counselor_id: string;
  student_id: string;
  created_at: string;
  counselor?: User;
  student?: User;
}

interface PaginationInfo {
  currentPage: number;
  totalPages: number;
  totalCount: number;
  pageSize: number;
}

interface CounsellorAssignmentClientProps {
  counsellors: User[];
  students: User[];
  unassignedStudents?: User[];
  assignmentsData: Assignment[];
  pagination?: PaginationInfo;
}

export function CounsellorAssignmentClient({
  counsellors,
  students,
  unassignedStudents: serverUnassignedStudents,
  assignmentsData,
  pagination: serverPagination,
}: CounsellorAssignmentClientProps) {
  const [assignments, setAssignments] = useState<Assignment[]>(assignmentsData);
  const [totalAssignments, setTotalAssignments] = useState<number>(
    serverPagination?.totalCount || assignmentsData.length || 0
  );

  const [selectedCounsellor, setSelectedCounsellor] = useState<string>("");
  const [selectedStudent, setSelectedStudent] = useState<string>("");
  const [isLoading, setIsLoading] = useState(false);
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [openCounsellor, setOpenCounsellor] = useState(false);
  const [openStudent, setOpenStudent] = useState(false);

  const [assignmentToDelete, setAssignmentToDelete] =
    useState<Assignment | null>(null);
  const [assignmentToReassign, setAssignmentToReassign] =
    useState<Assignment | null>(null);
  const [isReassignDialogOpen, setIsReassignDialogOpen] = useState(false);
  const [newCounsellorId, setNewCounsellorId] = useState<string>("");
  const [openNewCounsellor, setOpenNewCounsellor] = useState(false);

  // Use server-provided unassigned students if available (for server-side pagination)
  // Otherwise, filter based on current assignments (for client-side)
  const unassignedStudents =
    serverUnassignedStudents ||
    students.filter(
      (student) =>
        !assignments.some((assignment) => assignment.student_id === student.id)
    );

  const unassignedStudentCount = unassignedStudents.length;

  const pageCount =
    serverPagination?.totalPages ||
    Math.ceil(totalAssignments / (serverPagination?.pageSize || 10));

  const refetchCurrentPage = async () => {
    // Simply refresh the page since we're using server-side rendering
    window.location.reload();
  };

  const handleCreateAssignment = async () => {
    if (!selectedCounsellor || !selectedStudent) {
      toast.error("Please select both a counsellor and a student.");
      return;
    }
    setIsLoading(true);
    try {
      await fetchWithAuth(
        `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/counselor-students/`,
        {
          method: "POST",
          body: JSON.stringify({
            counselor_id: selectedCounsellor,
            student_id: selectedStudent,
          }),
        }
      );
      toast.success("Counsellor assigned successfully.");
      setSelectedCounsellor("");
      setSelectedStudent("");
      setIsCreateDialogOpen(false);
      await refetchCurrentPage();
    } catch (error) {
      toast.error("Failed to create assignment. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteAssignment = async (assignmentId: string) => {
    setIsLoading(true);
    try {
      await fetchWithAuth(
        `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/counselor-students/${assignmentId}`,
        { method: "DELETE" }
      );
      toast.success("Assignment removed successfully.");
      setAssignmentToDelete(null);
      await refetchCurrentPage();
    } catch (error) {
      toast.error("Failed to remove assignment. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const confirmDelete = (assignment: Assignment) => {
    setAssignmentToDelete(assignment);
  };

  const handleReassign = (assignment: Assignment) => {
    setAssignmentToReassign(assignment);
    setNewCounsellorId("");
    setIsReassignDialogOpen(true);
  };

  const handleUpdateAssignment = async () => {
    if (!assignmentToReassign || !newCounsellorId) {
      toast.error("Please select a new counsellor.");
      return;
    }
    setIsLoading(true);
    try {
      await fetchWithAuth(
        `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/counselor-students/${assignmentToReassign.id}`,
        {
          method: "PUT",
          body: JSON.stringify({ counselor_id: newCounsellorId }),
        }
      );
      toast.success("Counsellor reassigned successfully.");
      setAssignmentToReassign(null);
      setIsReassignDialogOpen(false);
      await refetchCurrentPage();
    } catch (error) {
      toast.error("Failed to reassign counsellor. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Total Counsellors
            </CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{counsellors.length || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Total Students
            </CardTitle>
            <GraduationCap className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{students.length || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Unassigned Students
            </CardTitle>
            <UserPlus className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {unassignedStudentCount || 0}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Create Assignment Dialog */}
      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogTrigger asChild>
          <Button className="w-full md:w-auto">
            <UserPlus className="h-4 w-4 mr-2" />
            Assign Counsellor to Student
          </Button>
        </DialogTrigger>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Assign Counsellor to Student</DialogTitle>
            <DialogDescription>
              Select a counsellor and student to create a new assignment.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="counsellor">Counsellor</Label>
              <Popover open={openCounsellor} onOpenChange={setOpenCounsellor}>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    role="combobox"
                    aria-expanded={openCounsellor}
                    className="w-full justify-between"
                  >
                    {selectedCounsellor
                      ? counsellors.find((c) => c.id === selectedCounsellor)
                          ?.first_name +
                        " " +
                        counsellors.find((c) => c.id === selectedCounsellor)
                          ?.last_name
                      : "Select counsellor..."}
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent
                  className="w-(--radix-popover-trigger-width) p-0"
                  align="start"
                >
                  <Command>
                    <CommandInput placeholder="Search counsellor..." />
                    <CommandEmpty>No counsellor found.</CommandEmpty>
                    <CommandList>
                      <CommandGroup>
                        {counsellors.map((counsellor) => (
                          <CommandItem
                            key={counsellor.id}
                            value={counsellor.id}
                            onSelect={(currentValue) => {
                              setSelectedCounsellor(
                                currentValue === selectedCounsellor
                                  ? ""
                                  : currentValue
                              );
                              setOpenCounsellor(false);
                            }}
                          >
                            <Check
                              className={cn(
                                "mr-2 h-4 w-4",
                                selectedCounsellor === counsellor.id
                                  ? "opacity-100"
                                  : "opacity-0"
                              )}
                            />
                            {counsellor.first_name} {counsellor.last_name} (
                            {counsellor.email})
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="student">Student</Label>
              <Popover open={openStudent} onOpenChange={setOpenStudent}>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    role="combobox"
                    aria-expanded={openStudent}
                    className="w-full justify-between"
                  >
                    {selectedStudent
                      ? unassignedStudents.find((s) => s.id === selectedStudent)
                          ?.first_name +
                        " " +
                        unassignedStudents.find((s) => s.id === selectedStudent)
                          ?.last_name
                      : "Select student..."}
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent
                  className="w-(--radix-popover-trigger-width) p-0"
                  align="start"
                >
                  <Command>
                    <CommandInput placeholder="Search student..." />
                    <CommandEmpty>No student found.</CommandEmpty>
                    <CommandList>
                      <CommandGroup>
                        {unassignedStudents.map((student) => (
                          <CommandItem
                            key={student.id}
                            value={student.id}
                            onSelect={(currentValue) => {
                              setSelectedStudent(
                                currentValue === selectedStudent
                                  ? ""
                                  : currentValue
                              );
                              setOpenStudent(false);
                            }}
                          >
                            <Check
                              className={cn(
                                "mr-2 h-4 w-4",
                                selectedStudent === student.id
                                  ? "opacity-100"
                                  : "opacity-0"
                              )}
                            />
                            {student.first_name} {student.last_name} (
                            {student.email})
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => setIsCreateDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button onClick={handleCreateAssignment} disabled={isLoading}>
              {isLoading ? "Creating..." : "Create Assignment"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Reassign Counsellor Dialog */}
      <Dialog
        open={isReassignDialogOpen}
        onOpenChange={setIsReassignDialogOpen}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reassign Counsellor</DialogTitle>
            <DialogDescription>
              Reassign a new counsellor to{" "}
              {assignmentToReassign?.student?.first_name}{" "}
              {assignmentToReassign?.student?.last_name}.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <Label htmlFor="counsellor">New Counsellor</Label>
            <Popover
              open={openNewCounsellor}
              onOpenChange={setOpenNewCounsellor}
            >
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  role="combobox"
                  aria-expanded={openNewCounsellor}
                  className="w-full justify-between"
                >
                  {newCounsellorId
                    ? counsellors.find((c) => c.id === newCounsellorId)
                        ?.first_name +
                      " " +
                      counsellors.find((c) => c.id === newCounsellorId)
                        ?.last_name
                    : "Select new counsellor..."}
                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent
                className="w-(--radix-popover-trigger-width) p-0"
                align="start"
              >
                <Command>
                  <CommandInput placeholder="Search counsellor..." />
                  <CommandEmpty>No counsellor found.</CommandEmpty>
                  <CommandList>
                    <CommandGroup>
                      {counsellors
                        .filter(
                          (c) => c.id !== assignmentToReassign?.counselor_id
                        )
                        .map((counsellor) => (
                          <CommandItem
                            key={counsellor.id}
                            value={counsellor.id}
                            onSelect={(currentValue) => {
                              setNewCounsellorId(
                                currentValue === newCounsellorId
                                  ? ""
                                  : currentValue
                              );
                              setOpenNewCounsellor(false);
                            }}
                          >
                            <Check
                              className={cn(
                                "mr-2 h-4 w-4",
                                newCounsellorId === counsellor.id
                                  ? "opacity-100"
                                  : "opacity-0"
                              )}
                            />
                            {counsellor.first_name} {counsellor.last_name} (
                            {counsellor.email})
                          </CommandItem>
                        ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </div>
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => setIsReassignDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button onClick={handleUpdateAssignment} disabled={isLoading}>
              {isLoading ? "Reassigning..." : "Reassign"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Assignments Table */}
      {serverPagination ? (
        <ServerPaginatedTable
          data={assignments}
          pagination={serverPagination}
          isLoading={isLoading}
          title="Current Assignments"
          description="View and manage existing counsellor-student assignments."
          headers={["Student", "Counsellor", "Actions"]}
          emptyMessage="No assignments found."
        >
          {assignments.map((assignment) => (
            <TableRow key={assignment.id}>
              <TableCell>
                <div className="font-medium">
                  {assignment.student?.first_name ||
                    students.find(
                      (student) => student.id === assignment.student_id
                    )?.first_name}{" "}
                  {assignment.student?.last_name ||
                    students.find(
                      (student) => student.id === assignment.student_id
                    )?.last_name}
                </div>
                <div className="text-sm text-muted-foreground">
                  {assignment.student?.email ||
                    students.find(
                      (student) => student.id === assignment.student_id
                    )?.email}
                </div>
              </TableCell>
              <TableCell>
                <div className="font-medium">
                  {assignment.counselor?.first_name ||
                    counsellors.find(
                      (counsellor) => counsellor.id === assignment.counselor_id
                    )?.first_name}{" "}
                  {assignment.counselor?.last_name ||
                    counsellors.find(
                      (counsellor) => counsellor.id === assignment.counselor_id
                    )?.last_name}
                </div>
                <div className="text-sm text-muted-foreground">
                  {assignment.counselor?.email ||
                    counsellors.find(
                      (counsellor) => counsellor.id === assignment.counselor_id
                    )?.email}
                </div>
              </TableCell>
              <TableCell className="text-right">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" className="h-8 w-8 p-0">
                      <span className="sr-only">Open menu</span>
                      <MoreHorizontal className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuLabel>Actions</DropdownMenuLabel>
                    <DropdownMenuItem
                      onClick={() => handleReassign(assignment)}
                    >
                      Reassign Counsellor
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => confirmDelete(assignment)}
                      className="text-red-600 focus:text-red-600"
                    >
                      Remove
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </TableCell>
            </TableRow>
          ))}
        </ServerPaginatedTable>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Current Assignments</CardTitle>
            <CardDescription>
              View and manage existing counsellor-student assignments.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Student</TableHead>
                    <TableHead>Counsellor</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {assignments.length > 0 ? (
                    assignments.map((assignment) => (
                      <TableRow key={assignment.id}>
                        <TableCell>
                          <div className="font-medium">
                            {assignment.student?.first_name ||
                              students.find(
                                (student) =>
                                  student.id === assignment.student_id
                              )?.first_name}{" "}
                            {assignment.student?.last_name ||
                              students.find(
                                (student) =>
                                  student.id === assignment.student_id
                              )?.last_name}
                          </div>
                          <div className="text-sm text-muted-foreground">
                            {assignment.student?.email ||
                              students.find(
                                (student) =>
                                  student.id === assignment.student_id
                              )?.email}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="font-medium">
                            {assignment.counselor?.first_name ||
                              counsellors.find(
                                (counsellor) =>
                                  counsellor.id === assignment.counselor_id
                              )?.first_name}{" "}
                            {assignment.counselor?.last_name ||
                              counsellors.find(
                                (counsellor) =>
                                  counsellor.id === assignment.counselor_id
                              )?.last_name}
                          </div>
                          <div className="text-sm text-muted-foreground">
                            {assignment.counselor?.email ||
                              counsellors.find(
                                (counsellor) =>
                                  counsellor.id === assignment.counselor_id
                              )?.email}
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" className="h-8 w-8 p-0">
                                <span className="sr-only">Open menu</span>
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuLabel>Actions</DropdownMenuLabel>
                              <DropdownMenuItem
                                onClick={() => handleReassign(assignment)}
                              >
                                Reassign Counsellor
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => confirmDelete(assignment)}
                                className="text-red-600 focus:text-red-600"
                              >
                                Remove
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={3} className="h-24 text-center">
                        No assignments found.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={!!assignmentToDelete}
        onOpenChange={(open) => !open && setAssignmentToDelete(null)}
      >
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Confirm Assignment Removal</DialogTitle>
            <DialogDescription>
              Are you sure you want to remove this assignment? This action
              cannot be undone.
            </DialogDescription>
          </DialogHeader>
          {assignmentToDelete && (
            <div className="py-4">
              <div className="space-y-2">
                <div className="flex items-center space-x-2">
                  <Badge variant="secondary">Counsellor</Badge>
                  <span className="font-medium">
                    {assignmentToDelete.counselor?.first_name ||
                      counsellors.find(
                        (counsellor) =>
                          counsellor.id === assignmentToDelete.counselor_id
                      )?.first_name}{" "}
                    {assignmentToDelete.counselor?.last_name ||
                      counsellors.find(
                        (counsellor) =>
                          counsellor.id === assignmentToDelete.counselor_id
                      )?.last_name}
                  </span>
                </div>
                <div className="flex items-center space-x-2">
                  <Badge variant="outline">Student</Badge>
                  <span className="text-sm text-muted-foreground">
                    {assignmentToDelete.student?.first_name ||
                      students.find(
                        (student) =>
                          student.id === assignmentToDelete.student_id
                      )?.first_name}{" "}
                    {assignmentToDelete.student?.last_name ||
                      students.find(
                        (student) =>
                          student.id === assignmentToDelete.student_id
                      )?.last_name}
                  </span>
                </div>
              </div>
            </div>
          )}
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => setAssignmentToDelete(null)}
              disabled={isLoading}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() =>
                assignmentToDelete &&
                handleDeleteAssignment(assignmentToDelete.id)
              }
              disabled={isLoading}
            >
              {isLoading ? "Removing..." : "Remove Assignment"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
