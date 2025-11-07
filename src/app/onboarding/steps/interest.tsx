// "use client";

// import { Search, X, Plus } from "lucide-react";
// import { Button } from "@/components/ui/button";
// import { Input } from "@/components/ui/input";
// import { useState, useEffect } from "react";
// import OnboardingCard from "@/components/onboarding/card";
// import { fetchWithAuth } from "@/lib/api";
// import toast from "react-hot-toast";
// import { Skeleton } from "@/components/ui/skeleton";

// interface Tag {
//   id: string;
//   name: string;
//   selected: boolean;
// }

// interface InterestProps {
//   onComplete: () => void;
//   onBack: () => void;
//   currentStep?: string;
// }

// export default function Interest({
//   onComplete,
//   onBack,
//   currentStep,
// }: InterestProps) {
//   const [tagLoading, setTagLoading] = useState(true);
//   const [searchTag, setSearchTag] = useState("");
//   const [tags, setTags] = useState<Tag[]>([]);
//   const [isUpdating, setIsUpdating] = useState(false);
//   const [creatingInterest, setCreatingInterest] = useState(false);

//   useEffect(() => {
//     const fetchInterests = async () => {
//       try {
//         let interestsResponse;

//         // Fetch interests data
//         try {
//           interestsResponse = await fetch(
//             process.env.NEXT_PUBLIC_PORTAL_URL + `/api/v1/interests/`
//           );
//         } catch (fetchError) {
//           console.error("Network error fetching interests:", fetchError);
//           toast.error(
//             "Unable to connect to the server. Please check your internet connection and try again."
//           );
//           return;
//         }

//         // Handle interests API HTTP errors
//         if (!interestsResponse.ok) {
//           const status = interestsResponse.status;
//           console.error(`HTTP error fetching interests: ${status}`);

//           let errorMessage = "Failed to load interests. Please try again.";

//           try {
//             const errorData = await interestsResponse.json();

//             switch (status) {
//               case 400:
//                 errorMessage =
//                   "Invalid request. Please refresh the page and try again.";
//                 break;
//               case 401:
//                 errorMessage =
//                   "Your session has expired. Please sign in again.";
//                 break;
//               case 403:
//                 errorMessage =
//                   "You don't have permission to access interests data.";
//                 break;
//               case 404:
//                 errorMessage =
//                   "Interests data not found. Please contact support.";
//                 break;
//               case 429:
//                 errorMessage =
//                   "Too many requests. Please wait a moment and try again.";
//                 break;
//               case 500:
//                 errorMessage =
//                   "Server error while loading interests. Please try again.";
//                 break;
//               case 502:
//               case 503:
//               case 504:
//                 errorMessage =
//                   "Service temporarily unavailable. Please try again in a few minutes.";
//                 break;
//               default:
//                 errorMessage =
//                   errorData.message ||
//                   "Failed to load interests. Please try again.";
//             }
//           } catch (parseError) {
//             console.error(
//               "Failed to parse interests error response:",
//               parseError
//             );
//             // Keep the default error message based on status
//           }

//           toast.error(errorMessage);
//           return;
//         }

//         // Parse interests response
//         let interestsData;
//         try {
//           interestsData = await interestsResponse.json();
//         } catch (parseError) {
//           console.error("Failed to parse interests response:", parseError);
//           toast.error("Failed to process interests data. Please try again.");
//           return;
//         }

//         // Validate interests data structure
//         if (!Array.isArray(interestsData)) {
//           console.error("Invalid interests data format:", interestsData);
//           toast.error(
//             "Received invalid interests data. Please refresh the page."
//           );
//           return;
//         }

//         let selectedResponse;

//         // Fetch user's selected interests
//         try {
//           selectedResponse = await fetchWithAuth(
//             process.env.NEXT_PUBLIC_PORTAL_URL + `/api/v1/user-interest/me`
//           );
//         } catch (fetchError) {
//           console.error("Network error fetching user interests:", fetchError);
//           toast.error(
//             "Unable to load your selected interests. Please check your connection and try again."
//           );
//           return;
//         }

