"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { AnimatePresence } from "framer-motion";
import { NudgePopup } from "@/components/ui/nudge-popup";
import { PricingView } from "@/components/ui/pricing-view";
import { PaymentView } from "@/components/ui/payment-view";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { PLANS, BUNDLES } from "@/config/stripe";
import toast from "react-hot-toast";
import { getUserInfo } from "@/lib/actions/user/get-user-info";
import { updateUserInfo } from "@/lib/actions/user/update-user";
import { revalidateSubscription } from "@/lib/actions/user/revalidate-subscription";

interface UpgradePopupProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  studentId?: string;
  linkageType?: "GENERAL" | "COUNSELOR";
}

// Internal status to know if the dialog is locked (cannot be closed)
type LockState = {
  isLocked: boolean;
};

// Pricing helper functions
const getBundleData = (grade: string) => {
  const bundleMap = {
    "9": BUNDLES.GRADE_9,
    "10": BUNDLES.GRADE_10,
    "11": BUNDLES.GRADE_11,
    "12": BUNDLES.GRADE_12,
  };
  return bundleMap[grade as keyof typeof bundleMap] || BUNDLES.GRADE_12;
};

const getBundlePrice = (grade: string): number => {
  return getBundleData(grade).price;
};

const getBundleDiscount = (grade: string): number => {
  return getBundleData(grade).discount;
};

const getOriginalPrice = (grade: string): number => {
  return getBundleData(grade).originalPrice;
};

const getBundleId = (grade: string): string => {
  return getBundleData(grade).id;
};

const getSavingsAmount = (grade: string): number => {
  return getBundleData(grade).savings;
};

const getMonthlyEquivalent = (grade: string): string => {
  const plan = getBundleData(grade);
  return (plan.price / plan.durationMonths).toFixed(2);
};

const getSubscriptionMonthly = (): string => {
  return (PLANS.YEARLY.price / 12).toFixed(2);
};

// Helper function to calculate monthly payment with financing
const getMonthlyPayment = (totalPrice: number, months: number = 36): number => {
  return Math.round((totalPrice / months) * 100) / 100;
};

