"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { format } from "date-fns";
import { Send, AlertCircle, User, Sparkles } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Markdown } from "@/components/chat/markdown"; // Assuming this component exists
import type { Session } from "next-auth";
import { useChat, type Message as AIMessage } from "@ai-sdk/react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import type { InitialChatMessage } from "./page"; // Import the transformed message type

// Add these styles for the fade-in animation
const fadeInKeyframes = `
      @keyframes fadeIn {
        from { opacity: 0; transform: translateY(5px); }
        to { opacity: 1; transform: translateY(0); }
      }
    `;
const styleSheet =
  typeof document !== "undefined" ? document.createElement("style") : null;
if (styleSheet) {
  styleSheet.innerText = fadeInKeyframes;
  document.head.appendChild(styleSheet);
}

interface ChatUiProps {
  initialMessages: InitialChatMessage[];
  session: Session | null;
  userId: string;
}

const isCurrentMonth = (date: Date): boolean => {
  const now = new Date();
  return (
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear()
  );
};

export default function ChatUi({
  initialMessages,
  session,
  userId,
}: ChatUiProps) {
  const monthlyMessageLimit = 100; // As per your original code

  const initialUserMessagesThisMonth = initialMessages.filter(
    (msg) =>
      msg.role === "user" &&
      msg.createdAt &&
      isCurrentMonth(new Date(msg.createdAt))
  ).length;

  const [newMessagesSentThisSession, setNewMessagesSentThisSession] =
    useState(0);
  const totalMonthlyMessages =
    initialUserMessagesThisMonth + newMessagesSentThisSession;
  const isLimitExceeded = totalMonthlyMessages >= monthlyMessageLimit;

  const defaultGreetingMessage: AIMessage = {
    id: "greeting-ollie",
    role: "assistant",
    content: `Hello ${
      session?.user?.firstName || "there"
    }! It's your friendly educational mentor Ollie! 😄 How can I help you today?`,
    createdAt: new Date(),
  };

  const messagesToUse =
    initialMessages.length > 0 ? initialMessages : [defaultGreetingMessage];

  const {
    messages,
    input,
    handleInputChange,
    handleSubmit,
    status,
    error,
    setMessages,
  } = useChat({
    api: "/api/chat",
    initialMessages: messagesToUse,
    id: userId, // Optional: for persisting chat history with a specific ID
    body: {
      // You can pass additional data to your API route if needed
      token: session?.backendToken,
      userId: userId,
    },
    onFinish: (message) => {
      // Called when a response is fully received
      if (message.role === "user") {
        setNewMessagesSentThisSession((prev) => prev + 1);
      }
    },
    onError: (err) => {
      // Handle API errors
      console.log(error);
      console.error("Chat API error:", err);
      // You could add a toast message here using react-hot-toast
    },
  });

  const chatContainerRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = useCallback(() => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTop =
        chatContainerRef.current.scrollHeight;
    }
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  const handleFormSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isLimitExceeded) return;
    handleSubmit(e);
  };

  const handleSendClick = () => {
    if (isLimitExceeded || !input.trim() || status === "streaming") return;
    // Create a synthetic event if handleSubmit expects one and you're not using a form
    const fakeForm = document.createElement("form");
    const submitEvent = new Event("submit", {
      bubbles: true,
      cancelable: true,
    });
    // Attach a reference to the input if needed by handleSubmit internals
    // For `useChat`, just calling handleSubmit without event might work if it's designed to.
    // Or, ensure it's called within a form's onSubmit.
    // For simplicity, we'll assume handleSubmit can be called directly if not in a form context,
    // or we ensure it's part of a form.

    // To correctly use handleSubmit, it's best to trigger it via a form submission.
    // If you must call it from a button click outside a form, you might need to manually construct the event
    // or adjust how `useChat`'s handleSubmit is invoked.
    // The simplest is to ensure the button is type="submit" within the form.

    // If the button is outside the form or type="button", you'd call handleSubmit directly:
    // handleSubmit(); // This might need an argument depending on useChat's implementation
    // For now, let's assume the button is type="submit" and inside the form.
  };

  return (
    <div className="flex flex-col h-[calc(100vh-8rem)] md:h-[calc(100vh-10rem)] rounded-lg border bg-white mt-6">
      <style
        dangerouslySetInnerHTML={{
          __html: `::selection { background-color: #000000; color: #ffffff; }`,
        }}
      />

      {isLimitExceeded && (
        <Alert variant="destructive" className="mx-2 sm:mx-6 my-4">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Message Limit Reached</AlertTitle>
          <AlertDescription>
            You've used all {monthlyMessageLimit} messages for this month. Your
            limit will reset on the 1st of next month.
          </AlertDescription>
        </Alert>
      )}

      {error && (
        <Alert variant="destructive" className="mx-2 sm:mx-6 my-4">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Chat Error</AlertTitle>
          <AlertDescription>
            {error.message || "An unexpected error occurred. Please try again."}
          </AlertDescription>
        </Alert>
      )}

      <div
        ref={chatContainerRef}
        className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-4"
        style={{ scrollbarWidth: "thin" }}
      >
        {messages.map((message, index) => (
          <div key={message.id || `msg-${index}`} className="flex flex-col">
            <div
              className={`flex items-start gap-2.5 ${
                message.role === "user" ? "justify-end" : "justify-start"
              }`}
            >
              {message.role === "assistant" && (
                <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                  <Sparkles className="w-5 h-5" />
                </div>
              )}
              <div
                className={`p-3 rounded-xl max-w-[80%] md:max-w-[70%] w-fit ${
                  message.role === "user"
                    ? "bg-primary text-primary-foreground rounded-br-none"
                    : "bg-muted text-foreground rounded-bl-none"
                }`}
                style={{
                  animation:
                    message.role === "assistant" &&
                    status === "streaming" &&
                    index === messages.length - 1
                      ? "none"
                      : "fadeIn 0.3s ease-out",
                }}
              >
                <div className="text-sm markdown-content leading-relaxed">
                  <Markdown>{message.content}</Markdown>
                </div>
              </div>
              {message.role === "user" && (
                <div className="flex-shrink-0 w-8 h-8 rounded-full bg-muted flex items-center justify-center text-foreground">
                  <User className="w-5 h-5" />
                </div>
              )}
            </div>
            <div
              className={`text-xs text-muted-foreground mt-1 ${
                message.role === "user" ? "text-right" : "text-left ml-10"
              }`}
            >
              {message.createdAt
                ? format(new Date(message.createdAt), "HH:mm")
                : format(new Date(), "HH:mm")}
            </div>
          </div>
        ))}
      </div>

      <div className="border-t bg-background px-4 sm:px-6 py-3">
        <form onSubmit={handleFormSubmit} className="flex items-center gap-2">
          <Input
            placeholder={
              isLimitExceeded ? "Message limit reached" : "Type your message..."
            }
            value={input}
            onChange={handleInputChange}
            className="flex-1"
            disabled={status === "streaming" || isLimitExceeded}
            aria-label="Chat input"
          />
          <Button
            type="submit"
            size="icon"
            className="shrink-0"
            disabled={
              status === "streaming" || !input.trim() || isLimitExceeded
            }
            aria-label="Send message"
          >
            <Send className="h-5 w-5" />
          </Button>
        </form>
      </div>
    </div>
  );
}