//         // Handle user interests API HTTP errors
//         if (!selectedResponse.ok) {
//           const status = selectedResponse.status;
//           console.error(`HTTP error fetching user interests: ${status}`);

//           let errorMessage =
//             "Failed to load your selected interests. Please try again.";

//           try {
//             const errorData = await selectedResponse.json();

//             switch (status) {
//               case 400:
//                 errorMessage =
//                   "Invalid request for user interests. Please refresh the page.";
//                 break;
//               case 401:
//                 errorMessage =
//                   "Your session has expired. Please sign in again.";
//                 break;
//               case 403:
//                 errorMessage =
//                   "You don't have permission to access your interests data.";
//                 break;
//               case 404:
//                 // 404 might be normal if user has no interests selected yet
//                 console.log(
//                   "No user interests found - this might be normal for new users"
//                 );
//                 // Set empty selected data and continue
//                 const mergedTagsEmpty = interestsData.map(
//                   (item: { id: string; name: string }) => ({
//                     ...item,
//                     selected: false,
//                   })
//                 );
//                 setTags(mergedTagsEmpty);
//                 return;
//               case 429:
//                 errorMessage =
//                   "Too many requests. Please wait a moment and try again.";
//                 break;
//               case 500:
//                 errorMessage =
//                   "Server error while loading your interests. Please try again.";
//                 break;
//               case 502:
//               case 503:
//               case 504:
//                 errorMessage =
//                   "Service temporarily unavailable. Please try again in a few minutes.";
//                 break;
//               default:
//                 errorMessage =
//                   errorData.message ||
//                   "Failed to load your selected interests. Please try again.";
//             }
//           } catch (parseError) {
//             console.error(
//               "Failed to parse user interests error response:",
//               parseError
//             );
//             // Keep the default error message based on status
//           }

//           toast.error(errorMessage);
//           return;
//         }

//         // Parse user interests response
//         let selectedData;
//         try {
//           selectedData = await selectedResponse.json();
//         } catch (parseError) {
//           console.error("Failed to parse user interests response:", parseError);
//           toast.error(
//             "Failed to process your interests data. Please try again."
//           );
//           return;
//         }

//         // Validate selected data structure
//         if (!Array.isArray(selectedData)) {
//           console.error("Invalid user interests data format:", selectedData);
//           toast.error(
//             "Received invalid user interests data. Please refresh the page."
//           );
//           return;
//         }

//         // Process and merge the data
//         try {
//           const selectedIds = new Set(
//             selectedData.map((item: { id: string }) => item.id)
//           );
//           const mergedTags = interestsData.map(
//             (item: { id: string; name: string }) => ({
//               ...item,
//               selected: selectedIds.has(item.id),
//             })
//           );

//           setTags(mergedTags);
//         } catch (processingError) {
//           console.error("Error processing interests data:", processingError);
//           toast.error(
//             "Failed to process interests data. Please refresh the page."
//           );
//           return;
//         }
//       } catch (error: any) {
//         console.error("Unexpected error in fetchInterests:", error);

//         // Check if it's a network error
//         if (error instanceof TypeError && error.message.includes("fetch")) {
//           toast.error(
//             "Unable to connect to the server. Please check your internet connection and try again."
//           );
//         } else {
//           toast.error(
//             "An unexpected error occurred while loading interests. Please try again."
//           );
//         }
//       } finally {
//         setTagLoading(false);
//       }
//     };

//     fetchInterests();
//   }, []);

//   const toggleTag = async (tag: Tag) => {
//     setIsUpdating(true);
//     try {
//       const url = tag.selected
//         ? `/api/v1/user-interest/unselect`
//         : `/api/v1/user-interest/select`;
//       const method = tag.selected ? "DELETE" : "POST";
//       const action = tag.selected ? "unselect" : "select";
//       const actionPast = tag.selected ? "unselected" : "selected";

//       let response;

