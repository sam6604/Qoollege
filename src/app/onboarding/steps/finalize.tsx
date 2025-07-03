"use client";

import { useState, useEffect } from "react";
import { Check, Lock, Info, AlertCircle, CheckCircle2, Shield, CreditCard, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import OnboardingCard from "@/components/onboarding/card";
import { motion } from "framer-motion";
import toast from "react-hot-toast";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { loadStripe } from "react-stripe-js";
import {
  EmbeddedCheckoutProvider,
  EmbeddedCheckout,
} from "@stripe/react-stripe-js";
import { useSearchParams, useRouter } from "next/navigation";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { useSession } from "next-auth/react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import Image from "next/image";
import { stripeConfig, PLANS, BUNDLES } from "@/config/stripe";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { fetchWithAuth } from "@/lib/api";
import type { User } from "@/types/user";

// Initialize Stripe
const stripePromise = loadStripe(stripeConfig.publishableKey);

// Bundle pricing based on grade
const getBundlePrice = (grade: string): number => {
  const bundleMap: Record<string, number> = {
    "9": BUNDLES.GRADE_9.price,
    "10": BUNDLES.GRADE_10.price,
    "11": BUNDLES.GRADE_11.price,
    "12": BUNDLES.GRADE_12.price,
  };
  return bundleMap[grade] || 599;
};

// Get discount percentage for bundle
const getBundleDiscount = (grade: string): number => {
  const discountMap: Record<string, number> = {
    "9": 15,
    "10": 12,
    "11": 10,
    "12": 0, // No discount for Grade 12
  };
  return discountMap[grade] || 0;
};

// Get original price (before discount)
const getOriginalPrice = (grade: string): number => {
  const bundlePrice = getBundlePrice(grade);
  const discount = getBundleDiscount(grade);
  if (discount === 0) return bundlePrice;
  return Math.round(bundlePrice / (1 - discount / 100));
};

// Get bundle ID based on grade
const getBundleId = (grade: string): string => {
  const bundleIdMap: Record<string, string> = {
    "9": BUNDLES.GRADE_9.id,
    "10": BUNDLES.GRADE_10.id,
    "11": BUNDLES.GRADE_11.id,
    "12": BUNDLES.GRADE_12.id,
  };
  return bundleIdMap[grade] || "";
};

declare global {
  interface Window {
    promotekit_referral: any;
  }
}

export default function Finalize({ onComplete, onBack }: any) {
  const [isProcessing, setIsProcessing] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [paymentStatus, setPaymentStatus] = useState<
    "idle" | "processing" | "success" | "error"
  >("idle");
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [selectedGrade, setSelectedGrade] = useState<string>("");
  const [paymentOption, setPaymentOption] = useState<"subscription" | "bundle">(
    "bundle" // Changed default to bundle as it should be recommended
  );

  const searchParams = useSearchParams();
  const router = useRouter();
  const { data: session, update } = useSession();

  // Fetch user data to get grade
  useEffect(() => {
    const fetchUserData = async () => {
      if (session?.backendToken) {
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
              // For Grade 12, only bundle is available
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
  }, [session]);

  // Save grade to backend when changed
  const handleGradeChange = async (newGrade: string) => {
    setSelectedGrade(newGrade);
    
    // Auto-select bundle for Grade 12
    if (newGrade === "12") {
      setPaymentOption("bundle");
    }

    // Save grade to backend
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
          console.log("Grade updated successfully");
          toast.success("Grade updated successfully");
        } else {
          console.error("Failed to update grade:", response.status);
          toast.error("Failed to update grade");
        }
      } catch (error) {
        console.error("Error updating grade:", error);
        toast.error("Error updating grade");
      }
    }
  };

  // Check for session_id in URL (after Stripe redirect)
  useEffect(() => {
    const sessionId = searchParams.get("session_id");

    if (sessionId) {
      setIsProcessing(true);

      // Verify the payment status
      fetch(`/api/verify-payment?session_id=${sessionId}`)
        .then((res) => res.json())
        .then(async (data) => {
          setIsProcessing(false);

          if (data.status === "complete") {
            setPaymentStatus("success");

            // Update the session with subscription information
            try {
              console.log(
                "Updating session with subscription data:",
                data.subscription
              );

              // Try the update with the specific fields
              const updateResult = await update({
                scidUpdate: data.customer,
                isActiveUpdate: true,
              });

              console.log("Session update result:", updateResult);

              // Force a page reload to ensure the session is refreshed
              setTimeout(() => {
                onComplete({});
              }, 2000);
            } catch (error) {
              console.error("Failed to update session:", error);
              setPaymentError(
                "Payment was successful, but we couldn't update your account. Please contact support."
              );
            }

            // Wait a moment to show success message before proceeding
            setTimeout(() => {
              onComplete({});
            }, 2000);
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

      // Clean up the URL to remove the session_id
      // const url = new URL(window.location.href);
      // url.searchParams.delete("session_id");
      // router.replace(url.pathname + url.search);
    }

    // Check if we're returning after a session update
    const updated = searchParams.get("updated");
    if (updated === "true") {
      setPaymentStatus("success");
    }
  }, [searchParams, onComplete, router, update]);

  const handlePayment = async () => {
    setIsProcessing(true);
    setPaymentStatus("processing");

    try {
      const response = await fetch("/api/embedded-checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          priceId: paymentOption === "subscription" ? PLANS.YEARLY.id : getBundleId(selectedGrade),
          email: session?.user?.email,
          promotekitReferral: window.promotekit_referral,
          paymentMode: paymentOption === "subscription" ? "subscription" : "payment",
          grade: selectedGrade,
        }),
      });

      const data = await response.json();

      if (data.client_secret) {
        setClientSecret(data.client_secret);
        setIsCheckoutOpen(true);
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

  const handleDialogClose = () => {
    setIsCheckoutOpen(false);
  };

  const benefits = [
    {
      title: "Smart Recommendations That Matter",
      description:
        "Our advanced algorithm analyzes your unique profile to deliver truly relevant recommendations that align with your academic strengths, interests, and goals.",
    },
    {
      title: "Your 24/7 AI Companion",
      description:
        "Connect with your personal AI assistant anytime for instant guidance, thoughtful recommendations, and answers to all your educational questions.",
    },
    {
      title: "Expert Mentorship",
      description:
        "Receive customized advice from experienced mentors who understand your aspirations and can help navigate your educational path with confidence.",
    },
    {
      title: "Unlimited College Insights",
      description:
        "Access comprehensive profiles, admission statistics, and insider information for all colleges in our extensive database.",
    },
    {
      title: "Strategic Application Planning",
      description:
        "Get monthly strategy sessions to refine your application approach and maximize your chances of acceptance.",
    },
  ];

  return (
    <>
      <OnboardingCard
        heading="Unlock Your Personalized Recommendations"
        subHeading="We've found colleges that match your profile"
        onNext={onComplete}
        onBack={onBack}
        hideNextButton={true}
      >
        <div className="w-full max-w-8xl mx-auto px-4 py-2 space-y-8">

          {/* Payment Status Alerts */}
          {paymentStatus === "success" && (
            <Alert className="bg-green-50 border-green-200">
              <CheckCircle2 className="h-5 w-5 text-green-600" />
              <AlertTitle className="text-green-800">
                Payment Successful!
              </AlertTitle>
              <AlertDescription className="text-green-700">
                Thank you for your subscription. Redirecting you to your
                dashboard...
              </AlertDescription>
            </Alert>
          )}

          {paymentStatus === "error" && (
            <Alert variant="destructive">
              <AlertCircle className="h-5 w-5" />
              <AlertTitle>Payment Failed</AlertTitle>
              <AlertDescription>
                {paymentError ||
                  "There was an issue with your payment. Please try again."}
              </AlertDescription>
            </Alert>
          )}

          {/* Subscription Box */}
          <div className="border border-gray-200 rounded-xl p-6 bg-white shadow-sm">
            <div className="flex flex-col md:flex-row gap-8">
              {/* Features */}
              <div className="flex-1 space-y-4">
          {/* Grade Selection */}
          <div className="w-full max-w-md">
            <label className="text-sm font-medium text-gray-700 block mb-2">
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
                <h3 className="text-xl font-semibold">
                  Premium Membership Benefits
                </h3>
                <TooltipProvider>
                  <ul className="space-y-3">
                    {benefits.map((benefit, index) => (
                      <li key={index} className="flex items-start gap-2">
                        <Check className="h-5 w-5 text-green-500 mt-0.5 flex-shrink-0" />
                        <Tooltip delayDuration={300}>
                          <TooltipTrigger asChild>
                            <div className="flex items-center gap-1 cursor-help">
                              <span>{benefit.title}</span>
                              <Info className="h-4 w-4 text-gray-400" />
                            </div>
                          </TooltipTrigger>
                          <TooltipContent className="max-w-xs p-3">
                            <p>{benefit.description}</p>
                          </TooltipContent>
                        </Tooltip>
                      </li>
                    ))}
                  </ul>
                </TooltipProvider>
              </div>

              {/* Payment Plans */}
              <div className="flex-1 flex flex-col justify-center items-center text-center space-y-4 p-4 bg-gray-50 rounded-lg">
                <h3 className="text-xl font-semibold mb-2">Choose Your Plan</h3>

                {/* Payment Option Selection */}
                {selectedGrade && (
                  <Tabs
                    value={paymentOption}
                    onValueChange={(value) =>
                      setPaymentOption(value as "subscription" | "bundle")
                    }
                    className="w-full"
                  >
                    {selectedGrade === "12" ? (
                      <div className="text-center mb-4 p-4 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg border border-blue-200">
                        <div className="flex items-center justify-center mb-2">
                          <Zap className="h-5 w-5 text-blue-600 mr-2" />
                          <span className="text-sm font-medium text-blue-600 uppercase tracking-wide">Final Year Special</span>
                        </div>
                        <p className="text-lg font-semibold text-gray-800">
                          Last chance before graduation!
                        </p>
                        <p className="text-sm text-gray-600 mt-1">
                          Get everything you need for your final year - one payment, lifetime access
                        </p>
                      </div>
                    ) : (
                      <>
                        <TabsList className="grid grid-cols-2 mb-4">
                          <TabsTrigger value="bundle" className="relative">
                            <div className="flex items-center">
                              <CreditCard className="h-4 w-4 mr-2" />
                              Grade {selectedGrade} Bundle
                            </div>
                            <Badge className="absolute -top-3 -right-3 bg-green-600 text-white text-xs px-2 py-0.5">
                              💰 Best Value
                            </Badge>
                          </TabsTrigger>
                          <TabsTrigger value="subscription">
                            <div className="flex items-center">
                              <Lock className="h-4 w-4 mr-2" />
                              Yearly Plan
                            </div>
                          </TabsTrigger>
                        </TabsList>
                      </>
                    )}

                    {(selectedGrade === "12" || paymentOption === "bundle") && (
                      <TabsContent value="bundle" className="mt-0">
                        <div className="text-center mb-4">
                          {getBundleDiscount(selectedGrade) > 0 && (
                            <div className="mb-3 p-3 bg-green-50 rounded-lg border border-green-200">
                              <div className="flex items-center justify-center mb-2">
                                <span className="text-lg text-gray-500 line-through mr-3">
                                  ${getOriginalPrice(selectedGrade)}
                                </span>
                                <Badge className="bg-green-600 text-white px-3 py-1 text-sm font-bold">
                                  {getBundleDiscount(selectedGrade)}% OFF
                                </Badge>
                              </div>
                              <div className="text-center">
                                <p className="text-green-700 font-semibold text-lg">
                                  🎉 You save ${Math.floor(getOriginalPrice(selectedGrade) - getBundlePrice(selectedGrade))}!
                                </p>
                                <p className="text-green-600 text-sm mt-1">
                                  Limited time grade-based discount
                                </p>
                              </div>
                            </div>
                          )}
                          <h3 className="text-2xl font-bold">
                            ${getBundlePrice(selectedGrade)}
                            <span className="text-lg font-normal text-gray-500">
                              one-time
                            </span>
                          </h3>
                          <p className="text-gray-600 mt-1">
                            Complete Grade {selectedGrade} package
                          </p>
                          <p className="text-sm text-gray-500 mt-2">
                            • All Grade {selectedGrade} resources<br/>
                            • College prep materials<br/>
                            • Valid until graduation<br/>
                            • No recurring charges
                          </p>
                        </div>
                      </TabsContent>
                    )}

                    {selectedGrade !== "12" && (
                      <TabsContent value="subscription" className="mt-0">
                        <div className="text-center mb-4">
                          <h3 className="text-2xl font-bold">
                            ${PLANS.YEARLY.price}
                            <span className="text-lg font-normal text-gray-500">
                              /year
                            </span>
                          </h3>
                          <p className="text-gray-600 mt-1">
                            Full access to all features with yearly billing
                          </p>
                          <p className="text-sm text-gray-500 mt-2">
                            • Unlimited college recommendations<br/>
                            • 24/7 AI assistant access<br/>
                            • Expert mentorship sessions<br/>
                            • Auto-renews annually
                          </p>
                        </div>
                      </TabsContent>
                    )}
                  </Tabs>
                )}

                {!selectedGrade && (
                  <p className="text-sm text-gray-500 italic">
                    Please select your grade to see available plans
                  </p>
                )}

                <motion.div
                  // whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className="w-full"
                >
                  <Button
                    onClick={handlePayment}
                    className="w-full py-6 text-lg bg-main hover:bg-main/90 rounded-full font-semibold shadow-lg hover:shadow-xl transition-all duration-200"
                    disabled={isProcessing || paymentStatus === "success" || !selectedGrade}
                  >
                    {isProcessing ? (
                      <div className="flex items-center">
                        <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
                        Processing Payment...
                      </div>
                    ) : !selectedGrade ? (
                      "Select Your Grade First"
                    ) : paymentOption === "bundle" ? (
                      selectedGrade === "12" ? "Get Your Final Year Package" : `Get Grade ${selectedGrade} Bundle - Save ${getBundleDiscount(selectedGrade)}%`
                    ) : (
                      "Start Yearly Subscription"
                    )}
                  </Button>
                </motion.div>
                {/* Trust Indicators */}
                <div className="flex items-center justify-center space-x-4 text-xs text-gray-500 mt-3">
                  <div className="flex items-center">
                    <Shield className="h-4 w-4 mr-1 text-green-500" />
                    Secure Payment
                  </div>
                  <div className="flex items-center">
                    <CreditCard className="h-4 w-4 mr-1 text-blue-500" />
                    Powered by Stripe
                  </div>
                  <div className="flex items-center">
                    <Check className="h-4 w-4 mr-1 text-green-500" />
                    30-Day Guarantee
                  </div>
                </div>
                <p className="text-xs text-gray-500 mt-2 text-center">
                  {paymentOption === "bundle" ? "One-time payment • No recurring charges" : "Cancel anytime • No long-term commitment"}
                </p>
              </div>
            </div>
          </div>

          {/* Testimonials */}
          <div className="pt-4">
            <h3 className="text-lg font-medium mb-4">What Our Members Say</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 bg-gray-50 rounded-lg border border-gray-200">
                <p className="italic text-gray-700">
                  "The personalized recommendations were spot on! I got accepted
                  to my dream college thanks to the guidance."
                </p>
                <p className="mt-2 font-medium">- Sarah K.</p>
              </div>
              <div className="p-4 bg-gray-50 rounded-lg border border-gray-200">
                <p className="italic text-gray-700">
                  "The AI chatbot answered all my questions instantly. It was
                  like having a college counselor available 24/7."
                </p>
                <p className="mt-2 font-medium">- Michael T.</p>
              </div>
            </div>
          </div>
        </div>
      </OnboardingCard>

      {/* Stripe Checkout Dialog */}
      <Dialog open={isCheckoutOpen} onOpenChange={setIsCheckoutOpen}>
        <DialogContent className="sm:max-w-[600px] md:max-w-[800px] p-0 overflow-hidden">
          <DialogHeader className="p-6 pb-2">
            <DialogTitle className="text-xl">
              Complete Your Subscription
            </DialogTitle>
            <DialogDescription>
              Enter your payment details to unlock premium features.
            </DialogDescription>
          </DialogHeader>
          <div className="p-6 pt-2 h-[500px] md:h-[600px] overflow-y-auto">
            {clientSecret && (
              <EmbeddedCheckoutProvider
                stripe={stripePromise}
                options={{ clientSecret }}
              >
                <EmbeddedCheckout />
              </EmbeddedCheckoutProvider>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
