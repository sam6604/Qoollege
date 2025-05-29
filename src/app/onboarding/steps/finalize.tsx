"use client";

import { useState, useEffect } from "react";
import { Check, Lock, Info, AlertCircle, CheckCircle2 } from "lucide-react";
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

// Initialize Stripe
const stripePromise = loadStripe(
  process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY!
);

// Plan options
const PLANS = {
  MONTHLY: {
    id: "price_1R5mSSH0AZ0lbQpwsl1MZUEZ",
    price: 99,
    period: "month",
    savings: null,
  },
  YEARLY: {
    id: "price_1R5onQH0AZ0lbQpwPYl3YsGY",
    price: 899,
    period: "year",
    savings: "25%", // Compared to paying monthly for a year
  },
};

export default function Finalize({ onComplete, onBack }: any) {
  const [isProcessing, setIsProcessing] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [paymentStatus, setPaymentStatus] = useState<
    "idle" | "processing" | "success" | "error"
  >("idle");
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [selectedPlan, setSelectedPlan] = useState<"MONTHLY" | "YEARLY">(
    "YEARLY"
  ); // Default to yearly

  const searchParams = useSearchParams();
  const router = useRouter();
  const { data: session, update } = useSession();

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
          priceId: PLANS[selectedPlan].id,
          email: session?.user?.email,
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
      title: "Unlimited University Insights",
      description:
        "Access comprehensive profiles, admission statistics, and insider information for all universities in our extensive database.",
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
        subHeading="We've found universities that match your profile"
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
                personalized recommendations...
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

          {/* Masked Universities Section */}
          <div className="space-y-4">
            <h3 className="text-lg font-medium">
              Your Recommended Universities
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="relative rounded-lg overflow-hidden">
                  <div className="aspect-[16/9] md:aspect-[4/3] bg-gray-200 relative">
                    <Image
                      src={`/placeholder.svg?height=150&width=200`}
                      alt="University"
                      width={200}
                      height={150}
                      className="w-full h-full object-cover"
                    />
                    {/* Blur overlay */}
                    <div className="absolute inset-0 backdrop-blur-md bg-white/30 flex items-center justify-center">
                      <Lock className="h-10 w-10 text-gray-700" />
                    </div>
                  </div>
                  <div className="p-2 bg-white border border-gray-200 rounded-b-lg">
                    <div className="h-4 w-3/4 bg-gray-200 rounded mb-1"></div>
                    <div className="h-3 w-1/2 bg-gray-200 rounded"></div>
                  </div>
                </div>
              ))}
            </div>
            <p className="text-sm text-gray-500 italic text-center">
              Plus many more recommendations tailored to your profile!
            </p>
          </div>

          {/* Subscription Box */}
          <div className="border border-gray-200 rounded-xl p-6 bg-white shadow-sm">
            <div className="flex flex-col md:flex-row gap-8">
              {/* Features */}
              <div className="flex-1 space-y-4">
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

                <Tabs
                  defaultValue="YEARLY"
                  value={selectedPlan}
                  onValueChange={(value) =>
                    setSelectedPlan(value as "MONTHLY" | "YEARLY")
                  }
                  className="w-full"
                >
                  <TabsList className="grid grid-cols-2 mb-6">
                    <TabsTrigger value="MONTHLY">Monthly</TabsTrigger>
                    <TabsTrigger value="YEARLY" className="relative">
                      Yearly
                      <Badge className="absolute -top-3 -right-3 bg-green-600 text-white text-xs px-2 py-0.5">
                        Best Value
                      </Badge>
                    </TabsTrigger>
                  </TabsList>

                  <TabsContent value="MONTHLY" className="mt-0">
                    <div className="text-center mb-4">
                      <h3 className="text-2xl font-bold">
                        ${PLANS.MONTHLY.price}
                        <span className="text-lg font-normal text-gray-500">
                          /{PLANS.MONTHLY.period}
                        </span>
                      </h3>
                      <p className="text-gray-600 mt-1">
                        Unlock all premium features with monthly billing
                      </p>
                    </div>
                  </TabsContent>

                  <TabsContent value="YEARLY" className="mt-0">
                    <div className="text-center mb-4">
                      <h3 className="text-2xl font-bold">
                        ${PLANS.YEARLY.price}
                        <span className="text-lg font-normal text-gray-500">
                          /{PLANS.YEARLY.period}
                        </span>
                      </h3>
                      <p className="text-gray-600 mt-1">
                        Save {PLANS.YEARLY.savings} compared to monthly billing
                      </p>
                    </div>
                  </TabsContent>
                </Tabs>

                <motion.div
                  // whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className="w-full"
                >
                  <Button
                    onClick={handlePayment}
                    className="w-full py-6 text-lg bg-main hover:bg-main/90 rounded-full"
                    disabled={isProcessing || paymentStatus === "success"}
                  >
                    {isProcessing ? "Processing..." : "Unlock Premium Access"}
                  </Button>
                </motion.div>
                <p className="text-xs text-gray-500">
                  Cancel anytime. No long-term commitment required.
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
                  to my dream university thanks to the guidance."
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