//       try {
//         response = await fetchWithAuth(
//           process.env.NEXT_PUBLIC_PORTAL_URL + url,
//           {
//             method,
//             body: JSON.stringify([tag.id]),
//           }
//         );
//       } catch (fetchError) {
//         console.error(`Network error ${action}ing interest:`, fetchError);
//         toast.error(
//           "Unable to connect to the server. Please check your internet connection and try again."
//         );
//         return;
//       }

//       // Handle HTTP status errors with user-friendly messages
//       if (!response.ok) {
//         const status = response.status;
//         console.error(`HTTP error ${action}ing interest: ${status}`);

//         let errorMessage = `Failed to ${action} interest. Please try again.`;

//         try {
//           const errorData = await response.json();

//           switch (status) {
//             case 400:
//               // Bad request - invalid data
//               if (errorData.message && errorData.message.includes("already")) {
//                 errorMessage = tag.selected
//                   ? "This interest is already unselected."
//                   : "This interest is already selected.";
//               } else {
//                 errorMessage =
//                   errorData.message || "Invalid request. Please try again.";
//               }
//               break;

//             case 401:
//               errorMessage = "Your session has expired. Please sign in again.";
//               // Optionally redirect to login
//               // window.location.href = "/sign-in";
//               break;

//             case 403:
//               errorMessage =
//                 "You don't have permission to modify your interests.";
//               break;

//             case 404:
//               if (errorData.message && errorData.message.includes("interest")) {
//                 errorMessage = "This interest is no longer available.";
//               } else {
//                 errorMessage = "Interest not found. Please refresh the page.";
//               }
//               break;

//             case 409:
//               // Conflict - usually duplicate action
//               errorMessage = tag.selected
//                 ? "This interest is already unselected."
//                 : "This interest is already selected.";
//               break;

//             case 422:
//               // Unprocessable entity - validation errors
//               if (errorData.message) {
//                 errorMessage = errorData.message;
//               } else if (errorData.errors) {
//                 const fieldErrors = Object.values(errorData.errors).flat();
//                 errorMessage = "Please check your selection and try again.";
//               } else {
//                 errorMessage = "Invalid interest selection. Please try again.";
//               }
//               break;

//             case 429:
//               errorMessage =
//                 "Too many requests. Please wait a moment before making changes.";
//               break;

//             case 500:
//               errorMessage = `Server error while ${action}ing interest. Please try again.`;
//               break;

//             case 502:
//             case 503:
//             case 504:
//               errorMessage =
//                 "Service temporarily unavailable. Please try again in a few minutes.";
//               break;

//             default:
//               // Use server message if available, otherwise use generic message
//               errorMessage =
//                 errorData.message ||
//                 `Failed to ${action} interest. Please try again.`;
//           }
//         } catch (parseError) {
//           console.error("Failed to parse error response:", parseError);
//           // Fallback error messages based on status code only
//           switch (status) {
//             case 400:
//               errorMessage = "Invalid request. Please try again.";
//               break;
//             case 401:
//               errorMessage = "Your session has expired. Please sign in again.";
//               break;
//             case 403:
//               errorMessage =
//                 "You don't have permission to modify your interests.";
//               break;
//             case 404:
//               errorMessage = "Interest not found. Please refresh the page.";
//               break;
//             case 409:
//               errorMessage = tag.selected
//                 ? "This interest is already unselected."
//                 : "This interest is already selected.";
//               break;
//             case 422:
//               errorMessage = "Invalid interest selection. Please try again.";
//               break;
//             case 429:
//               errorMessage = "Too many requests. Please wait a moment.";
//               break;
//             case 500:
//               errorMessage = `Server error while ${action}ing interest. Please try again.`;
//               break;
//             case 502:
//             case 503:
//             case 504:
//               errorMessage =
//                 "Service temporarily unavailable. Please try again later.";
//               break;
//             default:
//               errorMessage = `Failed to ${action} interest. Please try again.`;
//           }
//         }

//         toast.error(errorMessage);
//         return;
//       }

//       // Update local state optimistically
//       setTags(
//         tags.map((t) => (t.id === tag.id ? { ...t, selected: !t.selected } : t))
//       );

