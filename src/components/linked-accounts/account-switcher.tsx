"use client";

import { useState, useEffect } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { useLinkedAccount } from "@/contexts/linked-account-context";
import { getAccessibleStudents } from "@/lib/actions/linked-accounts";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Users } from "lucide-react";

interface Student {
  id: string;
  name: string;
  email: string;
  image: string | null;
}

export function AccountSwitcher() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { selectedStudentId, setSelectedStudentId } = useLinkedAccount();
  const [students, setStudents] = useState<Student[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchStudents = async () => {
      setIsLoading(true);
      const result = await getAccessibleStudents();
      setIsLoading(false);

      if (!result.success || !("data" in result)) {
        return;
      }

      const studentsData = result.data;
      setStudents(studentsData);

      // Check URL for studentId first
      const urlStudentId = searchParams.get("studentId");

      if (
        urlStudentId &&
        studentsData.some((s: Student) => s.id === urlStudentId)
      ) {
        // Use student ID from URL
        setSelectedStudentId(urlStudentId);
      } else if (studentsData.length > 0) {
        // Auto-select first student only in context, don't update URL
        // Let the page handle redirects
        const firstStudentId = studentsData[0].id;
        setSelectedStudentId(firstStudentId);
      }
    };

    fetchStudents();
  }, [searchParams]);

  if (isLoading) {
    return (
      <div className="px-3 py-2">
        <div className="h-10 bg-muted animate-pulse rounded-md"></div>
      </div>
    );
  }

  if (students.length === 0) {
    return (
      <div className="px-3 py-2 text-sm text-muted-foreground">
        No accessible students
      </div>
    );
  }

  const selectedStudent = students.find((s) => s.id === selectedStudentId);

  const handleStudentChange = (studentId: string) => {
    setSelectedStudentId(studentId);

    // Update URL with new studentId
    const params = new URLSearchParams(searchParams.toString());
    params.set("studentId", studentId);

    // Use replace to update URL and refresh to force server component re-render
    router.replace(`${pathname}?${params.toString()}`);
    router.refresh();
  };

  return (
    <div className="px-3 py-2">
      <p className="text-xs text-muted-foreground mb-2 px-2">Viewing as</p>
      <Select
        value={selectedStudentId || undefined}
        onValueChange={handleStudentChange}
      >
        <SelectTrigger className="w-full">
          <SelectValue>
            {selectedStudent ? (
              <div className="flex items-center gap-2">
                <Avatar className="h-6 w-6">
                  <AvatarImage src={selectedStudent.image || undefined} />
                  <AvatarFallback className="text-xs">
                    {selectedStudent.name
                      .split(" ")
                      .map((n) => n[0])
                      .join("")
                      .toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <span className="truncate">{selectedStudent.name}</span>
              </div>
            ) : (
              <span className="text-muted-foreground">Select a student</span>
            )}
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          {students.map((student) => (
            <SelectItem key={student.id} value={student.id}>
              <div className="flex items-center gap-2">
                <Avatar className="h-6 w-6">
                  <AvatarImage src={student.image || undefined} />
                  <AvatarFallback className="text-xs">
                    {student.name
                      .split(" ")
                      .map((n) => n[0])
                      .join("")
                      .toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div className="flex flex-col">
                  <span className="font-medium">{student.name}</span>
                  <span className="text-xs text-muted-foreground">
                    {student.email}
                  </span>
                </div>
              </div>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