export function UpgradePopup({
  isOpen,
  onClose,
  onSuccess,
  studentId,
  linkageType,
}: UpgradePopupProps) {
  // Router and pathname
  const router = useRouter();
  const pathname = usePathname();

  // Ref to track processed session IDs to prevent duplicate processing
  const processedSessionIds = useRef<Set<string>>(new Set());

  // Local dialog open state – starts with the value from the parent but can be
  // overridden internally (e.g. when the user returns from Stripe redirect)
  const [dialogOpen, setDialogOpen] = useState(isOpen);

  // Lock state – once a payment flow starts the dialog stays locked until the
  // user finishes a successful flow and clicks "Proceed".
  const [lockState, setLockState] = useState<LockState>({ isLocked: false });

  // Keep local dialog state in sync with the parent when the parent explicitly
  // changes it (but ignore attempts to close while locked)
  useEffect(() => {
    if (!lockState.isLocked) {
      setDialogOpen(isOpen);
    }
  }, [isOpen, lockState.isLocked]);

  const searchParams = useSearchParams();
  const [currentView, setCurrentView] = useState<"pricing" | "payment">(
    "pricing"
  );
  const [selectedGrade, setSelectedGrade] = useState<string>("");
  const [paymentOption, setPaymentOption] = useState<"subscription" | "bundle">(
    "bundle"
  );
  const [isProcessing, setIsProcessing] = useState(false);
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [paymentStatus, setPaymentStatus] = useState<
    "idle" | "processing" | "success" | "error"
  >("idle");
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [showConfetti, setShowConfetti] = useState(false);
  const [isRevalidating, setIsRevalidating] = useState(false);
  const [showNudgePopup, setShowNudgePopup] = useState(false);

  // Confetti lifecycle when payment succeeds
  useEffect(() => {
    if (paymentStatus === "success") {
      setShowConfetti(true);
      const t = setTimeout(() => setShowConfetti(false), 4000);
      return () => clearTimeout(t);
    }
    setShowConfetti(false);
  }, [paymentStatus]);

  // Cleanup processed session IDs on component unmount to prevent memory leaks
  useEffect(() => {
    return () => {
      processedSessionIds.current.clear();
    };
  }, []);

  // Fetch user data to get grade
  useEffect(() => {
    const fetchUserData = async () => {
      if (isOpen) {
        try {
          const result = await getUserInfo();
          if (result.success && "data" in result && result.data?.currentGrade) {
            const grade = String(result.data.currentGrade);
            setSelectedGrade(grade);
            if (grade === "12") {
              setPaymentOption("bundle");
            }
          }
        } catch (error) {
          console.error("Failed to fetch user data:", error);
        }
      }
    };
    fetchUserData();
  }, [isOpen]);

  // Payment completion checker - polls for payment status when we have a session_id
  // frontend payment verification route
  const checkPaymentCompletion = useCallback(
    async (sessionId: string) => {
      // Prevent duplicate processing of the same session ID or concurrent calls
      if (processedSessionIds.current.has(sessionId) || isProcessing) {
        return;
      }

      // Mark this session as being processed
      processedSessionIds.current.add(sessionId);

      try {
        setIsProcessing(true);
        setLockState({ isLocked: true });
        setDialogOpen(true); // Ensure dialog is visible
        setCurrentView("payment"); // Switch to payment view to show status
        setPaymentStatus("processing");

        // Add timeout handling for payment verification request
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 10000); // 10 second timeout

        // Verify the payment status
        const response = await fetch(
          `/api/verify-payment?session_id=${sessionId}`,
          { signal: controller.signal }
        );

        clearTimeout(timeoutId);
        const data = await response.json();

        if (data.status === "complete") {
          setPaymentStatus("success");
          toast.success("Payment successful! Welcome to Premium!");

          // The webhook will handle updating the user's subscription status in the database
          // Keep dialog open to show success screen; defer URL cleanup until Proceed
        } else {
          setPaymentStatus("error");
          setPaymentError(
            data.message || "Payment could not be completed. Please try again."
          );
          // Remove from processed set on non-complete status to allow retry
          processedSessionIds.current.delete(sessionId);
        }
      } catch (err) {
        console.error("Payment verification error:", err);
        setPaymentStatus("error");

        // Check if error is due to abort/timeout
        if (err instanceof Error && err.name === "AbortError") {
          setPaymentError(
            "Payment verification timed out. Please refresh the page to check your payment status."
          );
        } else {
          setPaymentError(
            "Failed to verify payment status. Please contact support."
          );
        }

        // Remove from processed set on error to allow retry
        processedSessionIds.current.delete(sessionId);
      } finally {
        // Always reset isProcessing state
        setIsProcessing(false);
      }
    },
    [isProcessing]
  );

  // Handle return from Stripe checkout – verify payment regardless of the
  // current dialog state. If successful, open the dialog, show success UI, and
  // update the session.
  useEffect(() => {
    const sessionId = searchParams.get("session_id");
    if (sessionId) {
      checkPaymentCompletion(sessionId);
    }
  }, [searchParams.toString(), checkPaymentCompletion]);

  // Save grade to backend when changed
  const handleGradeChange = async (newGrade: string) => {
    setSelectedGrade(newGrade);

    if (newGrade === "12") {
      setPaymentOption("bundle");
    }

    try {
      const result = await updateUserInfo({
        current_grade: parseInt(newGrade),
      });

      if (result.success) {
        toast.success("Grade updated successfully");
      } else {
        toast.error("Failed to update grade");
      }
    } catch (error) {
      console.error("Error updating grade:", error);
      toast.error("Error updating grade");
    }
  };

  const handlePayment = async (
    selectedPaymentOption?: "subscription" | "bundle",
    skipNudge?: boolean
  ) => {
    const currentPaymentOption = selectedPaymentOption || paymentOption;

    // Show nudge popup if selecting subscription for grades 9-11 and not already shown
    if (
      currentPaymentOption === "subscription" &&
      !skipNudge &&
      selectedGrade !== "12"
    ) {
      const plan = getBundleData(selectedGrade);
      if (plan && plan.savings > 0) {
        setShowNudgePopup(true);
        return;
      }
    }

    setPaymentOption(currentPaymentOption);
    setIsProcessing(true);
    // Lock the dialog for the rest of the flow until success + proceed
    setLockState({ isLocked: true });
    setPaymentStatus("processing");

    // Add timeout handling for payment initialization request
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000); // 30 second timeout

    // code for promotekit referral
    try {
      const response = await fetch("/api/embedded-checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        signal: controller.signal,
        body: JSON.stringify({
          priceId:
            currentPaymentOption === "subscription"
              ? PLANS.YEARLY.id
              : getBundleId(selectedGrade),
          // Email will be fetched from the session on the server side
          // Pass PromoteKit referral if available (parity with onboarding finalize)
          promotekitReferral:
            // checks if promotekit is loaded and if it is, uses the referral code
            // if present sends to embedded-checkout route.ts
            typeof window !== "undefined" && (window as any).promotekit_referral
              ? (window as any).promotekit_referral
              : undefined,
          // : "TestPromotekitReferral",
          paymentMode:
            currentPaymentOption === "subscription"
              ? "subscription"
              : "payment",
          grade: selectedGrade,
          studentId: studentId,
          returnPath: pathname, // Use current pathname for return
        }),
      });

      clearTimeout(timeoutId);
      const data = await response.json();

      if (data.client_secret) {
        setClientSecret(data.client_secret);
        setCurrentView("payment");
        setPaymentStatus("idle");
      } else {
        setPaymentStatus("error");
        setPaymentError("Failed to initialize payment. Please try again.");
        toast.error("Failed to initialize payment. Please try again.");
      }
    } catch (error) {
      clearTimeout(timeoutId);
      console.error("Payment initialization error:", error);
      setPaymentStatus("error");

      // Categorize errors for better user feedback
      if (error instanceof Error && error.name === "AbortError") {
        setPaymentError(
          "Request timed out. Please check your connection and try again."
        );
        toast.error(
          "Request timed out. Please check your connection and try again."
        );
      } else if (typeof navigator !== "undefined" && !navigator.onLine) {
        setPaymentError(
          "No internet connection. Please check your connection and try again."
        );
        toast.error(
          "No internet connection. Please check your connection and try again."
        );
      } else {
        setPaymentError("Failed to initialize payment. Please try again.");
        toast.error("Failed to initialize payment. Please try again.");
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const handleClose = () => {
    // Prevent closing during processing or success states
    if (paymentStatus === "processing" || paymentStatus === "success") return;
    setCurrentView("pricing");
    setPaymentStatus("idle");
    setPaymentError(null);
    setClientSecret(null);
    setLockState({ isLocked: false });
    setDialogOpen(false);

    // Clean up processed session IDs when dialog closes
    processedSessionIds.current.clear();

    onClose();
  };

  // Retry handler for failed payments
  const handleRetryPayment = () => {
    setPaymentStatus("idle");
    setPaymentError(null);
    setClientSecret(null);
    setCurrentView("pricing");
    // Don't unlock here - keep locked until success or manual close
  };

  // Proceed handler after successful payments – unlock & close
  const handleProceed = async () => {
    setIsRevalidating(true);

    try {
      // Clean up URL now that user has seen success state
      try {
        const url = new URL(window.location.href);
        url.searchParams.delete("session_id");
        router.replace(url.pathname + url.search, { scroll: false });
      } catch {}

      // Revalidate subscription status in layout and current path for smoother UX
      // This updates the sidebar without a full page refresh
      await revalidateSubscription([pathname]);

      // Small delay to ensure revalidation propagates
      await new Promise((resolve) => setTimeout(resolve, 300));

      // Reset state and close dialog
      setLockState({ isLocked: false });
      setCurrentView("pricing");
      setPaymentStatus("idle");
      setPaymentError(null);
      setClientSecret(null);
      setDialogOpen(false);

      // Clean up processed session IDs to prevent memory leaks
      // Clear the entire set since payment is complete and dialog is closing
      processedSessionIds.current.clear();

      // Trigger success callback
      onClose();
      if (onSuccess) onSuccess();

      toast.success("Your premium features are now active!");
    } catch (error) {
      console.error("Error during post-payment cleanup:", error);
      toast.error(
        "Premium activated! Please refresh if features don't appear."
      );
    } finally {
      setIsRevalidating(false);
    }
  };

  const handleBackTopricing = () => {
    // Allow going back even when locked (during payment)
    setCurrentView("pricing");
    setClientSecret(null);
    setPaymentStatus("idle");
    setPaymentError(null);
  };

  const renderPricingView = () => (
    <PricingView
      selectedGrade={selectedGrade}
      paymentOption={paymentOption}
      isProcessing={isProcessing}
      paymentStatus={paymentStatus}
      paymentError={paymentError}
      onGradeChange={handleGradeChange}
      onPaymentOptionChange={setPaymentOption}
      onPayment={() => handlePayment()}
      onClose={handleClose}
      onRetryPayment={handleRetryPayment}
      getBundleDiscount={getBundleDiscount}
      getOriginalPrice={getOriginalPrice}
      getBundlePrice={getBundlePrice}
      getSavingsAmount={getSavingsAmount}
      getMonthlyEquivalent={getMonthlyEquivalent}
      getSubscriptionMonthly={getSubscriptionMonthly}
      getMonthlyPayment={getMonthlyPayment}
    />
  );

  const renderPaymentView = () => (
    <PaymentView
      selectedGrade={selectedGrade}
      paymentOption={paymentOption}
      paymentStatus={paymentStatus}
      paymentError={paymentError}
      clientSecret={clientSecret}
      showConfetti={showConfetti}
      isRevalidating={isRevalidating}
      onBackToPricing={handleBackTopricing}
      onRetryPayment={handleRetryPayment}
      onProceed={handleProceed}
      getBundlePrice={getBundlePrice}
      getMonthlyEquivalent={getMonthlyEquivalent}
      getSubscriptionMonthly={getSubscriptionMonthly}
      getMonthlyPayment={getMonthlyPayment}
    />
  );

  return (
    <>
      <Dialog
        open={dialogOpen}
        onOpenChange={(open) => {
          // Ignore attempts to close during processing or success states
          if (
            !open &&
            (paymentStatus === "processing" || paymentStatus === "success")
          )
            return;
          if (!open) handleClose();
          else setDialogOpen(true);
        }}
      >
        <DialogContent
          className={`sm:max-w-[640px] p-0 overflow-hidden rounded-xl max-h-[90vh] isolate ${
            currentView === "payment" &&
            paymentStatus === "idle" &&
            clientSecret
              ? "[&_[data-radix-dialog-close]]:hidden"
              : ""
          }`}
          // Prevent outside click / esc key when locked during processing or success
          onInteractOutside={(e) =>
            (paymentStatus === "processing" || paymentStatus === "success") &&
            e.preventDefault()
          }
          onEscapeKeyDown={(e) =>
            (paymentStatus === "processing" || paymentStatus === "success") &&
            e.preventDefault()
          }
        >
          <DialogTitle className="sr-only">
            {currentView === "pricing"
              ? "Upgrade to Premium"
              : "Complete Payment"}
          </DialogTitle>
          <div className="flex max-h-[90vh] flex-col">
            <div className="flex-1 overflow-y-auto p-6">
              <AnimatePresence mode="wait">
                {currentView === "pricing"
                  ? renderPricingView()
                  : renderPaymentView()}
              </AnimatePresence>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Nudge Popup */}
      <NudgePopup
        isOpen={showNudgePopup}
        onClose={() => setShowNudgePopup(false)}
        selectedGrade={selectedGrade}
        onSelectBundle={() => {
          setShowNudgePopup(false);
          setPaymentOption("bundle");
          handlePayment("bundle", true);
        }}
        onContinueSubscription={() => {
          setShowNudgePopup(false);
          handlePayment("subscription", true);
        }}
      />
    </>
  );
}
