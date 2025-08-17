"use client";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

interface ParentConsentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
  onCancel?: () => void;
  title?: string;
  description?: string;
  confirmText?: string;
  showCancelButton?: boolean;
  cancelText?: string;
}

export function ParentConsentDialog({
  open,
  onOpenChange,
  onConfirm,
  onCancel,
  title = "Age Verification",
  description = "We've detected that you are under 18 years old. To proceed, we need parental consent and a parent's email address.",
  confirmText = "I Have Permission",
  showCancelButton = false,
  cancelText = "Cancel",
}: ParentConsentDialogProps) {
  // Custom handler to prevent dialog from closing except through buttons
  const handleOpenChange = (newOpen: boolean) => {
    // Only allow closing the dialog through the confirm/cancel buttons
    // If trying to close the dialog (newOpen = false), do nothing
    if (newOpen === false) {
      return;
    }
    onOpenChange(newOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange} modal={true}>
      <DialogContent
        className="sm:max-w-md"
        // Prevent closing when clicking outside
        onPointerDownOutside={(e) => e.preventDefault()}
        // Prevent closing with escape key
        onEscapeKeyDown={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <div className="py-4">
          <p className="text-sm text-muted-foreground">
            By continuing, you confirm that you have permission from your parent
            or guardian to use this service. We will send a verification email
            to your parent's email address.
          </p>
        </div>
        <DialogFooter className="flex flex-row justify-between sm:justify-between">
          {showCancelButton && onCancel && (
            <Button variant="outline" onClick={onCancel}>
              {cancelText}
            </Button>
          )}
          <Button onClick={onConfirm}>{confirmText}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
