"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";

interface AddPIQDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (question: string, wordLimit: number) => Promise<void>;
}

export default function AddPIQDialog({
  open,
  onOpenChange,
  onSubmit,
}: AddPIQDialogProps) {
  const [question, setQuestion] = useState("");
  const [wordLimit, setWordLimit] = useState(250);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!question.trim()) return;

    setIsSubmitting(true);
    await onSubmit(question, wordLimit);
    setIsSubmitting(false);

    // Reset form
    setQuestion("");
    setWordLimit(250);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle>Add New Question</DialogTitle>
          <DialogDescription>
            Create a custom Personal Insight Question for your essay.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="question">Question</Label>
            <Textarea
              id="question"
              placeholder="Enter your question here..."
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              className="min-h-[120px] resize-none"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="wordLimit">Word Limit</Label>
            <Input
              id="wordLimit"
              type="number"
              value={wordLimit}
              onChange={(e) => setWordLimit(Number(e.target.value) || 0)}
              min={1}
              max={1000}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={!question.trim() || isSubmitting}
            className="bg-primary text-primary-foreground hover:bg-"
          >
            {isSubmitting ? "Adding..." : "Add Question"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
