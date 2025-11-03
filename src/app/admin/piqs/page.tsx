// convert to server component
"use client";

import { useEffect, useState } from "react";
import { fetchWithAuth } from "@/lib/api";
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

interface PIQ {
  id: string;
  question: string;
  word_limit: number | null;
  is_active: boolean;
  created_at: string;
  extra_data: Record<string, any>;
}

interface CreatePIQRequest {
  question: string;
  word_limit: number | null;
  is_active: boolean;
  extra_data: Record<string, any>;
}

interface KeyValuePair {
  key: string;
  value: string;
}

export default function PIQManagementPage() {
  const [piqs, setPiqs] = useState<PIQ[]>([]);
  const [filteredPiqs, setFilteredPiqs] = useState<PIQ[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);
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

  // Fetch PIQs (only non-university/program ones)
  const fetchPiqs = async () => {
    try {
      setLoading(true);
      const response = await fetchWithAuth(
        `${process.env.NEXT_PUBLIC_PORTAL_URL || "http://localhost:8000"}/api/v1/api/admin/piqs/standalone`
      );

      if (!response.ok) {
        throw new Error("Failed to fetch PIQs");
      }

      const data = await response.json();
      setPiqs(data);
      setFilteredPiqs(data);
    } catch (error) {
      console.error("Error fetching PIQs:", error);
      toast.error("Failed to fetch PIQs");
    } finally {
      setLoading(false);
    }
  };

  // Filter PIQs based on search term
  useEffect(() => {
    if (!searchTerm.trim()) {
      setFilteredPiqs(piqs);
    } else {
      const filtered = piqs.filter((piq) =>
        piq.question.toLowerCase().includes(searchTerm.toLowerCase())
      );
      setFilteredPiqs(filtered);
    }
  }, [searchTerm, piqs]);

  useEffect(() => {
    fetchPiqs();
  }, []);

  // Copy all PIQ questions to clipboard
  const handleCopyAll = async () => {
    if (filteredPiqs.length === 0) {
      toast.error("No PIQs to copy");
      return;
    }

    try {
      const questionsText = filteredPiqs
        .map((piq) => piq.question)
        .join("\n\n"); // Double newline separator

      await navigator.clipboard.writeText(questionsText);
      toast.success(`Copied ${filteredPiqs.length} PIQ questions to clipboard`);
    } catch (error) {
      console.error("Failed to copy to clipboard:", error);
      toast.error("Failed to copy to clipboard");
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
  const keyValuePairsToExtraData = (
    pairs: KeyValuePair[]
  ): Record<string, any> => {
    const result: Record<string, any> = {};
    pairs.forEach((pair) => {
      if (pair.key.trim() && pair.value.trim()) {
        // Try to parse as JSON, otherwise store as string
        try {
          result[pair.key.trim()] = JSON.parse(pair.value);
        } catch {
          result[pair.key.trim()] = pair.value;
        }
      }
    });
    return result;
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
      const baseUrl =
        process.env.NEXT_PUBLIC_PORTAL_URL || "http://localhost:8000";

      if (editingPiq) {
        // Edit mode - single PIQ update
        const url = `${baseUrl}/api/v1/api/admin/piqs/${editingPiq.id}`;
        const response = await fetchWithAuth(url, {
          method: "PUT",
          body: JSON.stringify({
            ...formData,
            word_limit: formData.word_limit || null,
          }),
        });

        if (!response.ok) {
          throw new Error("Failed to update PIQ");
        }

        toast.success("PIQ updated successfully");
      } else if (isBulkMode) {
        // Bulk creation mode - filter out empty lines, whitespace-only entries, and very short questions
        const questions = bulkQuestions
          .split("\n")
          .map((q) => q.trim())
          .filter((q) => q.length > 3); // At least 4 characters for a meaningful question

        if (questions.length === 0) {
          toast.error("Please enter at least one valid question");
          return;
        }

        let successCount = 0;
        let failureCount = 0;

        const url = `${baseUrl}/api/v1/api/admin/piqs`;

        for (const question of questions) {
          try {
            const response = await fetchWithAuth(url, {
              method: "POST",
              body: JSON.stringify({
                question: question,
                word_limit: formData.word_limit || null,
                is_active: formData.is_active,
                extra_data: formData.extra_data,
              }),
            });

            if (response.ok) {
              successCount++;
            } else {
              failureCount++;
            }
          } catch (error) {
            failureCount++;
          }
        }

        if (successCount > 0) {
          toast.success(
            `Successfully created ${successCount} PIQ${successCount !== 1 ? "s" : ""}`
          );
        }
        if (failureCount > 0) {
          toast.error(
            `Failed to create ${failureCount} PIQ${failureCount !== 1 ? "s" : ""}`
          );
        }
      } else {
        // Single creation mode
        const url = `${baseUrl}/api/v1/api/admin/piqs`;
        const response = await fetchWithAuth(url, {
          method: "POST",
          body: JSON.stringify({
            ...formData,
            word_limit: formData.word_limit || null,
          }),
        });

        if (!response.ok) {
          throw new Error("Failed to create PIQ");
        }

        toast.success("PIQ created successfully");
      }

      // Reset form and close dialog
      handleDialogClose();

      // Refresh list
      fetchPiqs();
    } catch (error) {
      console.error("Error saving PIQ:", error);
      toast.error(`Failed to ${editingPiq ? "update" : "create"} PIQ`);
    }
  };

  // Handle delete
  const handleDelete = async (piqId: string) => {
    try {
      const baseUrl =
        process.env.NEXT_PUBLIC_PORTAL_URL || "http://localhost:8000";
      const response = await fetchWithAuth(
        `${baseUrl}/api/v1/api/admin/piqs/${piqId}`,
        {
          method: "DELETE",
        }
      );

      if (!response.ok) {
        throw new Error("Failed to delete PIQ");
      }

      toast.success("PIQ deleted successfully");
      fetchPiqs();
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
                  />
                  <p className="text-xs text-muted-foreground">
                    Each line will create a separate PIQ with the same
                    configuration below.
                    {bulkQuestions && (
                      <span className="font-medium">
                        {
                          bulkQuestions
                            .split("\n")
                            .map((q) => q.trim())
                            .filter((q) => q.length > 3).length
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
                  />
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
          {loading ? (
            <div className="text-center py-4">Loading PIQs...</div>
          ) : (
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
                        {new Date(piq.created_at).toLocaleDateString()}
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
          )}
        </CardContent>
      </Card>
    </div>
  );
}
