export default function WIP() {
  return <div>WIP</div>;
}

// "use client";

// import { useState, useEffect } from "react";
// import {
//   Check,
//   AlertCircle,
//   CheckCircle2,
//   Shield,
//   CreditCard,
//   Zap,
// } from "lucide-react";
// import { Button } from "@/components/ui/button";
// import OnboardingCard from "@/components/onboarding/card";
// import toast from "react-hot-toast";
// import {
//   Dialog,
//   DialogContent,
//   DialogHeader,
//   DialogTitle,
//   DialogDescription,
// } from "@/components/ui/dialog";
// import { loadStripe } from "react-stripe-js";
// import {
//   EmbeddedCheckoutProvider,
//   EmbeddedCheckout,
// } from "@stripe/react-stripe-js";
// import { useSearchParams, useRouter } from "next/navigation";
// import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
// import { useSession } from "next-auth/react";
// import { Badge } from "@/components/ui/badge";
// import { stripeConfig, PLANS, BUNDLES } from "@/config/stripe";
// import {
//   Select,
//   SelectContent,
//   SelectItem,
//   SelectTrigger,
//   SelectValue,
// } from "@/components/ui/select";
// import { fetchWithAuth } from "@/lib/api";
// import type { User } from "@/types/user";

// // Initialize Stripe
// const stripePromise = loadStripe(stripeConfig.publishableKey);

// // Bundle pricing based on grade
// const getBundlePrice = (grade: string): number => {
//   const bundleMap: Record<string, number> = {
//     "9": BUNDLES.GRADE_9.price,
//     "10": BUNDLES.GRADE_10.price,
//     "11": BUNDLES.GRADE_11.price,
//     "12": BUNDLES.GRADE_12.price,
//   };
//   return bundleMap[grade] || 999;
// };

// // Get discount percentage for bundle
// const getBundleDiscount = (grade: string): number => {
//   const discountMap: Record<string, number> = {
//     "9": 20,
//     "10": 20,
//     "11": 20,
//     "12": 0, // No discount for Grade 12
//   };
//   return discountMap[grade] || 0;
// };

// // Get original price (before discount)
// const getOriginalPrice = (grade: string): number => {
//   const bundleMap: Record<string, number> = {
//     "9": BUNDLES.GRADE_9.originalPrice,
//     "10": BUNDLES.GRADE_10.originalPrice,
//     "11": BUNDLES.GRADE_11.originalPrice,
//     "12": BUNDLES.GRADE_12.originalPrice,
//   };
//   return bundleMap[grade] || 999;
// };

// // Get bundle ID based on grade
// const getBundleId = (grade: string): string => {
//   const bundleIdMap: Record<string, string> = {
//     "9": BUNDLES.GRADE_9.id,
//     "10": BUNDLES.GRADE_10.id,
//     "11": BUNDLES.GRADE_11.id,
//     "12": BUNDLES.GRADE_12.id,
//   };
//   return bundleIdMap[grade] || "";
// };

// // Get grades covered by bundle
// const getBundleCoverage = (grade: string): string => {
//   const gradeNum = parseInt(grade);
//   if (gradeNum === 12) return "Grade 12";

//   const endGrade = 12;
//   const grades = [];
//   for (let i = gradeNum; i <= endGrade; i++) {
//     grades.push(`${i}th`);
//   }
//   return grades.join(", ");
// };

// // Get current academic year description
// const getCurrentAcademicYear = (): string => {
//   const currentDate = new Date();
//   const currentYear = currentDate.getFullYear();
//   const currentMonth = currentDate.getMonth() + 1; // JavaScript months are 0-indexed

//   // Academic year typically starts in July/August and ends in June/July
//   if (currentMonth >= 7) {
//     return `${currentYear}-${currentYear + 1}`;
//   } else {
//     return `${currentYear - 1}-${currentYear}`;
//   }
// };

