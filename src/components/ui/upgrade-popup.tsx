"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Check,
  AlertCircle,
  Shield,
  CreditCard,
  Zap,
  Star,
  ArrowLeft,
  Crown,
  Target,
  PenTool,
  MessageSquare,
  TrendingUp,
  Rocket,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { loadStripe } from "react-stripe-js";
import {
  EmbeddedCheckoutProvider,
  EmbeddedCheckout,
} from "@stripe/react-stripe-js";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { stripeConfig, PLANS, BUNDLES } from "@/config/stripe";
import toast from "react-hot-toast";
import ConfettiExplosion from "react-confetti-explosion";
import { getUserInfo } from "@/lib/actions/user/get-user-info";
import { updateUserInfo } from "@/lib/actions/user/update-user";
import { revalidateSubscription } from "@/lib/actions/user/revalidate-subscription";

// Initialize Stripe
const stripePromise = loadStripe(stripeConfig.publishableKey);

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

// Bundle plans data source (25% discount)
const bundlePlans = [
  {
    name: "9th Grade Bundle",
    grade: "All High School Years",
    price: 2999,
    originalPrice: 3999,
    yearlyPrice: 999,
    discount: 25,
    monthly: (2999 / 48).toFixed(2),
    description: "Complete college prep mastery",
    popular: false,
    savings: 1000,
    duration: "4 years",
    gradeOrder: 1,
  },
  {
    name: "10th Grade Bundle",
    grade: "Sophomore + Junior + Senior",
    price: 2249,
    originalPrice: 2999,
    yearlyPrice: 999,
    discount: 25,
    monthly: (2249 / 36).toFixed(2),
    description: "Comprehensive preparation journey",
    popular: true,
    savings: 750,
    duration: "3 years",
    gradeOrder: 2,
  },
  {
    name: "11th Grade Bundle",
    grade: "Junior + Senior Year",
    price: 1499,
    originalPrice: 1999,
    yearlyPrice: 999,
    discount: 25,
    monthly: (1499 / 24).toFixed(2),
    description: "Perfect for college application years",
    popular: true,
    savings: 500,
    duration: "2 years",
    gradeOrder: 3,
  },
];

// Pricing helper functions
const getBundlePrice = (grade: string): number => {
  const bundleMap: Record<string, number> = {
    "9": BUNDLES.GRADE_9.price,
    "10": BUNDLES.GRADE_10.price,
    "11": BUNDLES.GRADE_11.price,
    "12": BUNDLES.GRADE_12.price,
  };
  return bundleMap[grade] || 999;
};

const getBundleDiscount = (grade: string): number => {
  const plan = bundlePlans.find((p) => p.gradeOrder === parseInt(grade) - 8);
  return plan?.discount || 0;
};

const getOriginalPrice = (grade: string): number => {
  const bundleMap: Record<string, number> = {
    "9": BUNDLES.GRADE_9.originalPrice,
    "10": BUNDLES.GRADE_10.originalPrice,
    "11": BUNDLES.GRADE_11.originalPrice,
    "12": BUNDLES.GRADE_12.originalPrice,
  };
  return bundleMap[grade] || 999;
};

const getBundleId = (grade: string): string => {
  const bundleIdMap: Record<string, string> = {
    "9": BUNDLES.GRADE_9.id,
    "10": BUNDLES.GRADE_10.id,
    "11": BUNDLES.GRADE_11.id,
    "12": BUNDLES.GRADE_12.id,
  };
  return bundleIdMap[grade] || "";
};

const getSavingsAmount = (grade: string): number => {
  const plan = bundlePlans.find((p) => p.gradeOrder === parseInt(grade) - 8);
  return plan?.savings || 0;
};

// Helper function to calculate monthly payment with financing
const getMonthlyPayment = (totalPrice: number, months: number = 36): number => {
  return Math.round((totalPrice / months) * 100) / 100;
};

