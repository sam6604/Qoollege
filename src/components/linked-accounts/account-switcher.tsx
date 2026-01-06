"use client";

import { useState, useEffect } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { useLinkedAccount } from "@/contexts/linked-account-context";
import { getAccessibleStudents } from "@/lib/actions/linked-accounts";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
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
import { Check, ChevronsUpDown } from "lucide-react";
import { cn } from "@/lib/utils";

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

export function AccountSwitcher({
  hasStudentRole = false,
  currentUser,
}: AccountSwitcherProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { selectedStudentId, setSelectedStudentId } = useLinkedAccount();
  const [students, setStudents] = useState<Student[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [open, setOpen] = useState(false);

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
        const isValidLinkedStudent = studentsData.some(
          (s: Student) => s.id === urlStudentId
        );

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
  // Filter out duplicates (in case user appears in both)
  const accounts: Student[] = [];

  if (hasStudentRole && currentUser) {
    accounts.push(currentUser);
  }

  // Add students that aren't already in the list (avoid duplicates)
  students.forEach((student) => {
    if (!accounts.some((acc) => acc.id === student.id)) {
      accounts.push(student);
    }
  });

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
    setOpen(false);

    // Update URL with new studentId
    const params = new URLSearchParams(searchParams.toString());

    // If viewing as self (and user has STUDENT role), remove studentId from URL
    if (hasStudentRole && currentUser && studentId === currentUser.id) {
      params.delete("studentId");
    } else {
      params.set("studentId", studentId);
    }

    // Use replace to update URL and refresh to force server component re-render
    const newUrl = params.toString()
      ? `${pathname}?${params.toString()}`
      : pathname;
    router.replace(newUrl);
    router.refresh();
  };

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  return (
    <div className="px-3 py-2">
      <p className="text-xs text-muted-foreground mb-2 px-2">Viewing as</p>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            role="combobox"
            aria-expanded={open}
            className="w-full justify-between h-auto py-2"
          >
            {selectedAccount ? (
              <div className="flex items-center gap-2 min-w-0">
                <Avatar className="h-6 w-6 shrink-0">
                  <AvatarImage src={selectedAccount.image || undefined} />
                  <AvatarFallback className="text-xs">
                    {getInitials(selectedAccount.name)}
                  </AvatarFallback>
                </Avatar>
                <span className="truncate">
                  {selectedAccount.name}
                  {hasStudentRole &&
                  currentUser &&
                  selectedAccount.id === currentUser.id
                    ? " (You)"
                    : ""}
                </span>
              </div>
            ) : (
              <span className="text-muted-foreground">Select an account</span>
            )}
            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent
          className="w-[--radix-popover-trigger-width] p-0 z-100"
          align="start"
        >
          <Command>
            <CommandInput placeholder="Search accounts..." />
            <CommandList>
              <CommandEmpty>No accounts found.</CommandEmpty>
              <CommandGroup>
                {accounts.map((account) => {
                  const isYou =
                    hasStudentRole &&
                    currentUser &&
                    account.id === currentUser.id;
                  const displayName = isYou
                    ? `${account.name} (You)`
                    : account.name;

                  return (
                    <CommandItem
                      key={account.id}
                      value={`${account.name} ${account.email}`}
                      onSelect={() => handleStudentChange(account.id)}
                      className="cursor-pointer"
                    >
                      <div className="flex items-center gap-2 flex-1 min-w-0">
                        <Avatar className="h-6 w-6 shrink-0">
                          <AvatarImage src={account.image || undefined} />
                          <AvatarFallback className="text-xs">
                            {getInitials(account.name)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex flex-col min-w-0">
                          <span className="font-medium truncate">
                            {displayName}
                          </span>
                          <span className="text-xs text-muted-foreground truncate">
                            {account.email}
                          </span>
                        </div>
                      </div>
                      <Check
                        className={cn(
                          "ml-2 h-4 w-4 shrink-0",
                          selectedStudentId === account.id
                            ? "opacity-100"
                            : "opacity-0"
                        )}
                      />
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  );
}