// // Calculate monthly payment for buy now pay later (24 months)
// const getMonthlyPayment = (totalPrice: number): string => {
//   const monthlyAmount = totalPrice / 24;
//   return monthlyAmount.toFixed(2);
// };

// const getSavingsAmount = (grade: string): number => {
//   const originalPrice = getOriginalPrice(grade);
//   const bundlePrice = getBundlePrice(grade);
//   return originalPrice - bundlePrice;
// };

// declare global {
//   interface Window {
//     promotekit_referral: any;
//   }
// }

// export default function Finalize({ onComplete, onBack }: any) {
//   const [isProcessing, setIsProcessing] = useState(false);
//   const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
//   const [clientSecret, setClientSecret] = useState<string | null>(null);
//   const [paymentStatus, setPaymentStatus] = useState<
//     "idle" | "processing" | "success" | "error"
//   >("idle");
//   const [paymentError, setPaymentError] = useState<string | null>(null);
//   const [selectedGrade, setSelectedGrade] = useState<string>("");
//   const [paymentOption, setPaymentOption] = useState<"subscription" | "bundle">(
//     "bundle" // Changed default to bundle as it should be recommended
//   );

//   const searchParams = useSearchParams();
//   const router = useRouter();
//   const { data: session, update } = useSession();

//   // Fetch user data to get grade
//   useEffect(() => {
//     const fetchUserData = async () => {
//       if (session?.backendToken) {
//         try {
//           const response = await fetchWithAuth(
//             `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/users/me`,
//             { method: "GET" },
//             session.backendToken
//           );
//           if (response.ok) {
//             const userData: User = await response.json();
//             if (userData.current_grade) {
//               const grade = String(userData.current_grade);
//               setSelectedGrade(grade);
//               // For Grade 12, only bundle is available
//               if (grade === "12") {
//                 setPaymentOption("bundle");
//               }
//             }
//           }
//         } catch (error) {
//           console.error("Failed to fetch user data:", error);
//         }
//       }
//     };
//     fetchUserData();
//   }, [session]);

//   // Save grade to backend when changed
//   const handleGradeChange = async (newGrade: string) => {
//     setSelectedGrade(newGrade);

//     // Auto-select bundle for Grade 12
//     if (newGrade === "12") {
//       setPaymentOption("bundle");
//     }

//     // Save grade to backend
//     if (session?.backendToken) {
//       try {
//         const response = await fetchWithAuth(
//           `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/users/me/grade`,
//           {
//             method: "PATCH",
//             body: JSON.stringify({ current_grade: newGrade }),
//           },
//           session.backendToken
//         );

//         if (response.ok) {
//           console.log("Grade updated successfully");
//           toast.success("Grade updated successfully");
//         } else {
//           console.error("Failed to update grade:", response.status);
//           toast.error("Failed to update grade");
//         }
//       } catch (error) {
//         console.error("Error updating grade:", error);
//         toast.error("Error updating grade");
//       }
//     }
//   };

//   // Check for session_id in URL (after Stripe redirect)
//   useEffect(() => {
//     const sessionId = searchParams.get("session_id");

//     if (sessionId) {
//       setIsProcessing(true);

//       // Verify the payment status
//       fetch(`/api/verify-payment?session_id=${sessionId}`)
//         .then((res) => res.json())
//         .then(async (data) => {
//           setIsProcessing(false);

//           if (data.status === "complete") {
//             setPaymentStatus("success");

//             // Update the session with subscription information
//             try {
//               console.log(
//                 "Updating session with subscription data:",
//                 data.subscription
//               );

//               // Try the update with the specific fields
//               const updateResult = await update({
//                 scidUpdate: data.customer,
//                 isActiveUpdate: true,
//               });

//               console.log("Session update result:", updateResult);

//               // Force a page reload to ensure the session is refreshed
//               setTimeout(() => {
//                 onComplete({});
//               }, 2000);
//             } catch (error) {
//               console.error("Failed to update session:", error);
//               setPaymentError(
//                 "Payment was successful, but we couldn't update your account. Please contact support."
//               );
//             }

