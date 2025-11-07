// client component to manage interests in the admin panel
"use client";

import { useState, useMemo, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Pencil, Plus, Trash2, Save, X, Search } from "lucide-react";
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
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  TooltipProvider,
} from "@/components/ui/tooltip";
import { toast } from "react-hot-toast";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  createInterest,
  updateInterest,
  deleteInterest,
  type Interest,
} from "@/lib/actions/admin/interests";

// Validation constants (must match server-side constants)
const MIN_INTEREST_NAME_LENGTH = 2;
const MAX_INTEREST_NAME_LENGTH = 255;

interface InterestsListClientProps {
  initialInterests: Interest[];
}

export default function InterestsListClient({
  initialInterests,
}: InterestsListClientProps) {
  // Maintain local state synced with initialInterests to avoid redundant re-renders
  const [interests, setInterests] = useState<Interest[]>(initialInterests);
  
  // Sync local state when initialInterests changes (e.g., from server refresh)
  useEffect(() => {
    setInterests(initialInterests);
  }, [initialInterests]);

  const [newInterestName, setNewInterestName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [showAddForm, setShowAddForm] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [interestToDelete, setInterestToDelete] = useState<Interest | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = newInterestName.trim();
    if (!trimmedName) return;
    
    if (trimmedName.length < MIN_INTEREST_NAME_LENGTH) {
      toast.error(`Interest name must be at least ${MIN_INTEREST_NAME_LENGTH} characters long`);
      return;
    }
    if (trimmedName.length > MAX_INTEREST_NAME_LENGTH) {
      toast.error(`Interest name must be no more than ${MAX_INTEREST_NAME_LENGTH} characters long`);
      return;
    }

    setIsCreating(true);
    const result = await createInterest(trimmedName);

    if (result.error || !result.data) {
      toast.error(result.error?.message || "Failed to create interest");
      setIsCreating(false);
      return;
    }

    // Optimistically update local state instead of full page refresh
    setInterests((prev) => [...prev, result.data!].sort((a, b) => a.name.localeCompare(b.name)));
    toast.success("Interest created successfully");
    setNewInterestName("");
    setShowAddForm(false);
    setIsCreating(false);
  };

  const handleEditStart = (interest: Interest) => {
    setEditingId(interest.id);
    setEditingName(interest.name);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingId) return;
    
    const trimmedName = editingName.trim();
    if (!trimmedName) return;
    
    if (trimmedName.length < MIN_INTEREST_NAME_LENGTH) {
      toast.error(`Interest name must be at least ${MIN_INTEREST_NAME_LENGTH} characters long`);
      return;
    }
    if (trimmedName.length > MAX_INTEREST_NAME_LENGTH) {
      toast.error(`Interest name must be no more than ${MAX_INTEREST_NAME_LENGTH} characters long`);
      return;
    }

    setIsUpdating(true);
    const result = await updateInterest(editingId, trimmedName);

    if (result.error || !result.data) {
      toast.error(result.error?.message || "Failed to update interest");
      setIsUpdating(false);
      return;
    }

    // Optimistically update local state instead of full page refresh
    setInterests((prev) =>
      prev
        .map((interest) => (interest.id === editingId ? result.data! : interest))
        .sort((a, b) => a.name.localeCompare(b.name))
    );
    toast.success("Interest updated successfully");
    setEditingId(null);
    setEditingName("");
    setIsUpdating(false);
  };

  const handleEditCancel = () => {
    setEditingId(null);
    setEditingName("");
  };

  const handleDeleteClick = (interest: Interest) => {
    setInterestToDelete(interest);
    setDeleteConfirmOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!interestToDelete) return;

    setIsDeleting(true);
    const result = await deleteInterest(interestToDelete.id);

    if (result.error) {
      toast.error(result.error?.message || "Failed to delete interest");
      setIsDeleting(false);
      return;
    }

    // Optimistically update local state instead of full page refresh
    setInterests((prev) => prev.filter((interest) => interest.id !== interestToDelete.id));
    toast.success("Interest deleted successfully");
    setDeleteConfirmOpen(false);
    setInterestToDelete(null);
    setIsDeleting(false);
  };

  // Filter interests based on search query
  // Use local interests state to avoid redundant re-renders
  const filteredInterests = useMemo(() => {
    if (!searchQuery.trim()) {
      return interests;
    }
    return interests.filter((interest) =>
      interest.name.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [searchQuery, interests]);

  return (
    <TooltipProvider>
      <div className="p-6 max-w-4xl mx-auto">
        <div className="mb-6">
          <h1 className="text-2xl font-bold mb-2">Interests Management</h1>
          <p className="text-muted-foreground">
            Manage the standardized list of non-academic, non-sports interests used
            throughout the platform.
          </p>
        </div>

        {/* Add New Interest */}
        <Card className="mb-6">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg">Add New Interest</CardTitle>
              <Button
                size="sm"
                onClick={() => setShowAddForm(!showAddForm)}
                variant={showAddForm ? "outline" : "default"}
              >
                {showAddForm ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                {showAddForm ? "Cancel" : "Add Interest"}
              </Button>
            </div>
          </CardHeader>
          {showAddForm && (
            <CardContent>
              <form onSubmit={handleCreateSubmit} className="space-y-4">
                <div>
                  <Label htmlFor="new-interest">Interest Name</Label>
                  <Input
                    id="new-interest"
                    value={newInterestName}
                    onChange={(e) => setNewInterestName(e.target.value)}
                    placeholder="e.g., Theater & Drama"
                    className="mt-1"
                    maxLength={MAX_INTEREST_NAME_LENGTH}
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    {newInterestName.length}/{MAX_INTEREST_NAME_LENGTH} characters
                    {newInterestName.trim().length < MIN_INTEREST_NAME_LENGTH && newInterestName.trim().length > 0 && (
                      <span className="text-destructive"> (minimum {MIN_INTEREST_NAME_LENGTH} characters)</span>
                    )}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button
                    type="submit"
                    disabled={!newInterestName.trim() || isCreating}
                  >
                    {isCreating ? "Adding..." : "Add Interest"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setShowAddForm(false);
                      setNewInterestName("");
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            </CardContent>
          )}
        </Card>

        {/* Search */}
        <Card className="mb-6">
          <CardContent className="pt-6">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
              <Input
                placeholder="Search interests..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 pr-10"
              />
              {searchQuery && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-1 top-1/2 transform -translate-y-1/2 h-8 w-8 p-0 hover:bg-muted"
                >
                  <X className="h-4 w-4" />
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Interests List */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">
              {searchQuery ? (
                <>
                  Search Results ({filteredInterests.length}
                  {filteredInterests.length !== interests.length &&
                    ` of ${interests.length}`})
                </>
              ) : (
                `Current Interests (${interests.length})`
              )}
            </CardTitle>
            {searchQuery && (
              <p className="text-sm text-muted-foreground">
                Showing interests matching "{searchQuery}"
              </p>
            )}
          </CardHeader>
          <CardContent>
            {interests.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <p>No interests found. Add some interests to get started.</p>
              </div>
            ) : filteredInterests.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <p>No interests match your search.</p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setSearchQuery("")}
                  className="mt-2"
                >
                  Clear search
                </Button>
              </div>
            ) : (
              <ScrollArea className="h-96">
                <div className="space-y-2">
                  {filteredInterests
                    .sort((a, b) => a.name.localeCompare(b.name))
                    .map((interest) => (
                      <div
                        key={interest.id}
                        className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/50"
                      >
                        {editingId === interest.id ? (
                          <form
                            onSubmit={handleEditSubmit}
                            className="flex-1 flex items-center gap-2"
                          >
                            <Input
                              value={editingName}
                              onChange={(e) => setEditingName(e.target.value)}
                              className="flex-1"
                              maxLength={MAX_INTEREST_NAME_LENGTH}
                            />
                            <div className="flex gap-1">
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    type="submit"
                                    size="sm"
                                    variant="outline"
                                    disabled={!editingName.trim() || isUpdating}
                                  >
                                    <Save className="h-4 w-4" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>Save changes</TooltipContent>
                              </Tooltip>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    onClick={handleEditCancel}
                                  >
                                    <X className="h-4 w-4" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>Cancel editing</TooltipContent>
                              </Tooltip>
                            </div>
                          </form>
                        ) : (
                          <>
                            <span className="font-medium">{interest.name}</span>
                            <div className="flex gap-1">
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => handleEditStart(interest)}
                                  >
                                    <Pencil className="h-4 w-4" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>Edit interest</TooltipContent>
                              </Tooltip>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => handleDeleteClick(interest)}
                                    className="text-destructive hover:text-destructive"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>Delete interest</TooltipContent>
                              </Tooltip>
                            </div>
                          </>
                        )}
                      </div>
                    ))}
                </div>
              </ScrollArea>
            )}
          </CardContent>
        </Card>

        {/* Delete Confirmation Dialog */}
        <AlertDialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Are you sure?</AlertDialogTitle>
              <AlertDialogDescription>
                This will permanently delete the interest "{interestToDelete?.name}".
                This action cannot be undone and may affect users who have selected
                this interest.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleDeleteConfirm}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                disabled={isDeleting}
              >
                {isDeleting ? "Deleting..." : "Delete"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </TooltipProvider>
  );
}


