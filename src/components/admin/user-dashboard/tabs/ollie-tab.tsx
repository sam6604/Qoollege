import { Bot, Loader2, User as UserIcon } from "lucide-react";
import { User } from "@/types/user";
import { useQuery } from "@tanstack/react-query";
import { fetchWithAuth } from "@/lib/api";
import { ScrollArea } from "@/components/ui/scroll-area";
import Image from "next/image";
import EnhancedMarkdown from "@/components/chat/enhanced-markdown";
import { Card } from "@/components/ui/card";
import { format } from "date-fns";
import { useRef } from "react";

interface ChatMessageData {
    content: string;
    sender: string;
    id: string;
    created_at: string;
    user_id: string;
}

export default function OllieTab({ userDetails }: { userDetails: User }) {

    const chatContainerRef = useRef<HTMLDivElement>(null);

    const { data: OllieChatData, isLoading } = useQuery({
        queryKey: ["essayGenieData", userDetails.id],
        queryFn: async () => {
            const response = await fetchWithAuth(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/chat-messages/?user_id=${userDetails.id}`);

            if (!response.ok) {
                throw new Error("Essay Genie data fetch failed");
            }

            const result = await response.json();
            return result;
        },
    })

    const messages: ChatMessageData[] = OllieChatData?.data ? [...OllieChatData.data].reverse() : [];

    if (isLoading) {
        return (
            <div className="text-center p-8 bg-gray-50 shadow-md rounded-lg">
                <Bot className="h-12 w-12 text-primary mx-auto mb-4" />
                <div className="flex items-center gap-2 mb-4 justify-center">
                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                    <p className="text-gray-600">
                        Ollie service data and interactions for {userDetails.first_name} will be displayed here.
                    </p>
                </div>
                <div className="mt-4 p-4 bg-blue-50 rounded-lg">
                    <p className="text-sm text-blue-800">No Ollie interaction data available yet.</p>
                </div>
            </div>
        )
    }

    if (!OllieChatData || !OllieChatData.data || OllieChatData.data.length === 0) {
        return (
            <>
                <div className="text-center p-8 bg-gray-50 shadow-md rounded-lg">
                    <Bot className="h-12 w-12 text-primary mx-auto mb-4" />
                    <p className="text-gray-600 mb-2">No Ollie data available</p>
                </div>
            </>
        )
    }
    
    return (
        <div className="flex-1 min-h-0 mb-4">
            <Card className="h-full border shadow-md">
                <ScrollArea className="h-[540px]" type="always">
                    <div
                        ref={chatContainerRef}
                        className="p-4 space-y-4 scroll-smooth"
                        style={{
                            scrollbarWidth: "thin",
                            scrollbarColor: "#cbd5e1 transparent",
                        }}
                    >
                        {messages.map((message: any, index: any) => {
                            // Do not render the last assistant message while it's being generated.
                            // The `TypingIndicator` will be displayed below instead.
                            if (
                                isLoading &&
                                message.sender === "assistant" &&
                                index === messages.length - 1
                            ) {
                                return null;
                            }

                            return (
                                <div
                                    key={message.id || `msg-${index}`}
                                    className={`flex items-start gap-3 ${message.sender === "user" ? "flex-row-reverse" : ""}`}
                                >
                                    <div
                                        className={`flex-shrink-0 w-10 h-10 rounded-full shadow-md ${message.sender === "user"
                                            ? "bg-gray-100 flex items-center justify-center"
                                            : "overflow-hidden"
                                            }`}
                                    >
                                        {message.sender === "user" ? (
                                            <UserIcon className="w-4 h-4 text-gray-600" />
                                        ) : (
                                            <Image
                                                src="/Ollie-logo1.png"
                                                alt="Ollie"
                                                width={48}
                                                height={48}
                                                className="w-full h-full object-cover"
                                            />
                                        )}
                                    </div>

                                    <div
                                        className={`group max-w-[85%] md:max-w-[70%] ${message.sender === "user" ? "text-right" : ""}`}
                                    >
                                        <div
                                            className={`rounded-2xl px-4 py-3 ${message.sender === "user"
                                                ? "bg-blue-600 text-white rounded-br-sm"
                                                : "bg-gray-50 text-gray-900 rounded-bl-sm border border-gray-200"
                                                }`}
                                        >
                                            <div className="text-sm leading-relaxed">
                                                <EnhancedMarkdown>{message.content}</EnhancedMarkdown>
                                            </div>
                                        </div>

                                        <div
                                            className={`text-xs text-gray-400 mt-1 px-1 ${message.sender === "user" ? "text-right" : "text-left"}`}
                                        >
                                            {message.createdAt
                                                ? format(new Date(message.createdAt), "HH:mm")
                                                : format(new Date(), "HH:mm")}
                                        </div>
                                    </div>
                                </div>
                            );
                        })}

                        {/* {(isLoading || isToolCalling) && <TypingIndicator />} */}
                        {/* {isToolCalling && <UniversityCardSkeleton count={1} />} */}
                        {/* Invisible element to anchor automatic scrolling */}
                        {/* <div ref={messagesEndRef} /> */}
                    </div>
                </ScrollArea>
            </Card>
        </div>
    );
}