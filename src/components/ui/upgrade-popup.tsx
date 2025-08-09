"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Check,
  AlertCircle,
  CheckCircle2,
  Shield,
  CreditCard,
  Zap,
  Star,
  X,
  ArrowLeft,
  Crown,
  Target,
  PenTool,
  MessageSquare,
  TrendingUp,
  Rocket,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { useSession } from "next-auth/react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { stripeConfig, PLANS, BUNDLES } from "@/config/stripe";
import { fetchWithAuth } from "@/lib/api";
import type { User } from "@/types/user";
import toast from "react-hot-toast";
import ConfettiExplosion from "react-confetti-explosion";

// Initialize Stripe
const stripePromise = loadStripe(stripeConfig.publishableKey);

interface UpgradePopupProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

// Internal status to know if the dialog is locked (cannot be closed)
type LockState = {
  isLocked: boolean;
};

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
  const discountMap: Record<string, number> = {
    "9": 20,
    "10": 20,
    "11": 20,
    "12": 0,
  };
  return discountMap[grade] || 0;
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
  const originalPrice = getOriginalPrice(grade);
  const bundlePrice = getBundlePrice(grade);
  return originalPrice - bundlePrice;
};

export function UpgradePopup({
  isOpen,
  onClose,
  onSuccess,
}: UpgradePopupProps) {
  // Session
  const { data: session, update } = useSession();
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
      if (session?.backendToken && isOpen) {
        try {
          const response = await fetchWithAuth(
            `${process.env.NEXT_PUBLIC_API_URL}/api/v1/users/me`,
            { method: "GET" },
            session.backendToken
          );
          if (response.ok) {
            const userData: User = await response.json();
            if (userData.current_grade) {
              const grade = String(userData.current_grade);
              setSelectedGrade(grade);
              if (grade === "12") {
                setPaymentOption("bundle");
              }
            }
          }
        } catch (error) {
          console.error("Failed to fetch user data:", error);
        }
      }
    };
    fetchUserData();
  }, [session, isOpen]);

  // Payment completion checker - polls for payment status when we have a session_id
  const checkPaymentCompletion = useCallback(
    async (sessionId: string) => {
      // Prevent duplicate processing of the same session ID
      if (processedSessionIds.current.has(sessionId)) {
        console.log(`Session ${sessionId} already processed, skipping...`);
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

          // Update the session with subscription information
          try {
            // Fallback: if customer is null, re-fetch session directly from Stripe verify route again
            const customerId = data.customer || null;
            console.log("Updating session with customer:", customerId);

            const updateResult = await update({
              scidUpdate: customerId || "",
              isActiveUpdate: true,
            });

            console.log("Session update result:", updateResult);

            // Keep dialog open to show success screen; defer URL cleanup until Proceed
          } catch (error) {
            console.error("Failed to update session:", error);
            setPaymentStatus("error");
            setPaymentError(
              "Payment was successful, but we couldn't update your account. Please contact support."
            );
          }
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
    },
    [update, router]
  );

  // Handle return from Stripe checkout – verify payment regardless of the
  // current dialog state. If successful, open the dialog, show success UI, and
  // update the session.
  useEffect(() => {
    const sessionId = searchParams.get("session_id");

    if (sessionId && !processedSessionIds.current.has(sessionId)) {
      checkPaymentCompletion(sessionId);
    }
  }, [searchParams, checkPaymentCompletion]);

  // Save grade to backend when changed
  const handleGradeChange = async (newGrade: string) => {
    setSelectedGrade(newGrade);

    if (newGrade === "12") {
      setPaymentOption("bundle");
    }

    if (session?.backendToken) {
      try {
        const response = await fetchWithAuth(
          `${process.env.NEXT_PUBLIC_API_URL}/api/v1/users/me/grade`,
          {
            method: "PATCH",
            body: JSON.stringify({ current_grade: newGrade }),
          },
          session.backendToken
        );

        if (response.ok) {
          toast.success("Grade updated successfully");
        } else {
          toast.error("Failed to update grade");
        }
      } catch (error) {
        console.error("Error updating grade:", error);
        toast.error("Error updating grade");
      }
    }
  };

  const handlePayment = async (
    selectedPaymentOption?: "subscription" | "bundle"
  ) => {
    const currentPaymentOption = selectedPaymentOption || paymentOption;
    setPaymentOption(currentPaymentOption);
    setIsProcessing(true);
    // Lock the dialog for the rest of the flow until success + proceed
    setLockState({ isLocked: true });
    setPaymentStatus("processing");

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
          email: session?.user?.email,
          // Pass PromoteKit referral if available (parity with onboarding finalize)
          promotekitReferral:
            typeof window !== "undefined" && (window as any).promotekit_referral
              ? (window as any).promotekit_referral
              : undefined,
          paymentMode:
            currentPaymentOption === "subscription"
              ? "subscription"
              : "payment",
          grade: selectedGrade,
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
    if (lockState.isLocked) return;
    setCurrentView("pricing");
    setPaymentStatus("idle");
    setPaymentError(null);
    setClientSecret(null);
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
  const handleProceed = () => {
    setLockState({ isLocked: false });
    setCurrentView("pricing");
    setPaymentStatus("idle");
    setPaymentError(null);
    setClientSecret(null);
    // Clean up URL now that user has seen success state
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete("session_id");
      router.replace(url.pathname + url.search, { scroll: false });
    } catch {}
    // Refresh session/UI after closing to reflect premium
    setDialogOpen(false);
    onClose();
    if (onSuccess) onSuccess();
    router.refresh();
  };

  const handleBackTopricing = () => {
    if (lockState.isLocked) return; // Prevent navigating back when locked
    setCurrentView("pricing");
    setClientSecret(null);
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
          <div className="p-3 bg-main rounded-full shadow-md shadow-main/20">
            <Crown className="h-6 w-6 text-white" />
          </div>
        </div>
        <h2 className="text-2xl font-bold bg-gradient-to-r from-main to-blue-600 bg-clip-text text-transparent">
          Unlock Your College Success
        </h2>
        <p className="text-gray-600 text-sm">
          Get personalized guidance and advanced tools to maximize your college
          planning
        </p>
      </div>

      {/* Grade Selection */}
      <div className="space-y-3">
        <label className="text-sm font-medium text-gray-700">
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
            <div className="p-4 bg-main/10 rounded-lg border border-main/20">
              <div className="flex items-center gap-2 mb-2">
                <Zap className="h-4 w-4 text-main" />
                <span className="text-sm font-medium text-main uppercase tracking-wide">
                  Final Year Special
                </span>
              </div>
              <p className="text-sm text-gray-700">
                Last chance before graduation! Get everything you need for your
                final year.
              </p>
            </div>
          )}

          {/* Pricing Options */}
          <div className="grid gap-4">
            {/* Bundle Option */}
            <motion.div
              whileHover={{ y: -2, scale: 1.01 }}
              transition={{ type: "spring", stiffness: 200, damping: 20 }}
              className={`relative p-4 rounded-lg border-2 cursor-pointer transition-all ${
                paymentOption === "bundle"
                  ? "border-blue-500 bg-blue-50"
                  : "border-gray-200 hover:border-gray-300"
              }`}
              onClick={() => setPaymentOption("bundle")}
            >
              {getBundleDiscount(selectedGrade) > 0 && (
                <div className="absolute -top-3 left-4">
                  <Badge className="bg-green-600 text-white text-xs px-2 py-1">
                    {getBundleDiscount(selectedGrade)}% OFF
                  </Badge>
                </div>
              )}
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-semibold text-gray-900">
                    Grade {selectedGrade} Bundle
                    {selectedGrade === "12" ? " - Final Year Package" : ""}
                  </h3>
                  <p className="text-sm text-gray-600">
                    Valid until graduation • One-time payment
                  </p>
                  {getBundleDiscount(selectedGrade) > 0 && (
                    <p className="text-xs text-green-600 mt-1">
                      Save ${getSavingsAmount(selectedGrade)}!
                    </p>
                  )}
                </div>
                <div className="text-right">
                  {getBundleDiscount(selectedGrade) > 0 && (
                    <p className="text-sm text-gray-500 line-through">
                      ${getOriginalPrice(selectedGrade)}
                    </p>
                  )}
                  <p className="text-2xl font-bold text-gray-900">
                    ${getBundlePrice(selectedGrade)}
                  </p>
                </div>
              </div>
            </motion.div>

            {/* Subscription Option (only for grades 9-11) */}
            {selectedGrade !== "12" && (
              <motion.div
                whileHover={{ y: -2, scale: 1.01 }}
                transition={{ type: "spring", stiffness: 200, damping: 20 }}
                className={`p-4 rounded-lg border-2 cursor-pointer transition-all ${
                  paymentOption === "subscription"
                    ? "border-blue-500 bg-blue-50"
                    : "border-gray-200 hover:border-gray-300"
                }`}
                onClick={() => setPaymentOption("subscription")}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-semibold text-gray-900">
                      Single Grade Subscription
                    </h3>
                    <p className="text-sm text-gray-600">
                      Current grade only • Auto-renews yearly
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-2xl font-bold text-gray-900">
                      ${PLANS.YEARLY.price}
                    </p>
                    <p className="text-sm text-gray-600">per year</p>
                  </div>
                </div>
              </motion.div>
            )}
          </div>

          {/* Features */}
          <div className="bg-gray-50 rounded-lg p-4">
            <h4 className="font-medium text-gray-900 mb-3 flex items-center">
              <Star className="h-4 w-4 text-yellow-500 mr-2" />
              What's Included
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
              <div className="flex items-center">
                <Check className="h-4 w-4 text-green-500 mr-2" />
                Smart Recommendations
              </div>
              <div className="flex items-center">
                <Check className="h-4 w-4 text-green-500 mr-2" />
                24/7 AI Assistant
              </div>
              <div className="flex items-center">
                <Check className="h-4 w-4 text-green-500 mr-2" />
                Expert Mentorship
              </div>
              <div className="flex items-center">
                <Check className="h-4 w-4 text-green-500 mr-2" />
                College Database
              </div>
            </div>
          </div>

          {/* Sticky Action Area */}
          <div className="sticky -bottom-12 z-10 -mx-6 px-6 pt-2 pb-3 bg-white/80 backdrop-blur supports-[backdrop-filter]:bg-white/60 border-t">
            <div className="flex gap-3">
              <Button
                onClick={() => handlePayment()}
                className="flex-1 bg-main hover:bg-main/90 text-white font-medium py-3"
                disabled={isProcessing}
              >
                {isProcessing ? (
                  <div className="flex items-center justify-center">
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                    Processing...
                  </div>
                ) : (
                  `Get ${paymentOption === "bundle" ? "Bundle" : "Subscription"}`
                )}
              </Button>
              <Button
                onClick={handleClose}
                variant="outline"
                className="px-6"
                disabled={isProcessing || lockState.isLocked}
              >
                Maybe Later
              </Button>
            </div>
            <div className="flex items-center justify-center gap-4 text-xs text-gray-500 pt-2">
              <div className="flex items-center">
                <Shield className="h-3 w-3 mr-1 text-green-500" />
                Secure Payment
              </div>
              <div className="flex items-center">
                <CreditCard className="h-3 w-3 mr-1 text-blue-500" />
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
                className="w-full bg-main hover:bg-main/90 text-white"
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
        {!lockState.isLocked && (
          <Button
            onClick={handleBackTopricing}
            variant="outline"
            size="sm"
            className="p-2"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
        )}
        <div>
          <h3 className="font-semibold text-gray-900">Complete Your Payment</h3>
          <p className="text-sm text-gray-600">
            Grade {selectedGrade}{" "}
            {paymentOption === "bundle" ? "Bundle" : "Subscription"} - $
            {paymentOption === "bundle"
              ? getBundlePrice(selectedGrade)
              : PLANS.YEARLY.price}
          </p>
        </div>
      </div>

      {/* Payment Status Alerts */}
      {paymentStatus === "success" && (
        <div className="max-h-[80vh] overflow-y-auto">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, ease: "easeOut" }}
            className="space-y-4 relative overflow-hidden"
          >
            {/* Confetti Explosion */}
            {showConfetti && (
              <div className="pointer-events-none absolute inset-0 z-[100]">
                <div className="absolute top-6 left-1/2 -translate-x-1/2 z-[101]">
                  <ConfettiExplosion
                    force={0.7}
                    duration={3000}
                    particleCount={180}
                    colors={["#057DCD", "#1D4ED8", "#3B82F6", "#93C5FD"]}
                    zIndex={9999}
                    style={{ zIndex: 9999 }}
                  />
                </div>
                <div className="absolute top-10 left-8 z-[101]">
                  <ConfettiExplosion
                    force={0.5}
                    duration={2500}
                    particleCount={80}
                    colors={["#057DCD", "#1D4ED8", "#3B82F6", "#93C5FD"]}
                    zIndex={9999}
                    style={{ zIndex: 9999 }}
                  />
                </div>
                <div className="absolute top-10 right-8 z-[101]">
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
            <div className="relative z-10 text-center space-y-4 p-4">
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
                className="flex justify-center"
              >
                <div className="relative">
                  <motion.div
                    animate={{
                      scale: [1, 1.1, 1],
                      rotate: [0, 5, -5, 0],
                    }}
                    transition={{
                      duration: 2,
                      repeat: Infinity,
                      ease: "easeInOut",
                    }}
                    className="w-16 h-16 bg-gradient-to-br from-main to-blue-600 rounded-full flex items-center justify-center shadow-xl"
                  >
                    <Crown className="w-8 h-8 text-white" />
                  </motion.div>
                  <motion.div
                    animate={{
                      scale: [1, 1.2, 1],
                      opacity: [0.3, 0.6, 0.3],
                    }}
                    transition={{
                      duration: 2,
                      repeat: Infinity,
                      ease: "easeInOut",
                    }}
                    className="absolute inset-0 w-16 h-16 bg-main/20 rounded-full"
                  />
                </div>
              </motion.div>

              {/* Success Message */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 }}
                className="space-y-2"
              >
                <h3 className="text-2xl font-bold bg-gradient-to-r from-main to-blue-600 bg-clip-text text-transparent">
                  🎉 Welcome to Premium!
                </h3>
                <p className="text-base text-gray-700 font-medium">
                  You've unlocked your college success toolkit
                </p>
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: "100%" }}
                  transition={{ delay: 0.6, duration: 0.8 }}
                  className="h-1 bg-gradient-to-r from-main via-blue-500 to-green-500 rounded-full mx-auto max-w-40"
                />
              </motion.div>

              {/* Feature Grid */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.8 }}
                className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-sm mx-auto"
              >
                {[
                  {
                    icon: Target,
                    title: "SAT Coach",
                    desc: "For your practice!",
                    color: "from-blue-500 to-blue-600",
                  },
                  {
                    icon: PenTool,
                    title: "Essay Genie",
                    desc: "Perfect, authentic essays",
                    color: "from-main to-blue-500",
                  },
                  {
                    icon: MessageSquare,
                    title: "Unlimited Chat",
                    desc: "24/7 AI assistant",
                    color: "from-blue-500 to-emerald-600",
                  },
                  {
                    icon: TrendingUp,
                    title: "Curated Recommendations",
                    desc: "Powered by AI",
                    color: "from-blue-600 to-cyan-500",
                  },
                ].map((feature, index) => (
                  <motion.div
                    key={feature.title}
                    initial={{ opacity: 0, scale: 0.8, rotate: -5 }}
                    animate={{ opacity: 1, scale: 1, rotate: 0 }}
                    transition={{
                      delay: 1 + index * 0.1,
                      type: "spring",
                      stiffness: 150,
                    }}
                    whileHover={{
                      scale: 1.03,
                      y: -2,
                      transition: { duration: 0.2 },
                    }}
                    className="relative group cursor-pointer"
                  >
                    <div className="bg-white/90 backdrop-blur-sm rounded-lg p-3 border border-gray-200/50 shadow-md hover:shadow-lg transition-all duration-300">
                      <div
                        className={`w-8 h-8 bg-gradient-to-br ${feature.color} rounded-lg flex items-center justify-center mb-2 mx-auto group-hover:rotate-6 transition-transform`}
                      >
                        <feature.icon className="w-4 h-4 text-white" />
                      </div>
                      <h4 className="font-semibold text-gray-800 text-xs mb-1">
                        {feature.title}
                      </h4>
                      <p className="text-xs text-gray-600">{feature.desc}</p>
                    </div>

                    {/* Hover Glow Effect */}
                    <div className="absolute inset-0 bg-gradient-to-br from-main/5 to-blue-500/5 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300 -z-10 blur-lg" />
                  </motion.div>
                ))}
              </motion.div>

              {/* Premium Badge */}
              <motion.div
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 1.5 }}
                className="flex justify-center"
              >
                <div className="relative">
                  <motion.div
                    animate={{
                      rotate: [0, 3, -3, 0],
                    }}
                    transition={{
                      duration: 3,
                      repeat: Infinity,
                      ease: "easeInOut",
                    }}
                    className="bg-gradient-to-r from-main to-blue-600 text-white px-4 py-1.5 rounded-full text-sm font-bold shadow-lg"
                  >
                    ✨ Premium Member ✨
                  </motion.div>
                  <motion.div
                    animate={{
                      scale: [1, 1.05, 1],
                      opacity: [0.3, 0.6, 0.3],
                    }}
                    transition={{
                      duration: 2,
                      repeat: Infinity,
                      ease: "easeInOut",
                    }}
                    className="absolute inset-0 bg-main/20 rounded-full blur-md -z-10"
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
                  className="w-full bg-gradient-to-r from-main to-blue-600 hover:from-main/90 hover:to-blue-700 text-white font-bold py-3 px-6 rounded-lg shadow-lg hover:shadow-xl transform hover:scale-[1.02] transition-all duration-300"
                >
                  <Rocket className="w-4 h-4 mr-2" />
                  Start Your Success Journey
                </Button>
              </motion.div>

              {/* Subtle Thank You */}
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 2.5 }}
                className="text-sm text-gray-500 italic pb-2"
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
            className="w-full bg-main hover:bg-main/90 text-white"
          >
            Try Again
          </Button>
        </div>
      )}

      {paymentStatus === "processing" && (
        <Alert>
          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-main"></div>
          <AlertTitle>Processing Payment...</AlertTitle>
          <AlertDescription>
            Please wait while we verify your payment.
          </AlertDescription>
        </Alert>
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

  return (
    <Dialog
      open={dialogOpen}
      onOpenChange={(open) => {
        // Ignore attempts to close when locked
        if (!open && lockState.isLocked) return;
        if (!open) handleClose();
        else setDialogOpen(true);
      }}
    >
      <DialogContent
        className="sm:max-w-[640px] p-0 overflow-hidden rounded-xl max-h-[90vh] isolate"
        // Prevent outside click / esc key when locked
        onInteractOutside={(e) => lockState.isLocked && e.preventDefault()}
        onEscapeKeyDown={(e) => lockState.isLocked && e.preventDefault()}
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
  );
}