//             // Wait a moment to show success message before proceeding
//             setTimeout(() => {
//               onComplete({});
//             }, 2000);
//           } else {
//             setPaymentStatus("error");
//             setPaymentError(
//               data.message ||
//                 "Payment could not be completed. Please try again."
//             );
//           }
//         })
//         .catch((err) => {
//           console.error("Payment verification error:", err);
//           setIsProcessing(false);
//           setPaymentStatus("error");
//           setPaymentError(
//             "Failed to verify payment status. Please contact support."
//           );
//         });

//       // Clean up the URL to remove the session_id
//       // const url = new URL(window.location.href);
//       // url.searchParams.delete("session_id");
//       // router.replace(url.pathname + url.search);
//     }

//     // Check if we're returning after a session update
//     const updated = searchParams.get("updated");
//     if (updated === "true") {
//       setPaymentStatus("success");
//     }
//   }, [searchParams, onComplete, router, update]);

//   const handlePayment = async (
//     selectedPaymentOption?: "subscription" | "bundle"
//   ) => {
//     const currentPaymentOption = selectedPaymentOption || paymentOption;
//     setPaymentOption(currentPaymentOption);
//     setIsProcessing(true);
//     setPaymentStatus("processing");

//     try {
//       const response = await fetch("/api/embedded-checkout", {
//         method: "POST",
//         headers: {
//           "Content-Type": "application/json",
//         },
//         body: JSON.stringify({
//           priceId:
//             currentPaymentOption === "subscription"
//               ? PLANS.YEARLY.id
//               : getBundleId(selectedGrade),
//           email: session?.user?.email,
//           promotekitReferral: window.promotekit_referral,
//           paymentMode:
//             currentPaymentOption === "subscription"
//               ? "subscription"
//               : "payment",
//           grade: selectedGrade,
//           returnPath: "/onboarding", // Explicit return path for onboarding
//         }),
//       });

//       const data = await response.json();

//       if (data.client_secret) {
//         setClientSecret(data.client_secret);
//         setIsCheckoutOpen(true);
//         setPaymentStatus("idle");
//       } else {
//         setPaymentStatus("error");
//         setPaymentError("Failed to initialize payment. Please try again.");
//         toast.error("Failed to initialize payment. Please try again.");
//       }
//     } catch (error) {
//       console.error("Payment initialization error:", error);
//       setPaymentStatus("error");
//       setPaymentError("Failed to initialize payment. Please try again.");
//       toast.error("Failed to initialize payment. Please try again.");
//     } finally {
//       setIsProcessing(false);
//     }
//   };

//   const handleDialogClose = () => {
//     setIsCheckoutOpen(false);
//   };

//   const handleContinueForFree = () => {
//     router.push("/");
//   };

//   return (
//     <>
//       <OnboardingCard
//         heading="Upgrade to Premium"
//         subHeading="Unlock advanced features and personalized guidance to maximize your college planning success."
//         onNext={onComplete}
//         onBack={onBack}
//         hideNextButton={true}
//       >
//         <div className="w-full max-w-8xl mx-auto px-2 py-1 space-y-4">
//           {/* Payment Status Alerts */}
//           {paymentStatus === "success" && (
//             <Alert className="bg-green-50 border-green-200">
//               <CheckCircle2 className="h-5 w-5 text-green-600" />
//               <AlertTitle className="text-green-800">
//                 Payment Successful!
//               </AlertTitle>
//               <AlertDescription className="text-green-700">
//                 Thank you for your subscription. Redirecting you to your
//                 dashboard...
//               </AlertDescription>
//             </Alert>
//           )}

//           {paymentStatus === "error" && (
//             <Alert variant="destructive">
//               <AlertCircle className="h-5 w-5" />
//               <AlertTitle>Payment Failed</AlertTitle>
//               <AlertDescription>
//                 {paymentError ||
//                   "There was an issue with your payment. Please try again."}
//               </AlertDescription>
//             </Alert>
//           )}

