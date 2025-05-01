"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { format } from "date-fns";
import { Send, AlertCircle } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Markdown } from "@/components/chat/markdown";
import type { Message } from "./page";
import type { Session } from "next-auth";
import { fetchWithAuth } from "@/lib/api";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Progress } from "@/components/ui/progress";
import Image from "next/image";

// Add these styles for the fade-in animation
const fadeInKeyframes = `
  @keyframes fadeIn {
    from { opacity: 0; }
    to { opacity: 1; }
  }
`;

interface ChatInterfaceProps {
  initialMessages: Message[];
  session: Session | null;
}

// Helper function to check if a date is in the current month
const isCurrentMonth = (date: Date): boolean => {
  const now = new Date();
  return (
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear()
  );
};

export default function ChatInterface({
  initialMessages,
  session,
}: ChatInterfaceProps) {
  const monthlyMessageLimit = 100;

  // Count user messages from the current month in initialMessages
  const initialUserMessagesThisMonth = initialMessages.filter(
    (msg) => msg.sender === "user" && isCurrentMonth(new Date(msg.timestamp))
  ).length;

  // State to track messages sent in the current session
  const [newMessagesSent, setNewMessagesSent] = useState(0);
  const [isLimitExceeded, setIsLimitExceeded] = useState(
    initialUserMessagesThisMonth >= monthlyMessageLimit
  );

  // Calculate total messages for the current month
  const totalMonthlyMessages = initialUserMessagesThisMonth + newMessagesSent;

  const [messages, setMessages] = useState<Message[]>(() => {
    if (initialMessages && initialMessages.length > 0) {
      return initialMessages;
    }

    // Default message if no initial messages are provided
    return [
      {
        id: "1",
        content: `Hello ${session?.user.firstName}! It's your friendly educational mentor! 😄 How can I help you today?`,
        sender: "bot",
        timestamp: new Date(),
      },
    ];
  });

  const [newMessage, setNewMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const chatContainerRef = useRef<HTMLDivElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    async function getData() {
      const response = await fetchWithAuth(
        `${process.env.NEXT_PUBLIC_API_URL}/api/v1/ChatMessages?skip=0&limit=100`,
        {
          method: "GET",
          headers: {
            accept: "application/json",
          },
        },
        session?.backendToken
      );
      const res = await response.json();
    }
  }, []);

  const scrollToBottom = useCallback(() => {
    if (chatContainerRef.current) {
      const { scrollHeight, clientHeight } = chatContainerRef.current;
      chatContainerRef.current.scrollTo({
        top: scrollHeight - clientHeight,
        behavior: "smooth",
      });
    }
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [scrollToBottom]);

  // Clean up any pending requests on unmount
  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, []);

  const handleSend = async () => {
    if (!newMessage.trim() || isLoading || isLimitExceeded) return;

    // Check if sending this message would exceed the limit
    if (totalMonthlyMessages >= monthlyMessageLimit) {
      setIsLimitExceeded(true);
      return;
    }

    // Cancel any ongoing request
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    // Increment the count of new messages sent this session
    setNewMessagesSent((prev) => prev + 1);

    // Check if this message puts us at the limit
    if (totalMonthlyMessages + 1 >= monthlyMessageLimit) {
      setIsLimitExceeded(true);
    }

    const userMessage: Message = {
      id: Date.now().toString(),
      content: newMessage,
      sender: "user",
      timestamp: new Date(),
    };

    // Add a placeholder for the bot's response with streaming flag
    const botMessageId = (Date.now() + 1).toString();
    const botMessage: Message = {
      id: botMessageId,
      content: "",
      sender: "bot",
      timestamp: new Date(),
      isStreaming: true,
    };

    setMessages((prev) => [...prev, userMessage, botMessage]);
    setNewMessage("");
    setIsLoading(true);

    // Add immediate scroll to bottom after user message is added
    setTimeout(scrollToBottom, 0);

    // Create a new AbortController for this request
    abortControllerRef.current = new AbortController();
    const signal = abortControllerRef.current.signal;

    try {
      // Skip the initial bot greeting when sending history to API
      const historyToSend = messages.length > 1 ? messages : [];

      const response = await fetchWithAuth(
        "/api/chat",
        {
          method: "POST",
          body: JSON.stringify({
            message: newMessage,
            history: historyToSend.map((msg) => ({
              role: msg.sender === "user" ? "user" : "model",
              parts: msg.content,
            })),
          }),
          signal,
        },
        session?.backendToken
      );

      if (!response.ok) {
        throw new Error(`Server responded with ${response.status}`);
      }

      if (!response.body) {
        throw new Error("Response body is null");
      }

      // Read the stream
      let previousContentLength = 0;
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let accumulatedContent = "";

      while (true) {
        const { done, value } = await reader.read();

        if (done) {
          break;
        }

        // Decode the chunk and append to accumulated content
        const chunk = decoder.decode(value, { stream: true });
        accumulatedContent += chunk;

        // Calculate the new content that needs to be animated
        const newContentStartIndex = previousContentLength;
        previousContentLength = accumulatedContent.length;

        // Update the message with the accumulated content and animation data
        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === botMessageId
              ? {
                  ...msg,
                  content: accumulatedContent,
                  newContentStartIndex: newContentStartIndex,
                }
              : msg
          )
        );

        // Scroll to bottom with each update
        scrollToBottom();
      }

      // Final update to remove streaming flag
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === botMessageId ? { ...msg, isStreaming: false } : msg
        )
      );
    } catch (error) {
      // Only handle error if it's not an abort error
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        console.error("Error:", error);

        // Update the message with error content
        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === botMessageId
              ? {
                  ...msg,
                  content: "Sorry, I encountered an error. Please try again.",
                  isStreaming: false,
                }
              : msg
          )
        );
      }
    } finally {
      setIsLoading(false);
      abortControllerRef.current = null;
    }
  };

  // Calculate percentage of limit used
  const limitPercentage = Math.min(
    (totalMonthlyMessages / monthlyMessageLimit) * 100,
    100
  );

  // Add the style tag with keyframes in the return statement, right after the opening div
  return (
    <div className="flex flex-col h-[calc(100vh-5rem)] rounded-lg border bg-white mt-6">
      <style
        dangerouslySetInnerHTML={{
          __html: `
    ::selection {
      background-color: #000000;
      color: #ffffff;
    }
  `,
        }}
      />
      {/* Fixed Header */}
      <div className="flex items-center justify-between border-b px-6 py-4">
        <h2 className="text-lg font-medium">Ollie</h2>
        <div className="flex items-center gap-2">
          <span className="text-sm text-gray-500">
            {totalMonthlyMessages} / {monthlyMessageLimit} messages
          </span>
        </div>
      </div>

      {/* Rate Limit Alert */}
      {isLimitExceeded && (
        <Alert variant="destructive" className="mx-6 my-4">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Message Limit Reached</AlertTitle>
          <AlertDescription>
            You've used all {monthlyMessageLimit} messages for this month. Your
            limit will reset on the 1st of next month.
          </AlertDescription>
        </Alert>
      )}

      {/* Message Usage Progress Bar */}
      <div className="px-6 py-2">
        <Progress
          indicatorClassName="bg-blue-500"
          value={limitPercentage}
          className="h-2"

          // indicatorClassName={
          //   limitPercentage > 90
          //     ? "bg-red-500"
          //     : limitPercentage > 70
          //     ? "bg-amber-500"
          //     : "bg-green-500"
          // }
        />
        <p className="text-xs text-gray-500 mt-1 text-right">
          {monthlyMessageLimit - totalMonthlyMessages} messages remaining this
          month
        </p>
      </div>

      {/* Scrollable Messages Container */}
      <div
        ref={chatContainerRef}
        className="flex-1 overflow-y-auto px-6 py-4"
        style={{ scrollbarWidth: "thin" }}
      >
        {messages.map((message) => (
          <div key={message.id} className="mb-4">
            <div
              className={`flex items-center gap-2 mb-1 ${
                message.sender === "user" ? "justify-end" : "justify-start"
              }`}
            >
              {message.sender === "bot" ? (
                <>
                  <Image
                    src="/Ollie.png"
                    alt="Assistant"
                    width={24}
                    height={24}
                    className="rounded-full object-cover"
                  />
                  <span className="text-sm text-[#71717A]">
                    Ollie
                  </span>
                  <span className="text-sm text-[#71717A]">
                    {format(message.timestamp, "HH:mm")}
                  </span>
                </>
              ) : (
                <>
                  <span className="text-sm text-[#71717A]">
                    {session?.user.firstName}
                  </span>
                  <span className="text-sm text-[#71717A]">
                    {format(message.timestamp, "HH:mm")}
                  </span>
                  <Image
                    src="/Profile.png"
                    alt="User"
                    width={24}
                    height={24}
                    className="rounded-full object-cover"
                  />
                </>
              )}
            </div>
            <div
              className={`flex ${
                message.sender === "user" ? "justify-end" : "justify-start"
              }`}
            >
              {message.sender === "user" ? (
                <div
                  className={`rounded-2xl px-4 py-3 max-w-[85%] ${
                    message.sender === "user"
                      ? "bg-primary text-primary-foreground"
                      : "bg-[#F4F4F5]"
                  }`}
                >
                  <div className="text-sm whitespace-pre-wrap">
                    {message.content}
                  </div>
                </div>
              ) : (
                <div
                  className={`rounded-2xl px-4 py-3 max-w-[85%] bg-[#F4F4F5]`}
                >
                  <div className="text-sm markdown-content">
                    {message.isStreaming &&
                    message.newContentStartIndex !== undefined ? (
                      <>
                        <Markdown>
                          {message.content.substring(
                            0,
                            message.newContentStartIndex
                          )}
                        </Markdown>
                        <span
                          style={{
                            animation: "fadeIn 0.3s ease-in-out",
                            display: "inline-block",
                          }}
                        >
                          <Markdown>
                            {message.content.substring(
                              message.newContentStartIndex
                            )}
                          </Markdown>
                        </span>
                      </>
                    ) : (
                      <Markdown>{message.content}</Markdown>
                    )}
                    {message.isStreaming && (
                      <span className="inline-block ml-1">⋯</span>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      {/* Fixed Input Area */}
      <div className="border-t bg-white px-6 py-4">
        <div className="flex items-center gap-2">
          <Input
            placeholder={
              isLimitExceeded
                ? "Message limit reached for this month"
                : "Type your message here..."
            }
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !isLimitExceeded) {
                handleSend();
              }
            }}
            className="flex-1"
            disabled={isLoading || isLimitExceeded}
          />
          <Button
            onClick={handleSend}
            size="icon"
            className="shrink-0 bg-primary text-primary-foreground"
            disabled={isLoading || !newMessage.trim() || isLimitExceeded}
          >
            <Send className="h-5 w-5" />
          </Button>
        </div>
      </div>
    </div>
  );
}
