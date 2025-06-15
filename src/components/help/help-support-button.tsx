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
  Popover,
  PopoverContent,
  PopoverTrigger,
  usePopoverClose,
} from "@/components/ui/popover";
import { useMutation } from "@tanstack/react-query";
import { tryCatch } from "@/lib/try-catch";
import toast from "react-hot-toast";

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

// API function for submitting help requests
const submitHelpRequest = async (formData: FormData) => {
  const { data: response, error } = await tryCatch(
    fetch("/api/help-support", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(formData),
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

export function HelpSupportButton() {
  const [isOpen, setIsOpen] = useState(false);
  const [formData, setFormData] = useState<FormData>({
    type: "",
    subject: "",
    description: "",
  });

  const closePopover = usePopoverClose();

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

      // Close popover
      setIsOpen(false);
      closePopover();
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
    <div className="fixed bottom-6 right-6 z-50">
      <Popover open={isOpen} onOpenChange={setIsOpen}>
        <PopoverTrigger asChild>
          <Button
            size="icon"
            className="h-14 w-14 rounded-full shadow-lg hover:shadow-xl transition-all duration-200 bg-main hover:bg-main/90"
            aria-label="Get Help & Support"
          >
            <MessageCircleQuestion className="h-8 w-8" />
          </Button>
        </PopoverTrigger>
        <PopoverContent
          side="top"
          align="end"
          className="w-96 p-0 shadow-2xl border-0"
          sideOffset={8}
        >
          <div className="bg-gradient-to-r from-main text-white to-main/90 p-4 rounded-t-lg">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MessageCircleQuestion className="h-5 w-5" />
                <h3 className="font-semibold text-lg">Help & Support</h3>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setIsOpen(false);
                  closePopover();
                }}
                className="h-8 w-8 p-0 text-white hover:bg-white/20"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <p className="text-sm text-white/90 mt-1">
              Need help? We're here for you!
            </p>
          </div>

          <form onSubmit={handleSubmit} className="p-4 space-y-4">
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
                onChange={(e) =>
                  handleInputChange("description", e.target.value)
                }
                className="w-full min-h-[100px] resize-none"
              />
            </div>

            <div className="flex gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setIsOpen(false);
                  closePopover();
                }}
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
        </PopoverContent>
      </Popover>
    </div>
  );
}
