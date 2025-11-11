// client component for admin to manage piqs
"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useDebounce } from "@/hooks/use-debounce";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Plus, Edit, Trash2, Search, X, Copy } from "lucide-react";
import toast from "react-hot-toast";
import {
  createPIQ,
  createBulkPIQs,
  updatePIQ,
  deletePIQ,
  type PIQ,
  type CreatePIQRequest,
  type BulkPIQResult,
} from "@/lib/actions/admin/piqs";
import { sanitizeExtraData } from "@/lib/utils/data-sanitization";

// Validation constants (must match server-side constants)
const MIN_PIQ_QUESTION_LENGTH = 3;
const MAX_PIQ_QUESTION_LENGTH = 1000;

interface PIQsListClientProps {
  initialPiqs: PIQ[];
}

interface KeyValuePair {
  key: string;
  value: string;
}

// Consistent date formatting to avoid hydration errors
const formatDate = (dateString: string | null | undefined): string => {
  if (!dateString) return "N/A";
  const date = new Date(dateString);
  const day = date.getDate().toString().padStart(2, "0");
  const month = (date.getMonth() + 1).toString().padStart(2, "0");
  const year = date.getFullYear().toString().slice(-2);
  return `${day}/${month}/${year}`;
};

export default function PIQsListClient({
  initialPiqs,
}: PIQsListClientProps) {
  const router = useRouter();
  const [searchTerm, setSearchTerm] = useState("");
  const debouncedSearchTerm = useDebounce(searchTerm, 300);
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [editingPiq, setEditingPiq] = useState<PIQ | null>(null);

  // Bulk creation mode
  const [isBulkMode, setIsBulkMode] = useState(false);
  const [bulkQuestions, setBulkQuestions] = useState("");

  // Form state
  const [formData, setFormData] = useState<CreatePIQRequest>({
    question: "",
    word_limit: 250,
    is_active: true,
    extra_data: {},
  });

  // Key-value pairs for extra_data
  const [keyValuePairs, setKeyValuePairs] = useState<KeyValuePair[]>([]);

  // Filter PIQs based on debounced search term
  const filteredPiqs = useMemo(() => {
    if (!debouncedSearchTerm.trim()) {
      return initialPiqs; // Use initialPiqs directly
    }
    return initialPiqs.filter((piq) => // Use initialPiqs directly
      piq.question.toLowerCase().includes(debouncedSearchTerm.toLowerCase())
    );
  }, [debouncedSearchTerm, initialPiqs]); // Depend on initialPiqs instead of piqs

  // Copy all PIQ questions to clipboard
  const handleCopyAll = async () => {
    if (filteredPiqs.length === 0) {
      toast.error("No PIQs to copy");
      return;
    }

    const questionsText = filteredPiqs
      .map((piq) => piq.question)
      .join("\n\n"); // Double newline separator

    // Check if clipboard API is available
    if (!navigator.clipboard) {
      toast.error(
        "Clipboard API is not available. Please use a modern browser."
      );
      return;
    }

    // Check if we're in a secure context (HTTPS or localhost)
    if (!window.isSecureContext) {
      toast.error(
        "Clipboard access requires a secure context (HTTPS or localhost)."
      );
      return;
    }

    try {
      // Check clipboard permissions (may not be available in all browsers)
      let permissionStatus: PermissionStatus | null = null;
      try {
        permissionStatus = await navigator.permissions.query({
          name: "clipboard-write" as PermissionName,
        });
      } catch (permError) {
        // Permission query not supported in all browsers, continue anyway
        console.debug("Permission query not supported:", permError);
      }

      // If permission is explicitly denied, show error
      if (permissionStatus?.state === "denied") {
        toast.error(
          "Clipboard permission denied. Please enable clipboard access in your browser settings."
        );
        return;
      }

      // Attempt to write to clipboard
      await navigator.clipboard.writeText(questionsText);
      toast.success(`Copied ${filteredPiqs.length} PIQ questions to clipboard`);
    } catch (error) {
      console.error("Failed to copy to clipboard:", error);

      // Provide specific error messages based on error type
      if (error instanceof DOMException) {
        if (error.name === "NotAllowedError") {
          toast.error(
            "Clipboard access denied. Please grant clipboard permissions and try again."
          );
        } else if (error.name === "NotFoundError") {
          toast.error("Clipboard not found. Please try again.");
        } else if (error.name === "SecurityError") {
          toast.error(
            "Security error: Clipboard access is not allowed in this context."
          );
        } else {
          toast.error(`Failed to copy to clipboard: ${error.message}`);
        }
      } else {
        // Fallback: try using execCommand (deprecated but works in older browsers)
        try {
          const textArea = document.createElement("textarea");
          textArea.value = questionsText;
          textArea.style.position = "fixed";
          textArea.style.left = "-999999px";
          textArea.style.top = "-999999px";
          document.body.appendChild(textArea);
          textArea.focus();
          textArea.select();

          const successful = document.execCommand("copy");
          document.body.removeChild(textArea);

          if (successful) {
            toast.success(
              `Copied ${filteredPiqs.length} PIQ questions to clipboard`
            );
          } else {
            toast.error("Failed to copy to clipboard. Please try manually.");
          }
        } catch (fallbackError) {
          console.error("Fallback copy method also failed:", fallbackError);
          toast.error(
            "Failed to copy to clipboard. Please select and copy manually."
          );
        }
      }
    }
  };

  // Convert extra_data to key-value pairs
  const extraDataToKeyValuePairs = (
    extraData: Record<string, any>
  ): KeyValuePair[] => {
    return Object.entries(extraData).map(([key, value]) => ({
      key,
      value: String(value),
    }));
  };

  // Convert key-value pairs to extra_data
  // Uses the shared sanitizeExtraData function to ensure consistency with server-side validation
  const keyValuePairsToExtraData = (
    pairs: KeyValuePair[]
  ): Record<string, any> => {
    const result: Record<string, any> = {};
    pairs.forEach((pair) => {
      const trimmedKey = pair.key.trim();
      const trimmedValue = pair.value.trim();
      
      // Skip empty pairs
      if (!trimmedKey || !trimmedValue) {
        return;
      }

      // Store as-is; sanitizeExtraData will handle validation and sanitization
      result[trimmedKey] = trimmedValue;
    });
    
    // Use shared sanitization function for consistency with server-side validation
    return sanitizeExtraData(result);
  };

  // Add new key-value pair
  const addKeyValuePair = () => {
    setKeyValuePairs([...keyValuePairs, { key: "", value: "" }]);
  };

  // Remove key-value pair
  const removeKeyValuePair = (index: number) => {
    const newPairs = keyValuePairs.filter((_, i) => i !== index);
    setKeyValuePairs(newPairs);
    setFormData({
      ...formData,
      extra_data: keyValuePairsToExtraData(newPairs),
    });
  };

  // Update key-value pair
  const updateKeyValuePair = (
    index: number,
    field: "key" | "value",
    value: string
  ) => {
    const newPairs = [...keyValuePairs];
    newPairs[index][field] = value;
    setKeyValuePairs(newPairs);
    setFormData({
      ...formData,
      extra_data: keyValuePairsToExtraData(newPairs),
    });
  };

  // Handle form submission for create/edit
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      //converting key value pairs to extra data object
      const extraData = keyValuePairsToExtraData(keyValuePairs);
  
      if (editingPiq) {
        // Edit mode - single PIQ update
        // Validate question length
        const trimmedQuestion = formData.question.trim();
        if (!trimmedQuestion || trimmedQuestion.length < MIN_PIQ_QUESTION_LENGTH) {
          toast.error(`Question must be at least ${MIN_PIQ_QUESTION_LENGTH} characters long`);
          return;
        }
        if (trimmedQuestion.length > MAX_PIQ_QUESTION_LENGTH) {
          toast.error(`Question must be no more than ${MAX_PIQ_QUESTION_LENGTH} characters long`);
          return;
        }

        const result = await updatePIQ(editingPiq.id, {
          ...formData,
          question: trimmedQuestion,
          extra_data: extraData,
        });

        if (result.error) {
          toast.error(result.error.message || "Failed to update PIQ");
          return;
        }

        toast.success("PIQ updated successfully");
      } else if (isBulkMode) {
        // Bulk creation mode - filter out empty lines, whitespace-only entries, and invalid questions
        const questions = bulkQuestions
          .split("\n")
          .map((q) => q.trim())
          .filter((q) => q.length >= MIN_PIQ_QUESTION_LENGTH && q.length <= MAX_PIQ_QUESTION_LENGTH);

        if (questions.length === 0) {
          toast.error(`Please enter at least one valid question (${MIN_PIQ_QUESTION_LENGTH}-${MAX_PIQ_QUESTION_LENGTH} characters)`);
          return;
        }

        const result = await createBulkPIQs(questions, {
          word_limit: formData.word_limit,
          is_active: formData.is_active,
          extra_data: extraData,
        });

        if (result.error) {
          toast.error(result.error.message || "Failed to create PIQs");
          return;
        }

        const data = result.data as BulkPIQResult | null;
        if (!data) {
          toast.error("Failed to create PIQs");
          return;
        }

        if (data.successCount > 0) {
          toast.success(
            `Successfully created ${data.successCount} PIQ${data.successCount !== 1 ? "s" : ""}`
          );
        }
        if (data.failureCount > 0) {
          toast.error(
            `Failed to create ${data.failureCount} PIQ${data.failureCount !== 1 ? "s" : ""}`
          );
        }
      } else {
        // Single creation mode
        // Validate question length
        const trimmedQuestion = formData.question.trim();
        if (!trimmedQuestion || trimmedQuestion.length < MIN_PIQ_QUESTION_LENGTH) {
          toast.error(`Question must be at least ${MIN_PIQ_QUESTION_LENGTH} characters long`);
          return;
        }
        if (trimmedQuestion.length > MAX_PIQ_QUESTION_LENGTH) {
          toast.error(`Question must be no more than ${MAX_PIQ_QUESTION_LENGTH} characters long`);
          return;
        }

        const result = await createPIQ({
          ...formData,
          question: trimmedQuestion,
          extra_data: extraData,
        });

        if (result.error) {
          toast.error(result.error.message || "Failed to create PIQ");
          return;
        }

        toast.success("PIQ created successfully");
      }

      // Reset form and close dialog
      handleDialogClose();

      // Refresh list
      router.refresh();
    } catch (error) {
      console.error("Error saving PIQ:", error);
      toast.error(`Failed to ${editingPiq ? "update" : "create"} PIQ`);
    }
  };

  // Handle delete
  const handleDelete = async (piqId: string) => {
    try {
      const result = await deletePIQ(piqId);

      if (result.error) {
        toast.error(result.error.message || "Failed to delete PIQ");
        return;
      }

      toast.success("PIQ deleted successfully");
      router.refresh();
    } catch (error) {
      console.error("Error deleting PIQ:", error);
      toast.error("Failed to delete PIQ");
    }
  };

  // Handle edit
  const handleEdit = (piq: PIQ) => {
    setEditingPiq(piq);
    const extraData = piq.extra_data || {};
    setFormData({
      question: piq.question,
      word_limit: piq.word_limit,
      is_active: piq.is_active,
      extra_data: extraData,
    });
    setKeyValuePairs(extraDataToKeyValuePairs(extraData));
    setIsAddDialogOpen(true);
  };

  // Reset form when closing dialog
  const handleDialogClose = () => {
    // Close dialog
    setIsAddDialogOpen(false);

    // Reset all form states
    setEditingPiq(null);
    setIsBulkMode(false);
    setBulkQuestions("");
    setFormData({
      question: "",
      word_limit: 250,
      is_active: true,
      extra_data: {},
    });
    setKeyValuePairs([]);
  };

  return (
    <div className="container mx-auto py-6 space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">PIQ Management</h1>
          <p className="text-muted-foreground">
            Manage standalone Personal Insight Questions (non-university
            specific)
          </p>
        </div>

        <Dialog
          open={isAddDialogOpen}
          onOpenChange={(open) => {
            if (!open) {
              handleDialogClose();
            } else {
              setIsAddDialogOpen(open);
            }
          }}
        >
          <DialogTrigger asChild>
            <Button
              onClick={() => {
                // Ensure clean state when opening new dialog
                setEditingPiq(null);
                setIsBulkMode(false);
                setBulkQuestions("");
                setFormData({
                  question: "",
                  word_limit: 250,
                  is_active: true,
                  extra_data: {},
                });
                setKeyValuePairs([]);
                setIsAddDialogOpen(true);
              }}
            >
              <Plus className="h-4 w-4 mr-2" />
              Add PIQ
            </Button>
          </DialogTrigger>
          <DialogContent
            className={isBulkMode ? "sm:max-w-[800px]" : "sm:max-w-[600px]"}
          >
            <DialogHeader>
              <DialogTitle>
                {editingPiq
                  ? "Edit PIQ"
                  : isBulkMode
                    ? "Bulk Add PIQs"
                    : "Add New PIQ"}
              </DialogTitle>
              {!editingPiq && (
                <div className="flex items-center space-x-2 pt-2">
                  <Switch
                    id="bulk_mode"
                    checked={isBulkMode}
                    onCheckedChange={setIsBulkMode}
                  />
                  <Label htmlFor="bulk_mode" className="text-sm">
                    Bulk creation mode (add multiple PIQs at once)
                  </Label>
                </div>
              )}
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              {isBulkMode && !editingPiq ? (
                <div className="space-y-2">
                  <Label htmlFor="bulk_questions">
                    Questions (one per line)
                  </Label>
                  <Textarea
                    id="bulk_questions"
                    value={bulkQuestions}
                    onChange={(e) => setBulkQuestions(e.target.value)}
                    placeholder={`Enter multiple PIQ questions, one per line:

What challenges have you faced in your academic journey?
Describe a time when you showed leadership.
How do you plan to contribute to your campus community?
What are your career aspirations and how will this program help you achieve them?`}
                    required
                    rows={10}
                    className="font-mono text-sm"
                    maxLength={10000}
                  />
                  <p className="text-xs text-muted-foreground">
                    Each line will create a separate PIQ with the same
                    configuration below. Questions must be {MIN_PIQ_QUESTION_LENGTH}-{MAX_PIQ_QUESTION_LENGTH} characters.
                    {bulkQuestions && (
                      <span className="font-medium">
                        {" "}
                        {
                          bulkQuestions
                            .split("\n")
                            .map((q) => q.trim())
                            .filter((q) => q.length >= MIN_PIQ_QUESTION_LENGTH && q.length <= MAX_PIQ_QUESTION_LENGTH).length
                        }{" "}
                        valid questions detected.
                      </span>
                    )}
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  <Label htmlFor="question">Question</Label>
                  <Textarea
                    id="question"
                    value={formData.question}
                    onChange={(e) =>
                      setFormData({ ...formData, question: e.target.value })
                    }
                    placeholder="Enter the PIQ question..."
                    required
                    rows={4}
                    maxLength={MAX_PIQ_QUESTION_LENGTH}
                  />
                  <p className="text-xs text-muted-foreground">
                    {formData.question.length}/{MAX_PIQ_QUESTION_LENGTH} characters
                    {formData.question.trim().length < MIN_PIQ_QUESTION_LENGTH && formData.question.trim().length > 0 && (
                      <span className="text-destructive"> (minimum {MIN_PIQ_QUESTION_LENGTH} characters)</span>
                    )}
                  </p>
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="word_limit">Word Limit</Label>
                <Input
                  id="word_limit"
                  type="number"
                  value={formData.word_limit || ""}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      word_limit: e.target.value
                        ? parseInt(e.target.value)
                        : null,
                    })
                  }
                  placeholder="Enter word limit (optional)"
                  min={1}
                />
              </div>

              <div className="flex items-center space-x-2">
                <Switch
                  id="is_active"
                  checked={formData.is_active}
                  onCheckedChange={(checked) =>
                    setFormData({ ...formData, is_active: checked })
                  }
                />
                <Label htmlFor="is_active">Active</Label>
              </div>

              {/* Extra Data Key-Value Editor */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>Extra Data</Label>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={addKeyValuePair}
                  >
                    <Plus className="h-3 w-3 mr-1" />
                    Add Field
                  </Button>
                </div>

                {keyValuePairs.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No extra data fields
                  </p>
                ) : (
                  <div className="space-y-2 max-h-32 overflow-y-auto">
                    {keyValuePairs.map((pair, index) => (
                      <div key={index} className="flex items-center space-x-2">
                        <Input
                          placeholder="Key"
                          value={pair.key}
                          onChange={(e) =>
                            updateKeyValuePair(index, "key", e.target.value)
                          }
                          className="flex-1"
                        />
                        <Input
                          placeholder="Value"
                          value={pair.value}
                          onChange={(e) =>
                            updateKeyValuePair(index, "value", e.target.value)
                          }
                          className="flex-1"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => removeKeyValuePair(index)}
                          className="p-1"
                        >
                          <X className="h-3 w-3" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
                <p className="text-xs text-muted-foreground">
                  Values are stored as JSON. Use quotes for strings: "text" or
                  numbers: 123
                </p>
              </div>

              <div className="flex justify-end space-x-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleDialogClose}
                >
                  Cancel
                </Button>
                <Button type="submit">
                  {editingPiq
                    ? "Update PIQ"
                    : isBulkMode
                      ? "Create PIQs"
                      : "Create PIQ"}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>PIQ List</CardTitle>
            <div className="flex items-center space-x-2">
              <Search className="h-4 w-4" />
              <Input
                placeholder="Search PIQs..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="max-w-sm"
              />
              <Button
                variant="outline"
                size="sm"
                onClick={handleCopyAll}
                disabled={filteredPiqs.length === 0}
              >
                <Copy className="h-4 w-4 mr-1" />
                Copy All ({filteredPiqs.length})
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Question</TableHead>
                <TableHead>Word Limit</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Extra Data</TableHead>
                <TableHead>Created</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredPiqs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-4">
                    No PIQs found
                  </TableCell>
                </TableRow>
              ) : (
                filteredPiqs.map((piq) => (
                  <TableRow key={piq.id}>
                    <TableCell className="max-w-md">
                      <div className="truncate" title={piq.question}>
                        {piq.question}
                      </div>
                    </TableCell>
                    <TableCell>
                      {piq.word_limit
                        ? `${piq.word_limit} words`
                        : "No limit"}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={piq.is_active ? "default" : "secondary"}
                      >
                        {piq.is_active ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>
                    <TableCell className="max-w-xs">
                      {Object.keys(piq.extra_data || {}).length > 0 ? (
                        <div className="text-xs">
                          {Object.keys(piq.extra_data).length} field
                          {Object.keys(piq.extra_data).length !== 1
                            ? "s"
                            : ""}
                          <div
                            className="text-muted-foreground truncate"
                            title={JSON.stringify(piq.extra_data, null, 2)}
                          >
                            {Object.keys(piq.extra_data).join(", ")}
                          </div>
                        </div>
                      ) : (
                        <span className="text-muted-foreground">None</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {formatDate(piq.created_at)}
                    </TableCell>
                    <TableCell>
                      <div className="flex space-x-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleEdit(piq)}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button variant="ghost" size="sm">
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Delete PIQ</AlertDialogTitle>
                              <AlertDialogDescription>
                                Are you sure you want to delete this PIQ? This
                                will also delete all related submissions,
                                drafts, and context questions. This action
                                cannot be undone.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction
                                onClick={() => handleDelete(piq.id)}
                                className="bg-red-600 hover:bg-red-700"
                              >
                                Delete
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}


