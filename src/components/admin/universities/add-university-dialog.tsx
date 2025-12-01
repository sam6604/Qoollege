"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2, AlertTriangle } from "lucide-react";
import { toast } from "react-hot-toast";
import { createUniversity } from "@/lib/actions/admin/create-university";
import type { StateOption } from "./universities-grid-client";

interface AddUniversityDialogProps {
  isOpen: boolean;
  onClose: () => void;
  stateOptions: StateOption[];
  onSuccess: () => void;
}

export function AddUniversityDialog({
  isOpen,
  onClose,
  stateOptions,
  onSuccess,
}: AddUniversityDialogProps) {
  const [collegeName, setCollegeName] = useState("");
  const [selectedState, setSelectedState] = useState<string>("");
  const [isCheckingDuplicate, setIsCheckingDuplicate] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [showDuplicateWarning, setShowDuplicateWarning] = useState(false);
  const [duplicateInfo, setDuplicateInfo] = useState<{
    universityId: string;
    universityName: string;
    confidence: string;
    reasoning: string | null;
  } | null>(null);

  const handleClose = () => {
    if (!isCheckingDuplicate && !isCreating) {
      setCollegeName("");
      setSelectedState("");
      setShowDuplicateWarning(false);
      setDuplicateInfo(null);
      onClose();
    }
  };

  const handleSubmit = async () => {
    if (!collegeName.trim() || collegeName.trim().length < 3) {
      toast.error("College name must be at least 3 characters");
      return;
    }

    if (!selectedState) {
      toast.error("Please select a state");
      return;
    }

    setIsCheckingDuplicate(true);

    try {
      const result = await createUniversity({
        collegeName: collegeName.trim(),
        state: selectedState,
      });

      if (result.exists && result.duplicateInfo) {
        // Show duplicate warning
        setDuplicateInfo({
          universityId: result.universityId || "",
          universityName: result.universityName || "",
          confidence: result.duplicateInfo.confidence,
          reasoning: result.duplicateInfo.reasoning || null,
        });
        setShowDuplicateWarning(true);
        setIsCheckingDuplicate(false);
      } else if (result.success) {
        // Success - show summary
        const summary = result.summary;
        const summaryText = [
          `Details: ${summary?.details.updatedFields || 0} fields`,
          `Programs: ${summary?.programs.totalInserted || 0} added`,
          `Athletics: ${summary?.athletics.totalInserted || 0} added`,
          `Extracurriculars: ${summary?.extracurriculars.totalInserted || 0} added`,
        ].join(", ");

        toast.success(
          `University "${result.universityName}" created successfully!\n${summaryText}`,
          { duration: 6000 }
        );

        // Reset form and close
        setCollegeName("");
        setSelectedState("");
        setIsCheckingDuplicate(false);
        setIsCreating(false);
        onSuccess();
        onClose();
      } else {
        // Error
        toast.error(result.error || "Failed to create university");
        setIsCheckingDuplicate(false);
      }
    } catch (error) {
      console.error("Error creating university:", error);
      toast.error("An unexpected error occurred");
      setIsCheckingDuplicate(false);
    }
  };

  const handleCreateAnyway = async () => {
    setShowDuplicateWarning(false);
    setIsCreating(true);

    try {
      const result = await createUniversity({
        collegeName: collegeName.trim(),
        state: selectedState,
        overwrite: true,
      });

      if (result.success) {
        // Success - show summary
        const summary = result.summary;
        const summaryText = [
          `Details: ${summary?.details.updatedFields || 0} fields`,
          `Programs: ${summary?.programs.totalInserted || 0} added`,
          `Athletics: ${summary?.athletics.totalInserted || 0} added`,
          `Extracurriculars: ${summary?.extracurriculars.totalInserted || 0} added`,
        ].join(", ");

        toast.success(
          `University "${result.universityName}" created successfully!\n${summaryText}`,
          { duration: 6000 }
        );

        // Reset form and close
        setCollegeName("");
        setSelectedState("");
        setIsCreating(false);
        setDuplicateInfo(null);
        onSuccess();
        onClose();
      } else {
        toast.error(result.error || "Failed to create university");
        setIsCreating(false);
      }
    } catch (error) {
      console.error("Error creating university anyway:", error);
      toast.error("An unexpected error occurred");
      setIsCreating(false);
    }
  };

  const isLoading = isCheckingDuplicate || isCreating;

  return (
    <>
      <Dialog open={isOpen} onOpenChange={handleClose}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Add New University</DialogTitle>
            <DialogDescription>
              Enter the college name and state. AI will check for duplicates and
              automatically populate all university data.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="college-name">College Name</Label>
              <Input
                id="college-name"
                placeholder="e.g., Harvard University"
                value={collegeName}
                onChange={(e) => setCollegeName(e.target.value)}
                disabled={isLoading}
                minLength={3}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="state">State</Label>
              <Select
                value={selectedState}
                onValueChange={setSelectedState}
                disabled={isLoading}
              >
                <SelectTrigger id="state">
                  <SelectValue placeholder="Select a state" />
                </SelectTrigger>
                <SelectContent>
                  {stateOptions.map((state) => (
                    <SelectItem key={state.value} value={state.value}>
                      {state.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={handleClose}
              disabled={isLoading}
            >
              Cancel
            </Button>
            <Button onClick={handleSubmit} disabled={isLoading}>
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {isCheckingDuplicate
                    ? "Checking for duplicates..."
                    : "Creating..."}
                </>
              ) : (
                "Create University"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Duplicate Warning Dialog */}
      <AlertDialog open={showDuplicateWarning} onOpenChange={setShowDuplicateWarning}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-500" />
              Potential Duplicate Detected
            </AlertDialogTitle>
            <AlertDialogDescription className="space-y-3">
              <p>
                AI detected that <strong>{collegeName}</strong> in{" "}
                <strong>{selectedState}</strong> may be the same as an existing
                university:
              </p>
              <div className="bg-amber-50 border border-amber-200 rounded-md p-3">
                <p className="font-semibold text-amber-900">
                  {duplicateInfo?.universityName}
                </p>
                <p className="text-sm text-amber-700 mt-1">
                  Confidence:{" "}
                  <span className="font-medium capitalize">
                    {duplicateInfo?.confidence}
                  </span>
                </p>
                {duplicateInfo?.reasoning && (
                  <p className="text-sm text-amber-700 mt-2">
                    <span className="font-medium">AI Reasoning:</span>{" "}
                    {duplicateInfo.reasoning}
                  </p>
                )}
              </div>
              <p className="text-sm text-gray-600">
                Creating this university may result in duplicate data. Please
                verify this is a different institution before proceeding.
              </p>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isCreating}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleCreateAnyway}
              disabled={isCreating}
              className="bg-amber-600 hover:bg-amber-700"
            >
              {isCreating ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Creating...
                </>
              ) : (
                "Create Anyway"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