//           {/* Grade Selection - Centered */}
//           <div className="w-full flex justify-center">
//             <div className="w-full max-w-md border-t border-gray-300 my-4">
//               <label className="text-sm font-medium text-gray-700 block mb-2 text-center pt-4">
//                 Your Current Grade
//               </label>
//               <Select value={selectedGrade} onValueChange={handleGradeChange}>
//                 <SelectTrigger className="w-full">
//                   <SelectValue placeholder="Choose your current grade" />
//                 </SelectTrigger>
//                 <SelectContent>
//                   <SelectItem value="9">Grade 9</SelectItem>
//                   <SelectItem value="10">Grade 10</SelectItem>
//                   <SelectItem value="11">Grade 11</SelectItem>
//                   <SelectItem value="12">Grade 12</SelectItem>
//                 </SelectContent>
//               </Select>
//             </div>
//           </div>

//           {/* Pricing Table */}
//           <div className="w-full">
//             {selectedGrade === "12" && (
//               <div className="text-center mb-6 p-4 bg-linear-to-r from-blue-50 to-indigo-50 rounded-lg border border-blue-200 max-w-2xl mx-auto">
//                 <div className="flex items-center justify-center mb-2">
//                   <Zap className="h-5 w-5 text-blue-600 mr-2" />
//                   <span className="text-sm font-medium text-blue-600 uppercase tracking-wide">
//                     Final Year Special
//                   </span>
//                 </div>
//                 <p className="text-lg font-semibold text-gray-800">
//                   Last chance before graduation!
//                 </p>
//                 <p className="text-sm text-gray-600 mt-1">
//                   Get everything you need for your final year
//                 </p>
//               </div>
//             )}

//             {selectedGrade ? (
//               <div className="overflow-x-auto overflow-y-visible">
//                 <table className="w-full max-w-4xl mx-auto border-collapse relative">
//                   <thead>
//                     <tr>
//                       <th className="border border-gray-200 px-6 py-4 bg-gray-50 text-left font-semibold text-gray-700">
//                         Features
//                       </th>
//                       <th
//                         className={`border border-gray-200 px-6 py-4 ${paymentOption === "bundle" ? "bg-blue-50" : "bg-gray-50"} text-center relative overflow-visible`}
//                       >
//                         <div className="font-semibold text-gray-700">
//                           Grade {selectedGrade} Bundle
//                         </div>
//                         <div className="text-xs pt-2 text-primary font-medium">
//                           Valid until graduation
//                         </div>
//                       </th>
//                       {selectedGrade !== "12" && (
//                         <th
//                           className={`border border-gray-200 px-6 py-4 ${paymentOption === "subscription" ? "bg-blue-50" : "bg-gray-50"} text-center`}
//                         >
//                           <div className="font-semibold text-gray-700">
//                             Single Grade Subscription
//                           </div>
//                         </th>
//                       )}
//                     </tr>
//                   </thead>
//                   <tbody>
//                     {/* Pricing Row */}
//                     <tr>
//                       <td className="border border-gray-200 px-6 py-4 font-medium">
//                         Price
//                       </td>
//                       <td
//                         className={`border border-gray-200 px-6 py-4 text-center ${paymentOption === "bundle" ? "bg-blue-50/50" : ""}`}
//                       >
//                         <div>
//                           {getBundleDiscount(selectedGrade) > 0 && (
//                             <div className="mb-2">
//                               <span className="text-gray-500 line-through text-sm">
//                                 ${getOriginalPrice(selectedGrade)}
//                               </span>
//                               <Badge className="ml-2 bg-green-600 text-white text-xs px-2 py-0.5">
//                                 {getBundleDiscount(selectedGrade)}% OFF
//                               </Badge>
//                             </div>
//                           )}
//                           <div className="text-2xl font-bold">
//                             ${getBundlePrice(selectedGrade)}
//                           </div>
//                           <div className="text-sm text-gray-600">
//                             one-time payment
//                           </div>
//                           {getBundleDiscount(selectedGrade) > 0 && (
//                             <div className="text-sm text-green-600 mt-1">
//                               Save $
//                               {(
//                                 getOriginalPrice(selectedGrade) -
//                                 getBundlePrice(selectedGrade)
//                               ).toFixed(2)}
//                               !
//                             </div>
//                           )}
//                         </div>
//                       </td>
//                       {selectedGrade !== "12" && (
//                         <td
//                           className={`border border-gray-200 px-6 py-4 text-center ${paymentOption === "subscription" ? "bg-blue-50/50" : ""}`}
//                         >
//                           <div className="text-2xl font-bold">
//                             ${PLANS.YEARLY.price}
//                           </div>
//                           <div className="text-sm text-gray-600">per year</div>
//                         </td>
//                       )}
//                     </tr>