//       // Clear search term when adding an interest
//       if (!tag.selected) {
//         setSearchTag("");
//       }

//       // Show success message
//       toast.success(`Interest ${actionPast} successfully!`);
//     } catch (error: any) {
//       console.error(
//         `Unexpected error ${tag.selected ? "unselecting" : "selecting"} interest:`,
//         error
//       );

//       // Check if it's a network error
//       if (error instanceof TypeError && error.message.includes("fetch")) {
//         toast.error(
//           "Unable to connect to the server. Please check your internet connection and try again."
//         );
//       } else {
//         const action = tag.selected ? "unselect" : "select";
//         toast.error(
//           `An unexpected error occurred while trying to ${action} this interest. Please try again.`
//         );
//       }
//     } finally {
//       setIsUpdating(false);
//     }
//   };

//   const createInterest = async () => {
//     const trimmedSearchTag = searchTag.trim();
//     if (!trimmedSearchTag) return;
//     setCreatingInterest(true);

//     if (trimmedSearchTag.length < 2) {
//       toast.error("Please enter a more descriptive interest.");
//       setCreatingInterest(false);
//       return;
//     }

//     const normalized = trimmedSearchTag.toLowerCase().replace(/\s+/g, " ");
//     const alreadyExists = tags.some(
//       (tag) => tag.name.trim().toLowerCase().replace(/\s+/g, " ") === normalized
//     );

//     if (alreadyExists) {
//       toast.error("This interest already exists.");
//       setCreatingInterest(false);
//       return;
//     }

//     try {
//       // First create the new interest
//       const response = await fetchWithAuth(
//         `${
//           process.env.NEXT_PUBLIC_PORTAL_URL
//         }/api/v1/interests/?name=${encodeURIComponent(searchTag)}`,
//         {
//           method: "POST",
//         }
//       );

//       if (!response.ok) throw new Error("Failed to create interest");
//       const newInterest: Tag = await response.json();

//       // Then immediately select the newly created interest
//       const selectResponse = await fetchWithAuth(
//         `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/user-interest/select`,
//         {
//           method: "POST",
//           body: JSON.stringify([newInterest.id]),
//         }
//       );

//       if (!selectResponse.ok) throw new Error("Failed to select new interest");

//       // Update local state to show the interest as selected
//       setTags((prevTags) => [
//         ...prevTags,
//         { ...newInterest, selected: true }, // Set selected to true
//       ]);

//       toast.success("New Interest added and selected!");
//       setSearchTag("");
//     } catch (error: any) {
//       console.error("Error creating/selecting interest:", error.message);
//       toast.error("Failed to create or select interest");
//     } finally {
//       setCreatingInterest(false);
//     }
//   };

//   const search = searchTag.trim().toLowerCase();
//   const filteredTags = tags
//     .filter((tag) => {
//       const name = tag.name.toLowerCase();
//       return !tag.selected && name.includes(search);
//     })
//     .slice(0, 15);

//   const SkeletonBadge = () => <Skeleton className="h-8 w-24 rounded-full" />;

//   // const handleNext = () => {
//   //   if (selectedTags.length < 3) {
//   //     toast.error("Select at least 3 interests before proceeding.");
//   //     return;
//   //   }
//   //   onComplete({});
//   // };

//   return (
//     <OnboardingCard
//       heading="Non-Academic Interests"
//       subHeading="Tell us about your hobbies, passions, and interests outside academics"
//       onNext={onComplete}
//       onBack={onBack}
//       isLoading={tagLoading}
//       currentStep={currentStep}
//     >
//       <div className="w-full max-w-8xl mx-auto px-4 py-2 space-y-6">
//         <div className="flex flex-col sm:flex-row gap-2">
//           <div className="relative flex-1">
//             <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
//             <Input
//               type="text"
//               placeholder="Search or add"
//               className="pl-9 w-full"
//               value={searchTag}
//               onChange={(e) => setSearchTag(e.target.value)}
//               onKeyDown={(e) => {
//                 if (
//                   e.key === "Enter" &&
//                   searchTag.trim() &&
//                   filteredTags.length === 0
//                 ) {
//                   createInterest();
//                 }
//               }}
//             />
//           </div>
//         </div>

