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

interface AccountSwitcherProps {
  hasStudentRole?: boolean;
  currentUser?: {
    id: string;
    name: string;
    email: string;
    image: string | null;
  };
}

export function AccountSwitcher({ hasStudentRole = false, currentUser }: AccountSwitcherProps) {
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

      if (urlStudentId) {
        // Check if urlStudentId is the current user or a linked student
        const isCurrentUser = currentUser && urlStudentId === currentUser.id;
        const isValidLinkedStudent = studentsData.some((s: Student) => s.id === urlStudentId);
        
        if (isCurrentUser || isValidLinkedStudent) {
          setSelectedStudentId(urlStudentId);
        } else if (hasStudentRole && currentUser) {
          // Default to viewing as self for users with STUDENT role
          setSelectedStudentId(currentUser.id);
        } else if (studentsData.length > 0) {
          // Default to first linked student for LINKED-only users
          setSelectedStudentId(studentsData[0].id);
        }
      } else if (hasStudentRole && currentUser) {
        // No studentId in URL - default to viewing as self for users with STUDENT role
        setSelectedStudentId(currentUser.id);
      } else if (studentsData.length > 0) {
        // Default to first linked student for LINKED-only users
        const firstStudentId = studentsData[0].id;
        setSelectedStudentId(firstStudentId);
      }
    };

    fetchStudents();
  }, [searchParams, hasStudentRole, currentUser]);

  if (isLoading) {
    return (
      <div className="px-3 py-2">
        <div className="h-10 bg-muted animate-pulse rounded-md"></div>
      </div>
    );
  }

  // Build accounts list: current user (if has STUDENT role) + linked students
  const accounts: Student[] = [];
  
  if (hasStudentRole && currentUser) {
    accounts.push(currentUser);
  }
  
  accounts.push(...students);

  if (accounts.length === 0) {
    return (
      <div className="px-3 py-2 text-sm text-muted-foreground">
        No accessible accounts
      </div>
    );
  }

  const selectedAccount = accounts.find((s) => s.id === selectedStudentId);

  const handleStudentChange = (studentId: string) => {
    setSelectedStudentId(studentId);

    // Update URL with new studentId
    const params = new URLSearchParams(searchParams.toString());
    
    // If viewing as self (and user has STUDENT role), remove studentId from URL
    if (hasStudentRole && currentUser && studentId === currentUser.id) {
      params.delete("studentId");
    } else {
      params.set("studentId", studentId);
    }

    // Use replace to update URL and refresh to force server component re-render
    const newUrl = params.toString() ? `${pathname}?${params.toString()}` : pathname;
    router.replace(newUrl);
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
            {selectedAccount ? (
              <div className="flex items-center gap-2">
                <Avatar className="h-6 w-6">
                  <AvatarImage src={selectedAccount.image || undefined} />
                  <AvatarFallback className="text-xs">
                    {selectedAccount.name
                      .split(" ")
                      .map((n) => n[0])
                      .join("")
                      .toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <span className="truncate">
                  {selectedAccount.name}
                  {hasStudentRole && currentUser && selectedAccount.id === currentUser.id ? " (You)" : ""}
                </span>
              </div>
            ) : (
              <span className="text-muted-foreground">Select an account</span>
            )}
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          {accounts.map((account) => (
            <SelectItem key={account.id} value={account.id}>
              <div className="flex items-center gap-2">
                <Avatar className="h-6 w-6">
                  <AvatarImage src={account.image || undefined} />
                  <AvatarFallback className="text-xs">
                    {account.name
                      .split(" ")
                      .map((n) => n[0])
                      .join("")
                      .toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div className="flex flex-col">
                  <span className="font-medium">
                    {account.name}
                    {hasStudentRole && currentUser && account.id === currentUser.id ? " (You)" : ""}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {account.email}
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