//                     {/* Feature Rows */}
//                     <tr>
//                       <td className="border border-gray-200 px-6 py-3">
//                         Smart Recommendations
//                       </td>
//                       <td
//                         className={`border border-gray-200 px-6 py-3 text-center ${paymentOption === "bundle" ? "bg-blue-50/30" : ""}`}
//                       >
//                         <Check className="h-5 w-5 text-green-500 mx-auto" />
//                       </td>
//                       {selectedGrade !== "12" && (
//                         <td
//                           className={`border border-gray-200 px-6 py-3 text-center ${paymentOption === "subscription" ? "bg-blue-50/30" : ""}`}
//                         >
//                           <Check className="h-5 w-5 text-green-500 mx-auto" />
//                         </td>
//                       )}
//                     </tr>
//                     <tr>
//                       <td className="border border-gray-200 px-6 py-3">
//                         24/7 AI Assistant
//                       </td>
//                       <td
//                         className={`border border-gray-200 px-6 py-3 text-center ${paymentOption === "bundle" ? "bg-blue-50/30" : ""}`}
//                       >
//                         <Check className="h-5 w-5 text-green-500 mx-auto" />
//                       </td>
//                       {selectedGrade !== "12" && (
//                         <td
//                           className={`border border-gray-200 px-6 py-3 text-center ${paymentOption === "subscription" ? "bg-blue-50/30" : ""}`}
//                         >
//                           <Check className="h-5 w-5 text-green-500 mx-auto" />
//                         </td>
//                       )}
//                     </tr>
//                     <tr>
//                       <td className="border border-gray-200 px-6 py-3">
//                         Expert Mentorship
//                       </td>
//                       <td
//                         className={`border border-gray-200 px-6 py-3 text-center ${paymentOption === "bundle" ? "bg-blue-50/30" : ""}`}
//                       >
//                         <Check className="h-5 w-5 text-green-500 mx-auto" />
//                       </td>
//                       {selectedGrade !== "12" && (
//                         <td
//                           className={`border border-gray-200 px-6 py-3 text-center ${paymentOption === "subscription" ? "bg-blue-50/30" : ""}`}
//                         >
//                           <Check className="h-5 w-5 text-green-500 mx-auto" />
//                         </td>
//                       )}
//                     </tr>
//                     <tr>
//                       <td className="border border-gray-200 px-6 py-3">
//                         College Insights Database
//                       </td>
//                       <td
//                         className={`border border-gray-200 px-6 py-3 text-center ${paymentOption === "bundle" ? "bg-blue-50/30" : ""}`}
//                       >
//                         <Check className="h-5 w-5 text-green-500 mx-auto" />
//                       </td>
//                       {selectedGrade !== "12" && (
//                         <td
//                           className={`border border-gray-200 px-6 py-3 text-center ${paymentOption === "subscription" ? "bg-blue-50/30" : ""}`}
//                         >
//                           <Check className="h-5 w-5 text-green-500 mx-auto" />
//                         </td>
//                       )}
//                     </tr>
//                     <tr>
//                       <td className="border border-gray-200 px-6 py-3">
//                         Coverage
//                       </td>
//                       <td
//                         className={`border border-gray-200 px-6 py-3 text-center font-medium ${paymentOption === "bundle" ? "bg-blue-50/30" : ""}`}
//                       >
//                         {getBundleCoverage(selectedGrade)}
//                       </td>
//                       {selectedGrade !== "12" && (
//                         <td
//                           className={`border border-gray-200 px-6 py-3 text-center font-medium ${paymentOption === "subscription" ? "bg-blue-50/30" : ""}`}
//                         >
//                           Current Grade ({getCurrentAcademicYear()})
//                         </td>
//                       )}
//                     </tr>
//                     <tr>
//                       <td className="border border-gray-200 px-6 py-3">
//                         Valid Until
//                       </td>
//                       <td
//                         className={`border border-gray-200 px-6 py-3 text-center font-medium ${paymentOption === "bundle" ? "bg-blue-50/30" : ""}`}
//                       >
//                         Graduation
//                       </td>
//                       {selectedGrade !== "12" && (
//                         <td
//                           className={`border border-gray-200 px-6 py-3 text-center font-medium ${paymentOption === "subscription" ? "bg-blue-50/30" : ""}`}
//                         >
//                           Auto-renews
//                         </td>
//                       )}
//                     </tr>
//                     <tr>
//                       <td className="border border-gray-200 px-6 py-3">
//                         Payment Type
//                       </td>
//                       <td
//                         className={`border border-gray-200 px-6 py-3 text-center font-medium ${paymentOption === "bundle" ? "bg-blue-50/30" : ""}`}
//                       >
//                         One-time
//                       </td>
//                       {selectedGrade !== "12" && (
//                         <td
//                           className={`border border-gray-200 px-6 py-3 text-center font-medium ${paymentOption === "subscription" ? "bg-blue-50/30" : ""}`}
//                         >
//                           Recurring
//                         </td>
//                       )}
//                     </tr>

