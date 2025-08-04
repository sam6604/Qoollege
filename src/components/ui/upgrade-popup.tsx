"use client";

import { useState, useEffect } from "react";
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
import { useSearchParams } from "next/navigation";
import { stripeConfig, PLANS, BUNDLES } from "@/config/stripe";
import { fetchWithAuth } from "@/lib/api";
import type { User } from "@/types/user";
import toast from "react-hot-toast";

// Initialize Stripe
const stripePromise = loadStripe(stripeConfig.publishableKey);

interface UpgradePopupProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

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
  const { data: session, update } = useSession();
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

  // Check for session_id in URL (after Stripe redirect)
  useEffect(() => {
    const sessionId = searchParams.get("session_id");

    if (sessionId && isOpen) {
      setIsProcessing(true);

      // Verify the payment status
      fetch(`/api/verify-payment?session_id=${sessionId}`)
        .then((res) => res.json())
        .then(async (data) => {
          setIsProcessing(false);

          if (data.status === "complete") {
            setPaymentStatus("success");
            toast.success("Payment successful! Welcome to Premium!");

            // Update the session with subscription information
            try {
              await update({
                scidUpdate: data.customer,
                isActiveUpdate: true,
              });

              // Call onSuccess to handle any parent component updates
              if (onSuccess) {
                setTimeout(() => {
                  onSuccess();
                }, 2000);
              }
            } catch (error) {
              console.error("Failed to update session:", error);
              setPaymentError(
                "Payment was successful, but we couldn't update your account. Please contact support."
              );
            }
          } else {
            setPaymentStatus("error");
            setPaymentError(
              data.message ||
                "Payment could not be completed. Please try again."
            );
          }
        })
        .catch((err) => {
          console.error("Payment verification error:", err);
          setIsProcessing(false);
          setPaymentStatus("error");
          setPaymentError(
            "Failed to verify payment status. Please contact support."
          );
        });
    }
  }, [searchParams, isOpen, onSuccess, update]);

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
          paymentMode:
            currentPaymentOption === "subscription"
              ? "subscription"
              : "payment",
          grade: selectedGrade,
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
    setCurrentView("pricing");
    setPaymentStatus("idle");
    setPaymentError(null);
    setClientSecret(null);
    onClose();
  };

  const handleBackTopricing = () => {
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
      className="space-y-6"
    >
      {/* Header */}
      <div className="text-center space-y-2">
        <div className="flex items-center justify-center mb-4">
          <div className="p-3 bg-main rounded-full">
            <Crown className="h-6 w-6 text-white" />
          </div>
        </div>
        <h2 className="text-2xl font-bold text-main">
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
            <div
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
            </div>

            {/* Subscription Option (only for grades 9-11) */}
            {selectedGrade !== "12" && (
              <div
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
              </div>
            )}
          </div>

          {/* Features */}
          <div className="bg-gray-50 rounded-lg p-4">
            <h4 className="font-medium text-gray-900 mb-3 flex items-center">
              <Star className="h-4 w-4 text-yellow-500 mr-2" />
              What's Included
            </h4>
            <div className="grid grid-cols-2 gap-2 text-sm">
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

          {/* Action Buttons */}
          <div className="flex gap-3 pt-2">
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
              disabled={isProcessing}
            >
              Maybe Later
            </Button>
          </div>

          {/* Trust Indicators */}
          <div className="flex items-center justify-center gap-4 text-xs text-gray-500 pt-2 border-t">
            <div className="flex items-center">
              <Shield className="h-3 w-3 mr-1 text-green-500" />
              Secure Payment
            </div>
            <div className="flex items-center">
              <CreditCard className="h-3 w-3 mr-1 text-blue-500" />
              Powered by Stripe
            </div>
            <div className="flex items-center">
              <Check className="h-3 w-3 mr-1 text-green-500" />
              30-Day Guarantee
            </div>
          </div>
        </motion.div>
      )}

      {/* Payment Status Alerts */}
      {paymentStatus === "error" && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Payment Failed</AlertTitle>
          <AlertDescription>
            {paymentError ||
              "There was an issue with your payment. Please try again."}
          </AlertDescription>
        </Alert>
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
      className="space-y-4"
    >
      {/* Header */}
      <div className="flex items-center gap-3 pb-4 border-b">
        <Button
          onClick={handleBackTopricing}
          variant="outline"
          size="sm"
          className="p-2"
        >
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <h3 className="font-semibold text-gray-900">Complete Your Payment</h3>
          <p className="text-sm text-gray-600">
            Grade {selectedGrade}{" "}
            {paymentOption === "bundle" ? "Bundle" : "Subscription"} - $
            {getBundlePrice(selectedGrade)}
          </p>
        </div>
      </div>

      {/* Payment Status Alerts */}
      {paymentStatus === "success" && (
        <Alert className="bg-green-50 border-green-200">
          <CheckCircle2 className="h-4 w-4 text-green-600" />
          <AlertTitle className="text-green-800">
            Payment Successful!
          </AlertTitle>
          <AlertDescription className="text-green-700">
            Welcome to Premium! Redirecting you to your dashboard...
          </AlertDescription>
        </Alert>
      )}

      {paymentStatus === "error" && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Payment Failed</AlertTitle>
          <AlertDescription>
            {paymentError ||
              "There was an issue with your payment. Please try again."}
          </AlertDescription>
        </Alert>
      )}

      {/* Stripe Checkout */}
      <div className="h-[400px] overflow-y-auto">
        {clientSecret && (
          <EmbeddedCheckoutProvider
            stripe={stripePromise}
            options={{ clientSecret }}
          >
            <EmbeddedCheckout />
          </EmbeddedCheckoutProvider>
        )}
      </div>
    </motion.div>
  );

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[500px] p-0 overflow-hidden">
        <DialogTitle className="sr-only">
          {currentView === "pricing"
            ? "Upgrade to Premium"
            : "Complete Payment"}
        </DialogTitle>
        <div className="p-6">
          <AnimatePresence mode="wait">
            {currentView === "pricing"
              ? renderPricingView()
              : renderPaymentView()}
          </AnimatePresence>
        </div>
      </DialogContent>
    </Dialog>
  );
}
