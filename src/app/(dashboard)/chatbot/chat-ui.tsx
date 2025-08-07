"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { format } from "date-fns";
import {
  Send,
  AlertCircle,
  User,
  Sparkles,
  Loader2,
  Crown,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import type { Session } from "next-auth";
import { useChat, type Message } from "@ai-sdk/react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Progress } from "@/components/ui/progress";
import type { InitialChatMessage } from "./page";
import Image from "next/image";
import EnhancedMarkdown from "@/components/chat/enhanced-markdown";
import UniversityCardSkeleton from "@/components/chat/university-card-skeleton";
import { UpgradePopup } from "@/components/ui/upgrade-popup";

interface ChatUiProps {
  initialMessages: InitialChatMessage[];
  session: Session | null;
  userId: string;
}

// Message limit for free users
const FREE_USER_MESSAGE_LIMIT = 10;

const WelcomeMessage = ({ userName }: { userName?: string }) => (
  <div className="flex items-start gap-3 mb-4">
    <div className="flex-shrink-0 w-10 h-10 rounded-full overflow-hidden shadow-md">
      <Image
        src="/Ollie-logo1.png"
        alt="Ollie"
        width={40}
        height={40}
        className="w-full h-full object-cover"
      />
    </div>
    <Card className="p-4 bg-gradient-to-r from-blue-50 to-purple-50 border-blue-200 max-w-md">
      <div className="text-sm">
        <p className="font-medium text-gray-900 mb-2">
          👋 Hey {userName || "there"}! I'm Ollie, your college advisor!
        </p>
        <p className="text-gray-600 text-xs leading-relaxed">
          I'm here to help you discover amazing universities, explore programs,
          and plan your college journey. Ask me about specific schools, or let
          me recommend some perfect matches for you!
        </p>
      </div>
    </Card>
  </div>
);

const MessageLimitBanner = ({
  used,
  limit,
}: {
  used: number;
  limit: number;
}) => {
  const percentage = (used / limit) * 100;
  const isWarning = percentage >= 80;
  const isExceeded = used >= limit;

  if (used === 0) return null;

  return (
    <Alert
      variant={isExceeded ? "destructive" : isWarning ? "default" : "default"}
      className="mb-4 border-l-4 flex-shrink-0"
    >
      <AlertCircle className="h-4 w-4" />
      <AlertTitle className="text-sm font-medium">
        {isExceeded
          ? "Message Limit Reached"
          : `${used}/${limit} Messages Used This Month`}
      </AlertTitle>
      <AlertDescription className="text-xs">
        {isExceeded
          ? "Your limit will reset on the 1st of next month. Upgrade for unlimited messages!"
          : percentage >= 80
            ? "You're running low on messages for this month."
            : "Your usage will reset on the 1st of next month."}
        <div className="w-full bg-gray-200 rounded-full h-1.5 mt-2">
          <div
            className={`h-1.5 rounded-full transition-all duration-300 ${
              isExceeded
                ? "bg-red-500"
                : isWarning
                  ? "bg-yellow-500"
                  : "bg-blue-500"
            }`}
            style={{ width: `${Math.min(percentage, 100)}%` }}
          />
        </div>
      </AlertDescription>
    </Alert>
  );
};

const TypingIndicator = () => (
  <div className="flex items-start gap-3">
    <div className="flex-shrink-0 w-8 h-8 rounded-full overflow-hidden">
      <Image
        src="/Ollie-logo1.png"
        alt="Ollie"
        width={32}
        height={32}
        className="w-full h-full object-cover"
      />
    </div>
    <div className="bg-gray-100 rounded-2xl rounded-bl-sm px-4 py-3 max-w-xs">
      <div className="flex items-center gap-1">
        <div className="flex gap-1">
          <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
          <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
          <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
        </div>
        <span className="text-xs text-gray-500 ml-2">Ollie is thinking...</span>
      </div>
    </div>
  </div>
);

const MessageLimitIndicator = ({
  currentMessages,
  maxMessages,
  isLimitExceeded,
  onUpgradeClick,
}: {
  currentMessages: number;
  maxMessages: number;
  isLimitExceeded: boolean;
  onUpgradeClick: () => void;
}) => {
  const remainingMessages = Math.max(0, maxMessages - currentMessages);
  const progressPercentage = (currentMessages / maxMessages) * 100;

  if (isLimitExceeded) {
    return (
      <Alert className="mb-4 border-amber-200 bg-amber-50">
        <Crown className="h-4 w-4 text-amber-600" />
        <AlertTitle className="text-amber-800">
          Message Limit Reached
        </AlertTitle>
        <AlertDescription className="text-amber-700">
          <div className="space-y-3">
            <p>
              You've used all {maxMessages} free messages. Upgrade to Premium
              for unlimited chat with Ollie!
            </p>
            <Button
              onClick={onUpgradeClick}
              className="bg-main hover:bg-main/90 text-white font-medium"
              size="sm"
            >
              <Crown className="h-4 w-4 mr-2" />
              Upgrade to Premium
            </Button>
          </div>
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <Alert className="mb-4 border-blue-200 bg-blue-50">
      <Sparkles className="h-4 w-4 text-blue-600" />
      <AlertTitle className="text-blue-800">Free Plan</AlertTitle>
      <AlertDescription className="text-blue-700">
        <div className="space-y-3">
          <div className="flex items-center justify-between text-sm">
            <span>{remainingMessages} messages remaining</span>
            <span className="font-medium">
              {currentMessages}/{maxMessages}
            </span>
          </div>
          <Progress value={progressPercentage} className="h-2 bg-blue-200" />
          <div className="flex items-center justify-between">
            <span className="text-xs">Upgrade for unlimited messages</span>
            <Button
              onClick={onUpgradeClick}
              variant="outline"
              size="sm"
              className="border-blue-300 text-blue-700 hover:bg-blue-100"
            >
              <Crown className="h-3 w-3 mr-1" />
              Upgrade
            </Button>
          </div>
        </div>
      </AlertDescription>
    </Alert>
  );
};

export default function ChatUi({
  initialMessages,
  session,
  userId,
}: ChatUiProps) {
  // Check if user has active subscription
  const hasActiveSubscription =
    session?.user?.stripeSubscriptionStatus === "active";

  // Count initial user messages for free users
  const initialUserMessages = hasActiveSubscription
    ? 0
    : initialMessages.filter((msg) => msg.role === "user").length;

  const [newMessagesSentThisSession, setNewMessagesSentThisSession] =
    useState(0);
  const [isToolCalling, setIsToolCalling] = useState(false);
  const [isUpgradePopupOpen, setIsUpgradePopupOpen] = useState(false);

  // Calculate total user messages for free users
  const totalUserMessages = hasActiveSubscription
    ? 0
    : initialUserMessages + newMessagesSentThisSession;

  const isLimitExceeded =
    !hasActiveSubscription && totalUserMessages >= FREE_USER_MESSAGE_LIMIT;

  const chatContainerRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const { messages, input, handleInputChange, handleSubmit, isLoading, error } =
    useChat({
      api: "/api/chat",
      initialMessages: initialMessages.length > 0 ? initialMessages : [],
      id: userId,
      body: {
        token: session?.backendToken,
        userId: userId,
      },
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        headers.set("Authorization", `Bearer ${session?.backendToken}`);
        return fetch(input, { ...init, headers });
      },
      onFinish: (message) => {
        if (message.role === "user" && !hasActiveSubscription) {
          setNewMessagesSentThisSession((prev) => prev + 1);
        }
        setIsToolCalling(false);
      },
      onError: (err) => {
        console.error("Chat API error:", err);
        setIsToolCalling(false);
      },
    });

  const scrollToBottom = useCallback((immediate = false) => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({
        behavior: immediate ? "auto" : "smooth",
        block: "start",
      });
    }
  }, []);

  useEffect(() => {
    // Multiple scroll attempts to ensure it works even if content is still loading
    const timers = [
      setTimeout(() => scrollToBottom(), 50),
      setTimeout(() => scrollToBottom(), 200),
      setTimeout(() => scrollToBottom(), 500),
    ];

    return () => timers.forEach(clearTimeout);
  }, [messages, scrollToBottom]);

  useEffect(() => {
    if (inputRef.current && !isLoading) {
      inputRef.current.focus();
    }
  }, [isLoading]);

  // Scroll to bottom when the component mounts or messages change.
  // This ensures that we scroll down when the user sends a message.
  useEffect(() => {
    scrollToBottom(true);
  }, [messages.length, scrollToBottom]);

  // Scroll to bottom after an AI response is fully streamed.
  // This is triggered when `isLoading` becomes false.
  useEffect(() => {
    if (!isLoading) {
      // A brief delay to ensure the new message has been rendered.
      const timer = setTimeout(() => scrollToBottom(true), 100);
      return () => clearTimeout(timer);
    }
  }, [isLoading, scrollToBottom]);

  const handleUpgradeSuccess = () => {
    setIsUpgradePopupOpen(false);
    // Refresh the page to update subscription status
    window.location.reload();
  };

  const handleFormSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isLimitExceeded || !input.trim() || isLoading) return;

    // Check if the user is asking for recommendations or university info
    const lowerInput = input.toLowerCase();
    if (
      lowerInput.includes("recommend") ||
      lowerInput.includes("suggest") ||
      lowerInput.includes("what universities") ||
      lowerInput.includes("which schools") ||
      lowerInput.includes("tell me about") ||
      lowerInput.includes("information about")
    ) {
      setIsToolCalling(true);
    }

    // Immediately scroll to bottom when sending a message
    setTimeout(() => scrollToBottom(true), 0);

    handleSubmit(e);
  };

  const hasMessages = messages.length > 0;
  const showWelcome = !hasMessages;

  return (
    <div className="flex flex-col h-[calc(100vh-5rem)] w-full mt-4">
      {/* Message Limit Indicator for free users */}
      {!hasActiveSubscription && (
        <MessageLimitIndicator
          currentMessages={totalUserMessages}
          maxMessages={FREE_USER_MESSAGE_LIMIT}
          isLimitExceeded={isLimitExceeded}
          onUpgradeClick={() => setIsUpgradePopupOpen(true)}
        />
      )}

      {/* Error Alert - Fixed height */}
      {error && (
        <Alert variant="destructive" className="mb-4 flex-shrink-0">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Connection Error</AlertTitle>
          <AlertDescription>
            {error.message || "Something went wrong. Please try again."}
          </AlertDescription>
        </Alert>
      )}

      {/* Messages Area - Scrollable with calculated height */}
      <div className="flex-1 min-h-0 mb-4">
        <Card className="h-full border-0 shadow-none">
          <ScrollArea className="h-full" type="always">
            <div
              ref={chatContainerRef}
              className="p-4 space-y-4 scroll-smooth"
              style={{
                scrollbarWidth: "thin",
                scrollbarColor: "#cbd5e1 transparent",
              }}
            >
              {showWelcome && (
                <WelcomeMessage userName={session?.user?.firstName} />
              )}

              {messages.map((message, index) => {
                // Do not render the last assistant message while it's being generated.
                // The `TypingIndicator` will be displayed below instead.
                if (
                  isLoading &&
                  message.role === "assistant" &&
                  index === messages.length - 1
                ) {
                  return null;
                }

                return (
                  <div
                    key={message.id || `msg-${index}`}
                    className={`flex items-start gap-3 ${
                      message.role === "user" ? "flex-row-reverse" : ""
                    }`}
                    // Commented out streaming animation classes: animate-in fade-in-50 slide-in-from-bottom-2 duration-300
                  >
                    <div
                      className={`flex-shrink-0 w-8 h-8 rounded-full ${
                        message.role === "user"
                          ? "bg-gray-100 flex items-center justify-center"
                          : "overflow-hidden"
                      }`}
                    >
                      {message.role === "user" ? (
                        <User className="w-4 h-4 text-gray-600" />
                      ) : (
                        <Image
                          src="/Ollie-logo1.png"
                          alt="Ollie"
                          width={32}
                          height={32}
                          className="w-full h-full object-cover"
                        />
                      )}
                    </div>

                    <div
                      className={`group max-w-[85%] md:max-w-[70%] overflow-hidden ${
                        message.role === "user" ? "text-right" : ""
                      }`}
                    >
                      <div
                        className={`rounded-2xl px-4 py-3 overflow-hidden ${
                          message.role === "user"
                            ? "bg-blue-600 text-white rounded-br-sm"
                            : "bg-gray-50 text-gray-900 rounded-bl-sm border border-gray-200"
                        }`}
                      >
                        <div className="text-sm leading-relaxed overflow-hidden">
                          <EnhancedMarkdown>{message.content}</EnhancedMarkdown>
                          {/* <pre className="whitespace-pre-wrap break-words overflow-hidden text-wrap max-w-full">
                            {JSON.stringify(message.content, null, 2)}
                          </pre> */}
                        </div>
                      </div>

                      <div
                        className={`text-xs text-gray-400 mt-1 px-1 ${
                          message.role === "user" ? "text-right" : "text-left"
                        }`}
                      >
                        {message.createdAt
                          ? format(new Date(message.createdAt), "HH:mm")
                          : format(new Date(), "HH:mm")}
                      </div>
                    </div>
                  </div>
                );
              })}

              {(isLoading || isToolCalling) && <TypingIndicator />}
              {/* {isToolCalling && <UniversityCardSkeleton count={1} />} */}
              {/* Invisible element to anchor automatic scrolling */}
              <div ref={messagesEndRef} />
            </div>
          </ScrollArea>
        </Card>
      </div>

      {/* Input Area - Fixed height at bottom */}
      <div className="flex-shrink-0 h-auto">
        <Card className="border border-gray-200 bg-white shadow-sm">
          <div className="p-4">
            <form onSubmit={handleFormSubmit} className="flex items-end gap-3">
              <div className="flex-1 relative">
                <Input
                  ref={inputRef}
                  placeholder={
                    isLimitExceeded
                      ? "Message limit reached. Upgrade to continue chatting..."
                      : "Ask me about universities, programs, or get personalized recommendations..."
                  }
                  value={input}
                  onChange={handleInputChange}
                  disabled={isLoading || isLimitExceeded}
                  className="pr-12 py-3 text-sm resize-none border-gray-200 focus:border-blue-300 focus:ring-blue-200"
                  maxLength={1000}
                />
                {input.length > 800 && (
                  <Badge
                    variant="secondary"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-xs"
                  >
                    {1000 - input.length}
                  </Badge>
                )}
              </div>

              <Button
                type="submit"
                size="icon"
                disabled={isLoading || !input.trim() || isLimitExceeded}
                className="shrink-0 h-10 w-10 rounded-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200"
              >
                {isLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </Button>
            </form>

            <div className="flex items-center justify-between mt-2 text-xs text-gray-500">
              <span>Press Enter to send • Shift+Enter for new line</span>
            </div>
          </div>
        </Card>
      </div>

      {/* Upgrade Popup */}
      <UpgradePopup
        isOpen={isUpgradePopupOpen}
        onClose={() => setIsUpgradePopupOpen(false)}
        onSuccess={handleUpgradeSuccess}
      />
    </div>
  );
}
