export default function WIP() {
  return <div>WIP</div>;
}

// import { Bot, Loader2, User as UserIcon, Trash2, AlertTriangle } from "lucide-react";
// import { User } from "@/types/user";
// import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
// import { fetchWithAuth } from "@/lib/api";
// import { ScrollArea } from "@/components/ui/scroll-area";
// import { Button } from "@/components/ui/button";
// import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
// import toast from "react-hot-toast";
// import Image from "next/image";
// import { Card } from "@/components/ui/card";
// import { format } from "date-fns";
// import { useRef, useState } from "react";
// import { Markdown } from "@/components/chat/markdown";

// interface ChatMessageData {
//   content: string;
//   sender: string;
//   id: string;
//   created_at: string;
//   user_id: string;
// }

// export default function OllieTab({ userDetails }: { userDetails: User }) {
//   const chatContainerRef = useRef<HTMLDivElement>(null);
//   const [isClearing, setIsClearing] = useState(false);
//   const queryClient = useQueryClient();

//   const { data: OllieChatData, isLoading } = useQuery({
//     queryKey: ["ollieChatData", userDetails.id],
//     queryFn: async () => {
//       const response = await fetchWithAuth(
//         `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/chat-messages/?user_id=${userDetails.id}`
//       );

//       if (!response.ok) {
//         throw new Error("Chat data fetch failed");
//       }

//       const result = await response.json();
//       return result;
//     },
//   });

//   const clearChatMutation = useMutation({
//     mutationFn: async () => {
//       const response = await fetchWithAuth(
//         `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/chat-messages/?user_id=${userDetails.id}`,
//         {
//           method: 'DELETE',
//         }
//       );

//       if (!response.ok) {
//         throw new Error("Failed to clear chat messages");
//       }

//       return response.json();
//     },
//     onSuccess: (data) => {
//       // Invalidate and refetch the chat data
//       queryClient.invalidateQueries({ queryKey: ["ollieChatData", userDetails.id] });
//       toast.success(`Successfully cleared ${data.deleted_count} chat messages`);
//     },
//     onError: (error) => {
//       toast.error("Failed to clear chat messages: " + error.message);
//     },
//   });

//   const handleClearChat = async () => {
//     setIsClearing(true);
//     try {
//       await clearChatMutation.mutateAsync();
//     } finally {
//       setIsClearing(false);
//     }
//   };

//   const messages: ChatMessageData[] = OllieChatData?.data
//     ? [...OllieChatData.data].reverse()
//     : [];

//   if (isLoading) {
//     return (
//       <div className="h-full flex items-center justify-center">
//         <div className="text-center">
//           <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto mb-2" />
//           <p className="text-sm text-gray-600">Loading chat history...</p>
//         </div>
//       </div>
//     );
//   }

//   if (
//     !OllieChatData ||
//     !OllieChatData.data ||
//     OllieChatData.data.length === 0
//   ) {
//     return (
//       <div className="h-full flex items-center justify-center">
//         <div className="text-center">
//           <Bot className="h-8 w-8 text-gray-400 mx-auto mb-2" />
//           <p className="text-sm text-gray-600">No chat history available</p>
//         </div>
//       </div>
//     );
//   }

//   return (
//     <Card className="h-full border shadow-sm flex flex-col">
//       {/* Header with Clear Chat button */}
//       <div className="flex items-center justify-between p-3 border-b bg-gray-50 rounded-t-lg">
//         <div className="flex items-center gap-2">
//           <Bot className="h-4 w-4 text-gray-600" />
//           <h3 className="text-sm font-medium text-gray-700">Ollie Chat History</h3>
//           {messages.length > 0 && (
//             <span className="text-xs text-gray-500 bg-gray-200 px-2 py-0.5 rounded-full">
//               {messages.length} messages
//             </span>
//           )}
//         </div>