// New monthly pricing constants
const MONTHLY_PRICES = {
  BUNDLE: 67,
  SUBSCRIPTION: 83,
} as const;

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
  const checkPaymentCompletion = useCallback(async (sessionId: string) => {
    // Prevent duplicate processing of the same session ID
    if (processedSessionIds.current.has(sessionId)) {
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

      // Verify the payment status
      const response = await fetch(
        `/api/verify-payment?session_id=${sessionId}`
      );
      const data = await response.json();

      setIsProcessing(false);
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
      }
    } catch (err) {
      console.error("Payment verification error:", err);
      setIsProcessing(false);
      setPaymentStatus("error");
      setPaymentError(
        "Failed to verify payment status. Please contact support."
      );
    }
  }, []);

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
      const plan = bundlePlans.find(
        (p) => p.gradeOrder === parseInt(selectedGrade) - 8
      );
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

    // code for promotekit referral
    try {
      const response = await fetch("/api/embedded-checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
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
      console.error("Payment initialization error:", error);
      setPaymentStatus("error");
      setPaymentError("Failed to initialize payment. Please try again.");
      toast.error("Failed to initialize payment. Please try again.");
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
    <motion.div
      key="pricing"
      initial={{ opacity: 0, x: 0 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
      transition={{ duration: 0.3 }}
      layout
      className="space-y-6"
    >
      {/* Header */}
      <div className="text-center space-y-2">
        <div className="flex items-center justify-center mb-4">
          <div className="p-3 bg-primary rounded-full shadow-md">
            <Crown className="h-6 w-6 text-white" />
          </div>
        </div>
        <h2 className="text-2xl font-bold text-primary  ">
          Unlock Your College Success
        </h2>
        <p className="text-muted-foreground text-sm">
          Get personalized guidance and advanced tools to maximize your college
          planning
        </p>
      </div>

      {/* Grade Selection */}
      <div className="space-y-3">
        <label className="text-sm font-medium text-foreground">
          Your Current Grade
        </label>
        <Select value={selectedGrade} onValueChange={handleGradeChange}>
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Choose your current grade" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="9">Grade 9</SelectItem>
            <SelectItem value="10">Grade 10</SelectItem>
            <SelectItem value="11">Grade 11</SelectItem>
            <SelectItem value="12">Grade 12</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {selectedGrade && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          layout
          className="space-y-4"
        >
          {/* Special notice for Grade 12 */}
          {selectedGrade === "12" && (
            <div className="p-4 bg-primary/10 rounded-lg border border-primary/20">
              <div className="flex items-center gap-2 mb-2">
                <Zap className="h-4 w-4 text-primary" />
                <span className="text-sm font-medium text-primary uppercase tracking-wide">
                  Final Year Special
                </span>
              </div>
              <p className="text-sm text-foreground">
                Last chance before graduation! Get everything you need for your
                final year.
              </p>
            </div>
          )}

          {/* Pricing Options */}
          <div className="grid gap-3">
            {/* Bundle Option */}
            <motion.div
              whileHover={{ y: -1, scale: 1.005 }}
              transition={{ type: "spring", stiffness: 300, damping: 25 }}
              className={`relative p-3 rounded-xl border-2 cursor-pointer transition-all ${
                paymentOption === "bundle"
                  ? "border-primary bg-primary/5 shadow-sm"
                  : "border-border hover:border-primary/30 hover:bg-primary/[0.02]"
              }`}
              onClick={() => setPaymentOption("bundle")}
            >
              {getBundleDiscount(selectedGrade) > 0 && (
                <div className="absolute -top-2 left-4">
                  <Badge className="bg-primary text-primary-foreground text-xs px-2 py-0.5 font-medium">
                    {getBundleDiscount(selectedGrade)}% OFF
                  </Badge>
                </div>
              )}

              <div className="flex items-center justify-between">
                <div className="flex-1">
                  <h3 className="font-semibold text-foreground text-sm mb-0.5">
                    Grade {selectedGrade} Bundle
                    {selectedGrade === "12" ? " - Final Year" : ""}
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Valid until graduation
                  </p>
                </div>

                <div className="text-right">
                  {/* Highlighted Monthly Price */}
                  <div className="mb-1">
                    <div className="text-2xl font-bold text-primary flex items-baseline justify-end gap-1">
                      <span className="text-lg">$</span>
                      <span>{MONTHLY_PRICES.BUNDLE}</span>
                      <span className="text-sm font-medium text-muted-foreground">
                        /mo
                      </span>
                    </div>
                  </div>

                  {/* One-time Payment Info */}
                  <div className="text-xs text-muted-foreground mb-1.5">
                    {getBundleDiscount(selectedGrade) > 0 && (
                      <>
                        <span className="line-through text-muted-foreground/70">
                          Original price: ${getOriginalPrice(selectedGrade)}
                        </span>
                        <br />
                      </>
                    )}
                    billed one-time at ${getBundlePrice(selectedGrade)}
                    {getBundleDiscount(selectedGrade) > 0 && (
                      <span className="text-[hsl(var(--success))] font-medium ml-1">
                        (Save ${getSavingsAmount(selectedGrade)}!)
                      </span>
                    )}
                  </div>

                  {/* Flexible Payment Info */}
                  <div className="text-xs text-muted-foreground">
                    flexible payments as low as{" "}
                    <span className="font-medium text-primary/80">
                      ${getMonthlyPayment(getBundlePrice(selectedGrade))}/mo
                    </span>
                    <br />
                    for upto 36 months with Affirm & Klarna*
                  </div>
                </div>
              </div>
            </motion.div>

            {/* Subscription Option (only for grades 9-11) */}
            {selectedGrade !== "12" && (
              <motion.div
                whileHover={{ y: -1, scale: 1.005 }}
                transition={{ type: "spring", stiffness: 300, damping: 25 }}
                className={`p-3 rounded-xl border-2 cursor-pointer transition-all ${
                  paymentOption === "subscription"
                    ? "border-primary bg-primary/5 shadow-sm"
                    : "border-border hover:border-primary/30 hover:bg-primary/[0.02]"
                }`}
                onClick={() => setPaymentOption("subscription")}
              >
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <h3 className="font-semibold text-foreground text-sm mb-0.5">
                      Single Grade Subscription
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      Current grade only • Auto-renews
                    </p>
                  </div>

                  <div className="text-right">
                    {/* Highlighted Monthly Price */}
                    <div className="mb-1">
                      <div className="text-2xl font-bold text-primary flex items-baseline justify-end gap-1">
                        <span className="text-lg">$</span>
                        <span>{MONTHLY_PRICES.SUBSCRIPTION}</span>
                        <span className="text-sm font-medium text-muted-foreground">
                          /mo
                        </span>
                      </div>
                    </div>

                    {/* One-time Payment Info */}
                    <div className="text-xs text-muted-foreground mb-1.5">
                      billed annually at ${PLANS.YEARLY.price}
                    </div>

                    {/* Flexible Payment Info */}
                    <div className="text-xs text-muted-foreground">
                      flexible payments as low as{" "}
                      <span className="font-medium text-primary/80">
                        ${getMonthlyPayment(PLANS.YEARLY.price)}/mo
                      </span>
                      <br />
                      for upto 36 months with Affirm & Klarna*
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </div>

          {/* Subject to Approval Notice */}
          <div className="text-right">
            <p className="text-xs text-muted-foreground/70">
              *Subject to approval
            </p>
          </div>

          {/* Features */}
          <div className="bg-accent rounded-lg p-4">
            <h4 className="font-medium text-foreground mb-3 flex items-center">
              <Star className="h-4 w-4 text-amber-500 mr-2" />
              What's Included
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
              <div className="flex items-center">
                <Check className="h-4 w-4 text-primary mr-2" />
                Smart Recommendations
              </div>
              <div className="flex items-center">
                <Check className="h-4 w-4 text-primary mr-2" />
                24/7 AI Assistant
              </div>
              <div className="flex items-center">
                <Check className="h-4 w-4 text-primary mr-2" />
                Expert Mentorship
              </div>
              <div className="flex items-center">
                <Check className="h-4 w-4 text-primary mr-2" />
                College Database
              </div>
            </div>
          </div>

          {/* Sticky Action Area */}
          <div className="sticky -bottom-12 z-10 -mx-6 px-6 pt-2 pb-3 bg-card/80 backdrop-blur-sm supports-backdrop-filter:bg-card/60 border-t">
            <div className="flex gap-3">
              <Button
                onClick={() => handlePayment()}
                className="flex-1 bg-primary hover:bg-primary/90 text-primary-foreground font-medium py-3"
                disabled={isProcessing}
              >
                {isProcessing ? (
                  <div className="flex items-center justify-center">
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-primary-foreground mr-2"></div>
                    Processing...
                  </div>
                ) : (
                  `Start at $${paymentOption === "bundle" ? MONTHLY_PRICES.BUNDLE : MONTHLY_PRICES.SUBSCRIPTION}/mo`
                )}
              </Button>
              <Button
                onClick={handleClose}
                variant="outline"
                className="px-6"
                disabled={isProcessing || paymentStatus === "processing"}
              >
                Maybe Later
              </Button>
            </div>
            <div className="flex items-center justify-center gap-4 text-xs text-muted-foreground pt-2">
              <div className="flex items-center">
                <Shield className="h-3 w-3 mr-1 text-[hsl(var(--success))]" />
                Secure Payment
              </div>
              <div className="flex items-center">
                <CreditCard className="h-3 w-3 mr-1 text-primary" />
                Powered by Stripe
              </div>
            </div>
          </div>

          {/* Payment Status Alerts */}
          {paymentStatus === "error" && (
            <div className="space-y-3">
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>Payment Failed</AlertTitle>
                <AlertDescription>
                  {paymentError ||
                    "There was an issue with your payment. Please try again."}
                </AlertDescription>
              </Alert>
              <Button
                onClick={handleRetryPayment}
                className="w-full bg-primary hover:bg-primary/90 text-primary-foreground"
                disabled={isProcessing}
              >
                Retry Payment
              </Button>
            </div>
          )}
        </motion.div>
      )}
    </motion.div>
  );

  const renderPaymentView = () => (
    <motion.div
      key="payment"
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 20 }}
      transition={{ duration: 0.3 }}
      layout
      className="space-y-4"
    >
      {/* Header */}
      <div
        className={`flex items-center gap-3 pb-4 border-b ${paymentStatus === "success" ? "hidden" : ""}`}
      >
        <Button
          onClick={handleBackTopricing}
          variant="outline"
          size="sm"
          className="p-2"
          disabled={paymentStatus === "processing"}
        >
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="flex-1">
          <h3 className="font-semibold text-foreground">
            Complete Your Payment
          </h3>
          <p className="text-sm text-muted-foreground">
            Grade {selectedGrade}{" "}
            {paymentOption === "bundle" ? "Bundle" : "Subscription"} - $
            {paymentOption === "bundle"
              ? MONTHLY_PRICES.BUNDLE
              : MONTHLY_PRICES.SUBSCRIPTION}
            /mo
          </p>
        </div>

        {/* Financing Badge */}
        <div className="flex items-center gap-1 bg-blue-50 dark:bg-blue-950/30 px-2 py-1 rounded-full border border-blue-200/50 dark:border-blue-800/30">
          <CreditCard className="h-3 w-3 text-blue-600 dark:text-blue-400" />
          <span className="text-xs font-medium text-blue-700 dark:text-blue-300">
            as low as $
            {getMonthlyPayment(
              paymentOption === "bundle"
                ? getBundlePrice(selectedGrade)
                : PLANS.YEARLY.price
            )}
            /mo
          </span>
        </div>
      </div>

      {/* Payment Status Alerts */}
      {paymentStatus === "success" && (
        <div className="max-h-[80vh] overflow-y-auto">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, ease: "easeOut" }}
            className="space-y-6 relative overflow-hidden"
          >
            {/* Confetti Explosion */}
            {showConfetti && (
              <div className="pointer-events-none absolute inset-0 z-100">
                <div className="absolute top-6 left-1/2 -translate-x-1/2 z-101">
                  <ConfettiExplosion
                    force={0.7}
                    duration={3000}
                    particleCount={180}
                    colors={["#057DCD", "#1D4ED8", "#3B82F6", "#93C5FD"]}
                    zIndex={9999}
                    style={{ zIndex: 9999 }}
                  />
                </div>
                <div className="absolute top-10 left-8 z-101">
                  <ConfettiExplosion
                    force={0.5}
                    duration={2500}
                    particleCount={80}
                    colors={["#057DCD", "#1D4ED8", "#3B82F6", "#93C5FD"]}
                    zIndex={9999}
                    style={{ zIndex: 9999 }}
                  />
                </div>
                <div className="absolute top-10 right-8 z-101">
                  <ConfettiExplosion
                    force={0.5}
                    duration={2500}
                    particleCount={80}
                    colors={["#057DCD", "#1D4ED8", "#3B82F6", "#93C5FD"]}
                    zIndex={9999}
                    style={{ zIndex: 9999 }}
                  />
                </div>
              </div>
            )}

            {/* Main Success Content */}
            <div className="relative z-10 text-center space-y-6 p-6">
              {/* Success Icon with Pulse */}
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{
                  delay: 0.2,
                  type: "spring",
                  stiffness: 200,
                  damping: 10,
                }}
                className="flex justify-center mb-2"
              >
                <div className="relative">
                  <motion.div
                    animate={{
                      scale: [1, 1.05, 1],
                      rotate: [0, 3, -3, 0],
                    }}
                    transition={{
                      duration: 2,
                      repeat: Infinity,
                      ease: "easeInOut",
                    }}
                    className="w-20 h-20 bg-gradient-to-br from-[#057DCD] via-primary to-[#1D4ED8] rounded-full flex items-center justify-center shadow-2xl"
                  >
                    <Crown className="w-10 h-10 text-white" />
                  </motion.div>
                  <motion.div
                    animate={{
                      scale: [1, 1.3, 1],
                      opacity: [0.5, 0.8, 0.5],
                    }}
                    transition={{
                      duration: 2,
                      repeat: Infinity,
                      ease: "easeInOut",
                    }}
                    className="absolute inset-0 w-20 h-20 bg-primary/40 rounded-full blur-xl"
                  />
                </div>
              </motion.div>

              {/* Success Message */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 }}
                className="space-y-3"
              >
                <h3 className="text-3xl font-bold text-foreground">
                  🎉 Welcome to Premium!
                </h3>
                <p className="text-base text-muted-foreground">
                  You've unlocked your college success toolkit
                </p>
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: "100%" }}
                  transition={{ delay: 0.6, duration: 0.8 }}
                  className="h-1.5 bg-gradient-to-r from-[#057DCD] via-primary to-[#1D4ED8] rounded-full mx-auto max-w-48"
                />
              </motion.div>

              {/* Feature Grid */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.8 }}
                className="grid grid-cols-2 gap-4 max-w-md mx-auto pt-2"
              >
                {[
                  {
                    icon: Target,
                    title: "SAT Coach",
                    desc: "Practice tests",
                    gradient: "from-blue-500 to-blue-600",
                  },
                  {
                    icon: PenTool,
                    title: "Essay Genie",
                    desc: "Perfect essays",
                    gradient: "from-purple-500 to-purple-600",
                  },
                  {
                    icon: MessageSquare,
                    title: "Unlimited Chat",
                    desc: "24/7 AI assistant",
                    gradient: "from-emerald-500 to-emerald-600",
                  },
                  {
                    icon: TrendingUp,
                    title: "Smart Recs",
                    desc: "AI-powered",
                    gradient: "from-amber-500 to-amber-600",
                  },
                ].map((feature, index) => (
                  <motion.div
                    key={feature.title}
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{
                      delay: 1 + index * 0.1,
                      type: "spring",
                      stiffness: 150,
                    }}
                    whileHover={{
                      scale: 1.05,
                      y: -4,
                      transition: { duration: 0.2 },
                    }}
                    className="relative group"
                  >
                    <div className="bg-card rounded-xl p-4 border border-border shadow-sm hover:shadow-md transition-all duration-300 hover:border-primary/30">
                      <div
                        className={`w-10 h-10 bg-gradient-to-br ${feature.gradient} rounded-xl flex items-center justify-center mb-3 mx-auto shadow-lg`}
                      >
                        <feature.icon className="w-5 h-5 text-white" />
                      </div>
                      <h4 className="font-semibold text-foreground text-sm mb-1">
                        {feature.title}
                      </h4>
                      <p className="text-xs text-muted-foreground/80">
                        {feature.desc}
                      </p>
                    </div>
                  </motion.div>
                ))}
              </motion.div>

              {/* Premium Badge */}
              <motion.div
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 1.5 }}
                className="flex justify-center pt-2"
              >
                <div className="relative inline-flex">
                  <div className="bg-gradient-to-r from-[#057DCD] to-[#1D4ED8] text-white px-6 py-2 rounded-full text-sm font-bold shadow-lg">
                    ✨ Premium Member ✨
                  </div>
                  <motion.div
                    animate={{
                      scale: [1, 1.1, 1],
                      opacity: [0.4, 0.7, 0.4],
                    }}
                    transition={{
                      duration: 2,
                      repeat: Infinity,
                      ease: "easeInOut",
                    }}
                    className="absolute -inset-1 bg-gradient-to-r from-[#057DCD] to-[#1D4ED8] rounded-full blur-md -z-10"
                  />
                </div>
              </motion.div>

              {/* Call to Action */}
              <motion.div
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 2 }}
                className="pt-2"
              >
                <Button
                  onClick={handleProceed}
                  disabled={isRevalidating}
                  className="w-full bg-gradient-to-r from-[#057DCD] to-[#1D4ED8] hover:from-[#046BB8] hover:to-[#1a45c4] text-white font-semibold py-3 px-6 rounded-lg shadow-lg hover:shadow-xl transition-all duration-300 disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {isRevalidating ? (
                    <div className="flex items-center justify-center gap-2">
                      <div className="animate-spin rounded-full h-4 w-4 border-2 border-white/30 border-t-white"></div>
                      <span>Activating Premium...</span>
                    </div>
                  ) : (
                    <div className="flex items-center justify-center gap-2">
                      <Rocket className="w-4 h-4" />
                      <span>Start Your Success Journey</span>
                    </div>
                  )}
                </Button>
              </motion.div>

              {/* Subtle Thank You */}
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 2.5 }}
                className="text-sm text-muted-foreground/70 pb-2"
              >
                Thank you for investing in your future! 🚀
              </motion.p>
            </div>
          </motion.div>
        </div>
      )}

      {paymentStatus === "error" && (
        <div className="space-y-3">
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Payment Failed</AlertTitle>
            <AlertDescription>
              {paymentError ||
                "There was an issue with your payment. Please try again."}
            </AlertDescription>
          </Alert>
          <Button
            onClick={handleRetryPayment}
            className="w-full bg-primary hover:bg-primary/90 text-primary-foreground"
          >
            Try Again
          </Button>
        </div>
      )}

      {paymentStatus === "processing" && (
        <Alert>
          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-primary"></div>
          <AlertTitle>Processing Payment...</AlertTitle>
          <AlertDescription>
            Please wait while we verify your payment.
          </AlertDescription>
        </Alert>
      )}

      {/* Financing Info Banner */}
      {paymentStatus === "idle" && clientSecret && (
        <div className="mb-4 bg-gradient-to-r from-blue-50/50 to-purple-50/50 dark:from-blue-950/10 dark:to-purple-950/10 rounded-lg p-3 border border-blue-200/30 dark:border-blue-800/20">
          <div className="flex items-center justify-center gap-2 text-sm">
            <CreditCard className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <span className="text-blue-800 dark:text-blue-200">
              <span className="font-medium">Pay as low as</span>{" "}
              <span className="font-semibold">
                $
                {getMonthlyPayment(
                  paymentOption === "bundle"
                    ? getBundlePrice(selectedGrade)
                    : PLANS.YEARLY.price
                )}
                /mo
              </span>{" "}
              for upto 36 months with Affirm & Klarna*
            </span>
          </div>
        </div>
      )}

      {/* Stripe Checkout */}
      {paymentStatus === "idle" && (
        <div className="min-h-[360px] sm:h-[420px] overflow-y-auto">
          {clientSecret && (
            <EmbeddedCheckoutProvider
              stripe={stripePromise}
              options={{ clientSecret }}
            >
              <EmbeddedCheckout />
            </EmbeddedCheckoutProvider>
          )}
        </div>
      )}
    </motion.div>
  );

  // Nudge Popup Component
  const renderNudgePopup = () => {
    const plan = bundlePlans.find(
      (p) => p.gradeOrder === parseInt(selectedGrade) - 8
    );
    if (!plan) return null;

    return (
      <Dialog open={showNudgePopup} onOpenChange={setShowNudgePopup}>
        <DialogContent className="sm:max-w-[480px] p-0 overflow-hidden rounded-2xl">
          <DialogTitle className="sr-only">Bundle Savings Offer</DialogTitle>
          <div className="p-6">
            {/* Header */}
            <div className="text-center mb-6">
              <div className="mx-auto w-16 h-16 bg-gradient-to-br from-amber-400 to-orange-500 rounded-full flex items-center justify-center mb-4">
                <AlertCircle className="h-8 w-8 text-white" />
              </div>
              <h3 className="text-2xl font-bold text-foreground mb-2">
                Wait! You're Missing Out
              </h3>
              <p className="text-muted-foreground">
                Save big with our bundle plan
              </p>
            </div>

            {/* Savings Comparison */}
            <div className="space-y-4 mb-6">
              {/* Single Plan */}
              <div className="p-4 bg-muted/50 rounded-xl border border-border">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium text-muted-foreground">
                    Single Year Plan
                  </span>
                  <Badge variant="outline" className="text-xs">
                    Current Selection
                  </Badge>
                </div>
                <div className="text-2xl font-bold text-foreground">
                  ${PLANS.YEARLY.price}
                  <span className="text-sm font-normal text-muted-foreground ml-1">
                    /year
                  </span>
                </div>
              </div>

              {/* Bundle Plan */}
              <div className="p-4 bg-gradient-to-br from-primary/10 to-primary/5 rounded-xl border-2 border-primary/30 relative overflow-hidden">
                <div className="absolute top-2 right-2">
                  <Badge className="bg-gradient-to-r from-amber-500 to-orange-500 text-white border-0 font-bold">
                    SAVE ${plan.savings}
                  </Badge>
                </div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium text-primary">
                    {plan.name}
                  </span>
                </div>
                <div className="mb-3">
                  <div className="text-2xl font-bold text-foreground">
                    ${plan.price}
                    <span className="text-sm font-normal text-muted-foreground ml-1">
                      one-time
                    </span>
                  </div>
                  <div className="text-xs text-muted-foreground line-through">
                    Original: ${plan.originalPrice}
                  </div>
                </div>
                <div className="flex items-center gap-2 text-sm text-primary font-medium">
                  <Check className="h-4 w-4" />
                  <span>
                    {plan.grade} • {plan.duration} access
                  </span>
                </div>
              </div>
            </div>

            {/* Savings Highlight */}
            <div className="p-4 bg-gradient-to-r from-green-50 to-emerald-50 dark:from-green-950/20 dark:to-emerald-950/20 rounded-xl border border-green-200 dark:border-green-800 mb-6">
              <div className="flex items-center gap-3">
                <div className="flex-shrink-0 w-10 h-10 bg-green-500 rounded-full flex items-center justify-center">
                  <TrendingUp className="h-5 w-5 text-white" />
                </div>
                <div>
                  <p className="text-sm font-bold text-green-900 dark:text-green-100">
                    You'll save ${plan.savings} with the bundle!
                  </p>
                  <p className="text-xs text-green-700 dark:text-green-300">
                    That's {plan.discount}% off for {plan.duration} of premium
                    access
                  </p>
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="space-y-3">
              <Button
                onClick={() => {
                  setShowNudgePopup(false);
                  setPaymentOption("bundle");
                  handlePayment("bundle", true);
                }}
                className="w-full bg-gradient-to-r from-primary to-primary/90 hover:from-primary/90 hover:to-primary text-primary-foreground font-bold py-3 shadow-lg hover:shadow-xl transition-all"
              >
                Switch to Bundle & Save ${plan.savings}
              </Button>
              <Button
                onClick={() => {
                  setShowNudgePopup(false);
                  handlePayment("subscription", true);
                }}
                variant="outline"
                className="w-full"
              >
                Continue with Single Year
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    );
  };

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
      {renderNudgePopup()}
    </>
  );
}
