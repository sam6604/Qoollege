"use client";

import { motion } from "framer-motion";
import {
  Check,
  AlertCircle,
  Shield,
  CreditCard,
  Zap,
  Star,
  Crown,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { PLANS } from "@/config/stripe";

interface PricingViewProps {
  selectedGrade: string;
  paymentOption: "subscription" | "bundle";
  isProcessing: boolean;
  paymentStatus: "idle" | "processing" | "success" | "error";
  paymentError: string | null;
  onGradeChange: (grade: string) => void;
  onPaymentOptionChange: (option: "subscription" | "bundle") => void;
  onPayment: () => void;
  onClose: () => void;
  onRetryPayment: () => void;
  getBundleDiscount: (grade: string) => number;
  getOriginalPrice: (grade: string) => number;
  getBundlePrice: (grade: string) => number;
  getSavingsAmount: (grade: string) => number;
  getMonthlyEquivalent: (grade: string) => string;
  getSubscriptionMonthly: () => string;
  getMonthlyPayment: (totalPrice: number, months?: number) => number;
}

export function PricingView({
  selectedGrade,
  paymentOption,
  isProcessing,
  paymentStatus,
  paymentError,
  onGradeChange,
  onPaymentOptionChange,
  onPayment,
  onClose,
  onRetryPayment,
  getBundleDiscount,
  getOriginalPrice,
  getBundlePrice,
  getSavingsAmount,
  getMonthlyEquivalent,
  getSubscriptionMonthly,
  getMonthlyPayment,
}: PricingViewProps) {
  return (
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
        <Select value={selectedGrade} onValueChange={onGradeChange}>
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
              onClick={() => onPaymentOptionChange("bundle")}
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
                      <span>{getMonthlyEquivalent(selectedGrade)}</span>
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
                onClick={() => onPaymentOptionChange("subscription")}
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
                        <span>{getSubscriptionMonthly()}</span>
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
                onClick={onPayment}
                className="flex-1 bg-primary hover:bg-primary/90 text-primary-foreground font-medium py-3"
                disabled={isProcessing}
              >
                {isProcessing ? (
                  <div className="flex items-center justify-center">
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-primary-foreground mr-2"></div>
                    Processing...
                  </div>
                ) : (
                  `Start at $${paymentOption === "bundle" ? getMonthlyEquivalent(selectedGrade) : getSubscriptionMonthly()}/mo`
                )}
              </Button>
              <Button
                onClick={onClose}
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
                onClick={onRetryPayment}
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
}