//                     {/* Action Row */}
//                     <tr>
//                       <td className="border border-gray-200 px-6 py-6"></td>
//                       <td
//                         className={`border border-gray-200 px-6 py-6 text-center ${paymentOption === "bundle" ? "bg-blue-50/30" : ""}`}
//                       >
//                         <Button
//                           onClick={() => handlePayment("bundle")}
//                           className={`w-full ${paymentOption === "bundle" ? "bg-main hover:bg-main/90" : "bg-gray-600 hover:bg-gray-700"}`}
//                           disabled={isProcessing || paymentStatus === "success"}
//                         >
//                           {isProcessing && paymentOption === "bundle" ? (
//                             <div className="flex items-center justify-center">
//                               <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
//                               Processing...
//                             </div>
//                           ) : selectedGrade === "12" ? (
//                             "Get Final Year Package"
//                           ) : (
//                             "Choose Bundle"
//                           )}
//                         </Button>
//                       </td>
//                       {selectedGrade !== "12" && (
//                         <td
//                           className={`border border-gray-200 px-6 py-6 text-center ${paymentOption === "subscription" ? "bg-blue-50/30" : ""}`}
//                         >
//                           <Button
//                             onClick={() => handlePayment("subscription")}
//                             className={`w-full ${paymentOption === "subscription" ? "bg-main hover:bg-main/90" : "bg-gray-600 hover:bg-gray-700"}`}
//                             disabled={
//                               isProcessing || paymentStatus === "success"
//                             }
//                           >
//                             {isProcessing &&
//                             paymentOption === "subscription" ? (
//                               <div className="flex items-center justify-center">
//                                 <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
//                                 Processing...
//                               </div>
//                             ) : (
//                               "Choose Single Grade"
//                             )}
//                           </Button>
//                           {/* <div className="text-xs text-gray-500 mt-2">
//                             Buy now, pay later with Affirm or Klarna
//                             <br />
//                             As low as ${getMonthlyPayment(PLANS.YEARLY.price)}
//                             /month
//                           </div> */}
//                         </td>
//                       )}
//                     </tr>
//                   </tbody>
//                 </table>
//                 <div className="w-full max-w-4xl mx-auto mt-4 p-4 bg-main/10 rounded-lg border border-gray-200">
//                   <div className="text-xs text-center text-gray-800">
//                     {/* With Affirm and Klarna so you can split payments over time.
//                     Subject to approval. */}
//                     {/* <br /> */}
//                     Starts at low as $
//                     {getMonthlyPayment(getBundlePrice(selectedGrade))}
//                     /month, subject to approval from Affirm and Klarna.
//                   </div>
//                 </div>
//               </div>
//             ) : (
//               <p className="text-center text-gray-500 italic">
//                 Please select your grade to see available plans
//               </p>
//             )}

