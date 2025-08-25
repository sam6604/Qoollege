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
        queryKey: ["ollieChatData", userDetails.id],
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
            <div className="h-full flex items-center justify-center">
                <div className="text-center">
                    <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto mb-2" />
                    <p className="text-sm text-gray-600">Loading chat history...</p>
                </div>
            </div>
        )
    }

    if (!OllieChatData || !OllieChatData.data || OllieChatData.data.length === 0) {
        return (
            <div className="h-full flex items-center justify-center">
                <div className="text-center">
                    <Bot className="h-8 w-8 text-gray-400 mx-auto mb-2" />
                    <p className="text-sm text-gray-600">No chat history available</p>
                </div>
            </div>
        )
    }
    
    return (
        <Card className="h-full border shadow-sm">
            <ScrollArea className="h-full" type="always">
                <div
                    ref={chatContainerRef}
                    className="p-2 space-y-2 scroll-smooth"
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
                                    className={`flex items-start gap-2 ${message.sender === "user" ? "flex-row-reverse" : ""}`}
                                >
                                    <div
                                        className={`shrink-0 w-7 h-7 rounded-full ${message.sender === "user"
                                            ? "bg-gray-100 flex items-center justify-center"
                                            : "overflow-hidden"
                                            }`}
                                    >
                                        {message.sender === "user" ? (
                                            <UserIcon className="w-3 h-3 text-gray-600" />
                                        ) : (
                                            <Image
                                                src="/Ollie-logo1.png"
                                                alt="Ollie"
                                                width={28}
                                                height={28}
                                                className="w-full h-full object-cover"
                                            />
                                        )}
                                    </div>

                                    <div
                                        className={`group max-w-[85%] md:max-w-[75%] ${message.sender === "user" ? "text-right" : ""}`}
                                    >
                                        <div
                                            className={`rounded-lg px-3 py-2 ${message.sender === "user"
                                                ? "bg-blue-600 text-white"
                                                : "bg-gray-50 text-gray-900 border border-gray-200"
                                                }`}
                                        >
                                            <div className="text-xs leading-relaxed">
                                                <EnhancedMarkdown>{message.content}</EnhancedMarkdown>
                                            </div>
                                        </div>

                                        <div
                                            className={`text-xs text-gray-400 mt-0.5 px-1 ${message.sender === "user" ? "text-right" : "text-left"}`}
                                        >
                                            {message.created_at
                                                ? format(new Date(message.created_at), "HH:mm")
                                                : "N/A"}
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
    );
}