"use client";

import { useState, useEffect } from "react";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
  Plus,
  Search,
  Key,
  UserMinus,
  Users,
  Loader2,
} from "lucide-react";
import toast from "react-hot-toast";
import { getErrorMessage } from "@/types/better-auth";

interface User {
  id: string;
  email: string;
  name: string | null;
  firstName?: string | null;
  lastName?: string | null;
  banned: boolean | null;
  createdAt: Date;
}

const PAGE_SIZE = 10;

export default function AdminManagementClient() {
  const [users, setUsers] = useState<User[]>([]);
  const [totalUsers, setTotalUsers] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSearching, setIsSearching] = useState(false);

  // Dialog states
  const [createUserOpen, setCreateUserOpen] = useState(false);
  const [setPasswordOpen, setSetPasswordOpen] = useState(false);
  const [removeUserOpen, setRemoveUserOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);

  // Form states
  const [newUserEmail, setNewUserEmail] = useState("");
  const [newUserPassword, setNewUserPassword] = useState("");
  const [newUserFirstName, setNewUserFirstName] = useState("");
  const [newUserLastName, setNewUserLastName] = useState("");
  const [newPassword, setNewPassword] = useState("");

  // Loading states
  const [isCreating, setIsCreating] = useState(false);
  const [isSettingPassword, setIsSettingPassword] = useState(false);
  const [isRemoving, setIsRemoving] = useState(false);
  const [isImpersonating, setIsImpersonating] = useState(false);

  const fetchUsers = async (page: number, search?: string) => {
    try {
      setIsSearching(!!search);
      const offset = (page - 1) * PAGE_SIZE;

      const response = await authClient.admin.listUsers({
        query: {
          limit: PAGE_SIZE,
          offset,
          ...(search && {
            searchValue: search,
            searchField: "email" as const,
            searchOperator: "contains" as const,
          }),
        },
      });

      if (response.data) {
        setUsers(response.data.users as User[]);
        setTotalUsers(response.data.total);
      }
    } catch (error) {
      console.error("Failed to fetch users:", error);
      toast.error("Failed to fetch users");
    } finally {
      setIsLoading(false);
      setIsSearching(false);
    }
  };

  useEffect(() => {
    fetchUsers(currentPage, searchQuery);
  }, [currentPage]);

  useEffect(() => {
    const debounce = setTimeout(() => {
      setCurrentPage(1);
      fetchUsers(1, searchQuery);
    }, 300);

    return () => clearTimeout(debounce);
  }, [searchQuery]);

  const totalPages = Math.ceil(totalUsers / PAGE_SIZE);

  const handleCreateUser = async () => {
    if (!newUserEmail || !newUserPassword) {
      toast.error("Please fill in email and password");
      return;
    }

    setIsCreating(true);
    // Store values locally and clear state immediately for security
    const email = newUserEmail;
    const password = newUserPassword;
    const firstName = newUserFirstName;
    const lastName = newUserLastName;
    
    // Clear password from state immediately after capturing
    setNewUserPassword("");
    
    try {
      const fullName = [firstName, lastName].filter(Boolean).join(" ") || email.split("@")[0];
      
      const result = await authClient.admin.createUser({
        email,
        password,
        name: fullName,
        data: {
          firstName: firstName || null,
          lastName: lastName || null,
        },
      });

      if (result.error) {
        toast.error(result.error.message || "Failed to create user");
        return;
      }

      toast.success("User created successfully");
      setCreateUserOpen(false);
      resetCreateUserForm();
      fetchUsers(currentPage, searchQuery);
    } catch (error: unknown) {
      toast.error(getErrorMessage(error) || "Failed to create user");
    } finally {
      setIsCreating(false);
    }
  };

  const handleSetPassword = async () => {
    if (!selectedUser || !newPassword) {
      toast.error("Please enter a new password");
      return;
    }

    setIsSettingPassword(true);
    // Store values locally and clear state immediately for security
    const userId = selectedUser.id;
    const password = newPassword;
    
    // Clear password from state immediately after capturing
    setNewPassword("");
    
    try {
      const result = await authClient.admin.setUserPassword({
        userId,
        newPassword: password,
      });

      if (result.error) {
        toast.error(result.error.message || "Failed to set password");
        return;
      }

      toast.success("Password updated successfully");
      setSetPasswordOpen(false);
    } catch (error: unknown) {
      toast.error(getErrorMessage(error) || "Failed to set password");
    } finally {
      setIsSettingPassword(false);
    }
  };

  const handleImpersonateUser = async (user: User) => {
    setIsImpersonating(true);
    try {
      const result = await authClient.admin.impersonateUser({
        userId: user.id,
      });

      if (result.error) {
        toast.error(result.error.message || "Failed to impersonate user");
        return;
      }

      const displayName = getUserDisplayName(user);
      toast.success(`Now impersonating ${displayName}`);
      // Reload the page to reflect the impersonation
      window.location.href = "/";
    } catch (error: unknown) {
      toast.error(getErrorMessage(error) || "Failed to impersonate user");
    } finally {
      setIsImpersonating(false);
    }
  };

  const handleRemoveUser = async () => {
    if (!selectedUser) return;

    setIsRemoving(true);
    try {
      const result = await authClient.admin.removeUser({
        userId: selectedUser.id,
      });

      if (result.error) {
        toast.error(result.error.message || "Failed to remove user");
        return;
      }

      toast.success("User removed successfully");
      setRemoveUserOpen(false);
      setSelectedUser(null);
      fetchUsers(currentPage, searchQuery);
    } catch (error: unknown) {
      toast.error(getErrorMessage(error) || "Failed to remove user");
    } finally {
      setIsRemoving(false);
    }
  };

  const resetCreateUserForm = () => {
    setNewUserEmail("");
    setNewUserPassword("");
    setNewUserFirstName("");
    setNewUserLastName("");
  };

  const openSetPasswordDialog = (user: User) => {
    setSelectedUser(user);
    setNewPassword("");
    setSetPasswordOpen(true);
  };

  const openRemoveUserDialog = (user: User) => {
    setSelectedUser(user);
    setRemoveUserOpen(true);
  };

  const getUserDisplayName = (user: User) => {
    const fullName = [user.firstName, user.lastName].filter(Boolean).join(" ");
    return fullName || user.name || user.email;
  };

  if (isLoading) {
    return (
      <div className="flex-1 flex flex-col gap-4 p-4 min-h-0">
        <div className="flex justify-between items-center shrink-0">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-10 w-32" />
        </div>
        <Skeleton className="h-10 w-64 shrink-0" />
        <div className="flex-1 min-h-0 border rounded-lg overflow-hidden">
          <div className="p-4 space-y-4 overflow-auto h-full">
            {[...Array(5)].map((_, i) => (
              <Skeleton key={i} className="h-16 w-full" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col gap-4 p-4 min-h-0">
      {/* Header */}
      <div className="flex justify-between items-center shrink-0">
        <div className="flex items-center gap-2">
          <Users className="h-6 w-6" />
          <h1 className="text-2xl font-bold">Admin Management</h1>
        </div>
        {/* <Dialog open={createUserOpen} onOpenChange={setCreateUserOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              Create User
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create New User</DialogTitle>
              <DialogDescription>
                Create a new user account with the specified details.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="firstName">First Name</Label>
                  <Input
                    id="firstName"
                    placeholder="John"
                    value={newUserFirstName}
                    onChange={(e) => setNewUserFirstName(e.target.value)}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="lastName">Last Name</Label>
                  <Input
                    id="lastName"
                    placeholder="Doe"
                    value={newUserLastName}
                    onChange={(e) => setNewUserLastName(e.target.value)}
                  />
                </div>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="email">Email *</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="user@example.com"
                  value={newUserEmail}
                  onChange={(e) => setNewUserEmail(e.target.value)}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="password">Password *</Label>
                <Input
                  id="password"
                  type="password"
                  placeholder="Enter password"
                  value={newUserPassword}
                  onChange={(e) => setNewUserPassword(e.target.value)}
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setCreateUserOpen(false)}
              >
                Cancel
              </Button>
              <Button onClick={handleCreateUser} disabled={isCreating}>
                {isCreating && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Create User
              </Button>\
            </DialogFooter>
          </DialogContent>
        </Dialog> */}
      </div>

      {/* Search */}
      <div className="flex gap-4 shrink-0">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by email..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
        {isSearching && (
          <div className="flex items-center gap-2 text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span className="text-sm">Searching...</span>
          </div>
        )}
      </div>

      {/* Users Table */}
      <div className="flex-1 min-h-0 border rounded-lg overflow-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Created</TableHead>
              <TableHead className="w-[70px]">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={5}
                  className="h-24 text-center text-muted-foreground"
                >
                  No users found
                </TableCell>
              </TableRow>
            ) : (
              users.map((user) => (
                <TableRow key={user.id}>
                  <TableCell className="font-medium">
                    {[user.firstName, user.lastName].filter(Boolean).join(" ") || user.name || "—"}
                  </TableCell>
                  <TableCell>{user.email}</TableCell>
                  <TableCell>
                    {user.banned ? (
                      <Badge variant="destructive">Banned</Badge>
                    ) : (
                      <Badge variant="outline">Active</Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    {new Date(user.createdAt).toLocaleDateString()}
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          onClick={() => openSetPasswordDialog(user)}
                        >
                          <Key className="h-4 w-4 mr-2" />
                          Set Password
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => handleImpersonateUser(user)}
                          disabled={isImpersonating}
                        >
                          <Users className="h-4 w-4 mr-2" />
                          Impersonate
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          onClick={() => openRemoveUserDialog(user)}
                          className="text-destructive focus:text-destructive"
                        >
                          <UserMinus className="h-4 w-4 mr-2" />
                          Remove User
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between shrink-0">
        <p className="text-sm text-muted-foreground">
          Showing {users.length} of {totalUsers} users
        </p>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            disabled={currentPage === 1}
          >
            <ChevronLeft className="h-4 w-4" />
            Previous
          </Button>
          <span className="text-sm">
            Page {currentPage} of {totalPages || 1}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            disabled={currentPage >= totalPages}
          >
            Next
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Set Password Dialog */}
      <Dialog open={setPasswordOpen} onOpenChange={setSetPasswordOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Set User Password</DialogTitle>
            <DialogDescription>
              Set a new password for {selectedUser && getUserDisplayName(selectedUser)}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="newPassword">New Password</Label>
              <Input
                id="newPassword"
                type="password"
                placeholder="Enter new password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setSetPasswordOpen(false)}
            >
              Cancel
            </Button>
            <Button onClick={handleSetPassword} disabled={isSettingPassword}>
              {isSettingPassword && (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              )}
              Update Password
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Remove User Confirmation Dialog */}
      <AlertDialog open={removeUserOpen} onOpenChange={setRemoveUserOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete the
              user account for{" "}
              <span className="font-semibold">
                {selectedUser && getUserDisplayName(selectedUser)}
              </span>
              .
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleRemoveUser}
              disabled={isRemoving}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isRemoving && (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              )}
              Remove User
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