//             {/* Trust Indicators */}
//             <div className="flex items-center justify-center space-x-4 text-xs text-gray-500 mt-6">
//               <div className="flex items-center">
//                 <Shield className="h-4 w-4 mr-1 text-green-500" />
//                 Secure Payment
//               </div>
//               <div className="flex items-center">
//                 <CreditCard className="h-4 w-4 mr-1 text-blue-500" />
//                 Powered by Stripe
//               </div>
//               <div className="flex items-center">
//                 <Check className="h-4 w-4 mr-1 text-green-500" />
//                 30-Day Guarantee
//               </div>
//             </div>
//           </div>

//           {/* Testimonials */}
//           <div className="pt-4">
//             <h3 className="text-lg font-medium mb-4">What Our Members Say</h3>
//             <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
//               <div className="p-4 bg-gray-50 rounded-lg border border-gray-200">
//                 <p className="italic text-gray-700">
//                   "The personalized recommendations were spot on! I got accepted
//                   to my dream college thanks to the guidance."
//                 </p>
//                 <p className="mt-2 font-medium">- Sarah K.</p>
//               </div>
//               <div className="p-4 bg-gray-50 rounded-lg border border-gray-200">
//                 <p className="italic text-gray-700">
//                   "The AI chatbot answered all my questions instantly. It was
//                   like having a college counselor available 24/7."
//                 </p>
//                 <p className="mt-2 font-medium">- Michael T.</p>
//               </div>
//             </div>
//           </div>

//           {/* Continue for Free Option */}
//           <div className="pt-6 border-t border-gray-200 mt-8">
//             <div className="text-center">
//               <p className="text-sm text-gray-600 mb-3">
//                 Not ready to upgrade? You can access basic features for free.
//               </p>
//               <Button
//                 onClick={handleContinueForFree}
//                 variant="outline"
//                 className="rounded-full px-6"
//                 disabled={isProcessing}
//               >
//                 Continue for Free
//               </Button>
//             </div>
//           </div>
//         </div>
//       </OnboardingCard>

//       {/* Stripe Checkout Dialog */}
//       <Dialog open={isCheckoutOpen} onOpenChange={setIsCheckoutOpen}>
//         <DialogContent className="sm:max-w-[600px] md:max-w-[800px] p-0 overflow-hidden">
//           <DialogHeader className="p-6 pb-2">
//             <DialogTitle className="text-xl">
//               Complete Your Subscription
//             </DialogTitle>
//             <DialogDescription>
//               Enter your payment details to unlock premium features.
//             </DialogDescription>
//           </DialogHeader>
//           <div className="p-6 pt-2 h-[500px] md:h-[600px] overflow-y-auto">
//             {clientSecret && (
//               <EmbeddedCheckoutProvider
//                 stripe={stripePromise}
//                 options={{ clientSecret }}
//               >
//                 <EmbeddedCheckout />
//               </EmbeddedCheckoutProvider>
//             )}
//           </div>
//         </DialogContent>
//       </Dialog>
//     </>
//   );
// }
