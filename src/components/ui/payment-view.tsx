"use client";

import { motion } from "framer-motion";
import { AlertCircle, ArrowLeft, CreditCard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import {
  EmbeddedCheckoutProvider,
  EmbeddedCheckout,
} from "@stripe/react-stripe-js";
import { loadStripe } from "react-stripe-js";
import { stripeConfig, PLANS } from "@/config/stripe";
import { PaymentSuccessScreen } from "@/components/ui/payment-success-screen";

// Initialize Stripe
const stripePromise = loadStripe(stripeConfig.publishableKey);

interface PaymentViewProps {
  selectedGrade: string;
  paymentOption: "subscription" | "bundle";
  paymentStatus: "idle" | "processing" | "success" | "error";
  paymentError: string | null;
  clientSecret: string | null;
  showConfetti: boolean;
  isRevalidating: boolean;
  onBackToPricing: () => void;
  onRetryPayment: () => void;
  onProceed: () => void;
  getBundlePrice: (grade: string) => number;
  getMonthlyEquivalent: (grade: string) => string;
  getSubscriptionMonthly: () => string;
  getMonthlyPayment: (totalPrice: number, months?: number) => number;
}

export function PaymentView({
  selectedGrade,
  paymentOption,
  paymentStatus,
  paymentError,
  clientSecret,
  showConfetti,
  isRevalidating,
  onBackToPricing,
  onRetryPayment,
  onProceed,
  getBundlePrice,
  getMonthlyEquivalent,
  getSubscriptionMonthly,
  getMonthlyPayment,
}: PaymentViewProps) {
  return (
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
          onClick={onBackToPricing}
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
              ? getMonthlyEquivalent(selectedGrade)
              : getSubscriptionMonthly()}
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
        <PaymentSuccessScreen
          showConfetti={showConfetti}
          isRevalidating={isRevalidating}
          onProceed={onProceed}
        />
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
            onClick={onRetryPayment}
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
}
