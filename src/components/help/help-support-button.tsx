"use client";

import { useState } from "react";
import { MessageCircleQuestion, Send, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { useMutation } from "@tanstack/react-query";
import { tryCatch } from "@/lib/try-catch";
import toast from "react-hot-toast";
import { fetchWithAuth } from "@/lib/api";
import { getSession } from "next-auth/react";

const REQUEST_TYPES = [
  { value: "bug", label: "🐛 Bug Report" },
  { value: "feature", label: "✨ Feature Request" },
  { value: "support", label: "🆘 General Support" },
  { value: "feedback", label: "💬 Feedback" },
  { value: "account", label: "👤 Account Issue" },
  { value: "billing", label: "💳 Billing Question" },
  { value: "other", label: "❓ Other" },
];

interface FormData {
  type: string;
  subject: string;
  description: string;
}

interface HelpSupportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

// API function for submitting help requests
const submitHelpRequest = async (formData: FormData) => {
  const session = await getSession();
  const { data: response, error } = await tryCatch(
    fetchWithAuth("/api/help-support", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        data: formData,
        name: session?.user?.firstName,
        email: session?.user?.email,
      }),
    })
  );

  if (error) {
    throw new Error(`Network error: ${error.message}`);
  }

  if (!response.ok) {
    const errorText = await response.text();
    let errorMessage = "Failed to submit support request";

    try {
      const errorData = JSON.parse(errorText);
      errorMessage = errorData.error || errorMessage;
    } catch {
      // If JSON parsing fails, use the raw text or a default message
      errorMessage = errorText || errorMessage;
    }

    throw new Error(errorMessage);
  }

  const { data: result, error: jsonError } = await tryCatch(response.json());

  if (jsonError) {
    throw new Error(`Failed to parse response: ${jsonError.message}`);
  }

  return result;
};

export function HelpSupportDialog({
  open,
  onOpenChange,
}: HelpSupportDialogProps) {
  const [formData, setFormData] = useState<FormData>({
    type: "",
    subject: "",
    description: "",
  });

  // React Query mutation for submitting help requests
  const submitMutation = useMutation({
    mutationFn: submitHelpRequest,
    onSuccess: () => {
      toast.success("Support request submitted successfully!");

      // Reset form
      setFormData({
        type: "",
        subject: "",
        description: "",
      });

      // Close dialog
      onOpenChange(false);
    },
    onError: (error: Error) => {
      console.error("Error submitting support request:", error);
      toast.error(
        error.message || "Failed to submit support request. Please try again."
      );
    },
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.type || !formData.subject || !formData.description) {
      toast.error("Please fill in all fields");
      return;
    }

    submitMutation.mutate(formData);
  };

  const handleInputChange = (field: keyof FormData, value: string) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const isSubmitting = submitMutation.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MessageCircleQuestion className="h-5 w-5" />
            Help & Support
          </DialogTitle>
          <DialogDescription>
            Need help? We're here for you! Please describe your issue and we'll
            get back to you as soon as possible.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="request-type" className="text-sm font-medium">
              What can we help you with?
            </Label>
            <Select
              value={formData.type}
              onValueChange={(value) => handleInputChange("type", value)}
            >
              <SelectTrigger id="request-type">
                <SelectValue placeholder="Select request type..." />
              </SelectTrigger>
              <SelectContent>
                {REQUEST_TYPES.map((type) => (
                  <SelectItem key={type.value} value={type.value}>
                    {type.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="subject" className="text-sm font-medium">
              Subject
            </Label>
            <Input
              id="subject"
              placeholder="Brief description of your issue..."
              value={formData.subject}
              onChange={(e) => handleInputChange("subject", e.target.value)}
              className="w-full"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="description" className="text-sm font-medium">
              Description
            </Label>
            <Textarea
              id="description"
              placeholder="Please provide more details about your request..."
              value={formData.description}
              onChange={(e) => handleInputChange("description", e.target.value)}
              className="w-full min-h-[100px] resize-none"
            />
          </div>

          <div className="flex gap-2 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="flex-1"
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="flex-1 bg-main hover:bg-main/90"
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Sending...
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <Send className="h-4 w-4" />
                  Send Request
                </div>
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