//         {tagLoading ? (
//           <>
//             <div className="space-y-2">
//               <h3 className="text-lg font-medium">Selected Interests</h3>
//               <div className="flex flex-wrap gap-2">
//                 {[...Array(5)].map((_, index) => (
//                   <SkeletonBadge key={`selected-${index}`} />
//                 ))}
//               </div>
//             </div>
//             <div className="space-y-2">
//               <h3 className="text-lg font-medium">Explore Interests</h3>
//               <div className="flex flex-wrap gap-2">
//                 {[...Array(10)].map((_, index) => (
//                   <SkeletonBadge key={`explore-${index}`} />
//                 ))}
//               </div>
//             </div>
//           </>
//         ) : (
//           <>
//             {tags.some((tag) => tag.selected) && (
//               <div className="space-y-2">
//                 <h3 className="text-lg font-medium">Selected Interests</h3>
//                 <div className="flex flex-wrap gap-2">
//                   {tags
//                     .filter((tag) => tag.selected)
//                     .map((tag) => (
//                       <Button
//                         key={tag.id}
//                         variant="outline"
//                         onClick={() => toggleTag(tag)}
//                         className="rounded-full h-auto py-2 px-4 text-sm font-normal bg-[#4169E1] hover:text-white text-white border-transparent hover:bg-[#2851db] whitespace-nowrap"
//                         disabled={isUpdating}
//                       >
//                         {tag.name} <X className="ml-2 h-4 w-4" />
//                       </Button>
//                     ))}
//                 </div>
//               </div>
//             )}

//             <div className="space-y-2">
//               {filteredTags.length > 0 || searchTag ? (
//                 <>
//                   <h3 className="text-lg font-medium">Explore Interests</h3>
//                   {filteredTags.length > 0 ? (
//                     <div className="flex flex-wrap gap-2">
//                       {filteredTags.map((tag) => (
//                         <Button
//                           key={tag.id}
//                           variant="outline"
//                           onClick={() => toggleTag(tag)}
//                           className="rounded-full h-auto py-2 px-4 text-sm font-normal bg-white text-black hover:bg-gray-50 whitespace-nowrap"
//                           disabled={isUpdating}
//                         >
//                           {tag.name} <Plus className="ml-2 h-4 w-4" />
//                         </Button>
//                       ))}
//                     </div>
//                   ) : searchTag.trim() === "" ? (
//                     <div className="text-gray-500 text-sm">
//                       No interests found.
//                     </div>
//                   ) : tags.some(
//                       (tag) =>
//                         tag.name.trim().toLowerCase() ===
//                           searchTag.trim().toLowerCase() && tag.selected
//                     ) ? (
//                     <div className="text-gray-500 text-sm">
//                       You have already added <strong>{searchTag}</strong>.
//                       Perhaps try searching for something else?
//                     </div>
//                   ) : tags.some(
//                       (tag) =>
//                         tag.name.trim().toLowerCase() ===
//                           searchTag.trim().toLowerCase() && !tag.selected
//                     ) ? (
//                     <div className="text-gray-500 text-sm">
//                       This interest already exists. You can find it in the list
//                       above to add it!
//                     </div>
//                   ) : (
//                     <div className="text-gray-500 text-sm">
//                       No interests found. Would you like to create "
//                       <strong>{searchTag}</strong>"?
//                       <Button
//                         variant="outline"
//                         className="ml-2 px-3 py-1 text-sm"
//                         onClick={createInterest}
//                         disabled={creatingInterest}
//                       >
//                         {creatingInterest ? "Creating..." : "Create Interest"}
//                       </Button>
//                     </div>
//                   )}
//                 </>
//               ) : null}
//             </div>
//           </>
//         )}
//       </div>
//     </OnboardingCard>
//   );
// }