//         {messages.length > 0 && (
//           <AlertDialog>
//             <AlertDialogTrigger asChild>
//               <Button
//                 variant="outline"
//                 size="sm"
//                 className="h-7 px-2 text-xs text-red-600 border-red-200 hover:bg-red-50"
//                 disabled={isClearing}
//               >
//                 {isClearing ? (
//                   <Loader2 className="h-3 w-3 animate-spin" />
//                 ) : (
//                   <Trash2 className="h-3 w-3" />
//                 )}
//                 <span className="ml-1">Clear Chat</span>
//               </Button>
//             </AlertDialogTrigger>
//             <AlertDialogContent>
//               <AlertDialogHeader>
//                 <AlertDialogTitle className="flex items-center gap-2">
//                   <AlertTriangle className="h-5 w-5 text-orange-500" />
//                   Clear Chat History
//                 </AlertDialogTitle>
//                 <AlertDialogDescription>
//                   Are you sure you want to clear all chat messages for{" "}
//                   <strong>{userDetails.first_name} {userDetails.last_name}</strong>?{" "}
//                   This action cannot be undone and will permanently delete all {messages.length} messages.
//                 </AlertDialogDescription>
//               </AlertDialogHeader>
//               <AlertDialogFooter>
//                 <AlertDialogCancel>Cancel</AlertDialogCancel>
//                 <AlertDialogAction
//                   onClick={handleClearChat}
//                   className="bg-red-600 hover:bg-red-700"
//                   disabled={isClearing}
//                 >
//                   {isClearing ? (
//                     <>
//                       <Loader2 className="h-4 w-4 animate-spin mr-2" />
//                       Clearing...
//                     </>
//                   ) : (
//                     "Clear Chat"
//                   )}
//                 </AlertDialogAction>
//               </AlertDialogFooter>
//             </AlertDialogContent>
//           </AlertDialog>
//         )}
//       </div>

//       {/* Chat content */}
//       <div className="flex-1 overflow-hidden">
//         <ScrollArea className="h-full" type="always">
//           <div
//             ref={chatContainerRef}
//             className="p-3 space-y-2 scroll-smooth"
//             style={{
//               scrollbarWidth: "thin",
//               scrollbarColor: "#cbd5e1 transparent",
//             }}
//           >
//           {messages.map((message: any, index: any) => {
//             // Do not render the last assistant message while it's being generated.
//             // The `TypingIndicator` will be displayed below instead.
//             if (
//               isLoading &&
//               message.sender === "assistant" &&
//               index === messages.length - 1
//             ) {
//               return null;
//             }

//             return (
//               <div
//                 key={message.id || `msg-${index}`}
//                 className={`flex items-start gap-2 ${message.sender === "user" ? "flex-row-reverse" : ""}`}
//               >
//                 <div
//                   className={`shrink-0 w-7 h-7 rounded-full ${
//                     message.sender === "user"
//                       ? "bg-gray-100 flex items-center justify-center"
//                       : "overflow-hidden"
//                   }`}
//                 >
//                   {message.sender === "user" ? (
//                     <UserIcon className="w-3 h-3 text-gray-600" />
//                   ) : (
//                     <Image
//                       src="/Ollie-logo1.png"
//                       alt="Ollie"
//                       width={28}
//                       height={28}
//                       className="w-full h-full object-cover"
//                     />
//                   )}
//                 </div>

//                 <div
//                   className={`group max-w-[85%] md:max-w-[75%] ${message.sender === "user" ? "text-right" : ""}`}
//                 >
//                   <div
//                     className={`rounded-lg px-3 py-2 ${
//                       message.sender === "user"
//                         ? "bg-blue-600 text-white"
//                         : "bg-gray-50 text-gray-900 border border-gray-200"
//                     }`}
//                   >
//                     <div className="text-xs leading-relaxed">
//                       <Markdown>{message.content}</Markdown>
//                     </div>
//                   </div>

//                   <div
//                     className={`text-xs text-gray-400 mt-0.5 px-1 ${message.sender === "user" ? "text-right" : "text-left"}`}
//                   >
//                     {message.created_at
//                       ? format(new Date(message.created_at), "HH:mm")
//                       : "N/A"}
//                   </div>
//                 </div>
//               </div>
//             );
//           })}

//           {/* {(isLoading || isToolCalling) && <TypingIndicator />} */}
//           {/* {isToolCalling && <UniversityCardSkeleton count={1} />} */}
//           {/* Invisible element to anchor automatic scrolling */}
//           {/* <div ref={messagesEndRef} /> */}
//           </div>
//         </ScrollArea>
//       </div>
//     </Card>
//   );
// }
