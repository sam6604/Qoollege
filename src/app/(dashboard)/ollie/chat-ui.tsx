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
import { useChat, type Message } from "@ai-sdk/react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Progress } from "@/components/ui/progress";
import type { InitialChatMessage } from "./page";
import Image from "next/image";
import { Markdown } from "@/components/chat/markdown";
import { UpgradePopup } from "@/components/ui/upgrade-popup";
import { authClient } from "@/lib/auth-client";
import {
  TaskProposalCard,
  type TaskProposalData,
} from "@/components/chat/task-proposal-card";
import { motion, AnimatePresence } from "framer-motion";

interface ChatUiProps {
  initialMessages: InitialChatMessage[];
  userId: string;
}

// Message limit for free users
const FREE_USER_MESSAGE_LIMIT = 10;

const WelcomeMessage = ({ userName }: { userName?: string }) => (
  <div className="flex items-start gap-3 mb-4">
    <div className="shrink-0 w-10 h-10 rounded-full overflow-hidden shadow-md">
      <Image
        src="/Ollie-logo1.png"
        alt="Ollie"
        width={40}
        height={40}
        className="w-full h-full object-cover"
      />
    </div>
    <Card className="p-4 max-w-md bg-muted/50 border border-border">
      <div className="text-sm">
        <p className="font-medium text-foreground mb-2">
          👋 Hey {userName || "there"}! I'm Ollie, your college advisor!
        </p>
        <p className="text-muted-foreground text-xs leading-relaxed">
          I'm here to help you discover amazing universities, explore programs,
          and plan your college journey. Ask me about specific schools, or let
          me recommend some perfect matches for you!
        </p>
      </div>
    </Card>
  </div>
);

const TypingIndicator = () => (
  <div className="flex items-start gap-3">
    <div className="shrink-0 w-8 h-8 rounded-full overflow-hidden">
      <Image
        src="/Ollie-logo1.png"
        alt="Ollie"
        width={32}
        height={32}
        className="w-full h-full object-cover"
      />
    </div>
    <div className="bg-muted rounded-2xl rounded-bl-sm px-4 py-3 max-w-xs">
      <div className="flex items-center gap-1">
        <div className="flex gap-1">
          <div className="w-2 h-2 bg-muted-foreground/50 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
          <div className="w-2 h-2 bg-muted-foreground/50 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
          <div className="w-2 h-2 bg-muted-foreground/50 rounded-full animate-bounce"></div>
        </div>
        <span className="text-xs text-muted-foreground ml-2">
          Ollie is thinking...
        </span>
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
  const progressPercentage = Math.min(
    100,
    (currentMessages / maxMessages) * 100
  );

  if (isLimitExceeded) {
    return (
      <Alert className="mb-4">
        <Crown className="h-4 w-4 text-amber-600" />
        <AlertTitle className="text-foreground">
          Message Limit Reached
        </AlertTitle>
        <AlertDescription className="text-muted-foreground">
          <div className="space-y-3">
            <p className="text-sm">
              You've used all {maxMessages} free messages.
            </p>
            <div className="flex items-center gap-2">
              <div className="flex-1">
                <Progress value={100} className="h-2" />
              </div>
              <span className="text-xs font-medium">
                {maxMessages}/{maxMessages}
              </span>
            </div>
            <Button
              onClick={onUpgradeClick}
              className="bg-main hover:bg-main/90 text-white font-medium"
              size="sm"
            >
              <Crown className="h-4 w-4 mr-2" />
              Upgrade to keep chatting
            </Button>
          </div>
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <Alert className="mb-4">
      <Sparkles className="h-4 w-4 text-primary" />
      <AlertTitle className="text-foreground">Free Plan</AlertTitle>
      <AlertDescription className="text-muted-foreground">
        <div className="space-y-3">
          <div className="flex items-center justify-between text-sm">
            <span>{remainingMessages} messages remaining</span>
            <span className="font-medium">
              {currentMessages}/{maxMessages}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex-1">
              <Progress value={progressPercentage} className="h-2" />
            </div>
            <span className="text-xs font-medium">
              {Math.round(progressPercentage)}%
            </span>
          </div>
          <div className="flex items-center justify-end">
            <Button
              onClick={onUpgradeClick}
              variant="outline"
              size="sm"
              className="hover:bg-accent"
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

export default function ChatUi({ initialMessages, userId }: ChatUiProps) {
  const [session, setSession] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Get session on component mount
  useEffect(() => {
    const getSession = async () => {
      try {
        const sessionData = await authClient.getSession();
        setSession(sessionData.data);
      } catch (error) {
        console.error("Error getting session:", error);
      } finally {
        setIsLoading(false);
      }
    };
    getSession();
  }, []);

  // Check if user has active subscription
  const hasActiveSubscription =
    session?.user?.stripeSubscriptionStatus === "active";

  console.log("session", session);

  // Derived count: user messages from the live messages array (lifetime)
  const chatContainerRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const {
    messages,
    input,
    handleInputChange,
    handleSubmit,
    append,
    isLoading: chatLoading,
    error,
  } = useChat({
    api: "/api/chat",
    initialMessages: initialMessages.length > 0 ? initialMessages : [],
    id: userId,
    onFinish: () => {
      // No special handling needed for plain text responses
    },
    onError: (err) => {
      console.error("Chat API error:", err);
    },
    onToolCall: ({ toolCall }) => {
      // Handle task proposal tool call
      console.log("=== TOOL CALL DETECTED ===");
      console.log("Tool name:", toolCall.toolName);
      console.log("Tool call args:", toolCall.args);
      console.log("Full toolCall object:", JSON.stringify(toolCall, null, 2));

      if (toolCall.toolName === "proposeTask") {
        console.log("✅ ProposeTask tool call detected!");

        // The args contain the parameters passed to the tool
        // We need to construct the TaskProposalData from these args
        if (toolCall.args) {
          const args = toolCall.args as any;
          console.log("Args received:", {
            title: args.title,
            taskTypeName: args.taskTypeName,
            categoryName: args.categoryName,
          });

          const proposal: TaskProposalData & { _metadata?: any } = {
            title: args.title,
            description: args.description,
            taskType: args.taskTypeName,
            category: args.categoryName,
            universityName: args.universityName,
            status: "Pending",
            _metadata: {
              taskTypeId: args.taskTypeId,
              universityId: args.universityId,
            },
          };
          console.log("📝 Constructed proposal:", proposal);
          console.log("Current chatLoading state:", chatLoading);

          // Store as pending - will be shown after chat loading completes
          setPendingProposal(proposal);
          console.log("✅ Pending proposal stored!");
        } else {
          console.error("❌ No args in toolCall!");
        }
      } else {
        console.log("ℹ️ Not a proposeTask call, ignoring");
      }
    },
  });

  const [isUpgradePopupOpen, setIsUpgradePopupOpen] = useState(false);
  const [taskProposal, setTaskProposal] = useState<
    (TaskProposalData & { _metadata?: any }) | null
  >(null);
  const [isCreatingTask, setIsCreatingTask] = useState(false);
  const [pendingProposal, setPendingProposal] =
    useState<TaskProposalData | null>(null);

  // Debug logging for task proposal state changes
  useEffect(() => {
    console.log("📊 Task proposal state changed:", taskProposal);
  }, [taskProposal]);

  // Debug logging for pending proposal state changes
  useEffect(() => {
    console.log("⏳ Pending proposal state changed:", pendingProposal);
  }, [pendingProposal]);

  // Debug logging for chatLoading state changes
  useEffect(() => {
    console.log("💬 Chat loading state changed:", chatLoading);
  }, [chatLoading]);

  // Show task proposal only after AI has finished responding
  useEffect(() => {
    console.log(
      "🔍 Checking if should show proposal - chatLoading:",
      chatLoading,
      "pendingProposal:",
      pendingProposal
    );
    if (!chatLoading && pendingProposal) {
      console.log("🎉 Chat finished, showing pending proposal");
      // Add a small delay to ensure the message is rendered first
      setTimeout(() => {
        setTaskProposal(pendingProposal);
        setPendingProposal(null);
      }, 100);
    }
  }, [chatLoading, pendingProposal]);

  // Fallback: Parse AI response for task details when tool isn't called
  useEffect(() => {
    if (!chatLoading && messages.length > 0) {
      const lastMessage = messages[messages.length - 1];

      // Only check assistant messages
      if (lastMessage.role !== "assistant") return;

      const content = lastMessage.content;

      // Check if AI mentions task proposal without calling tool
      if (
        content.toLowerCase().includes("task proposal") ||
        content.toLowerCase().includes("i've prepared a task")
      ) {
        console.log(
          "🔍 Detected task proposal in text, attempting to parse..."
        );

        // Try to extract task details from the text
        const titleMatch = content.match(/(?:task title|title):\s*([^\n]+)/i);
        const descMatch = content.match(/(?:description):\s*([^\n]+)/i);
        const categoryMatch = content.match(/(?:category):\s*([^\n]+)/i);
        const typeMatch = content.match(/(?:task type|type):\s*([^\n]+)/i);

        if (titleMatch && categoryMatch && typeMatch) {
          console.log("✅ Successfully parsed task details from text");

          // Helper function to clean markdown formatting
          const cleanMarkdown = (text: string) => {
            return text
              .replace(/\*\*/g, "") // Remove bold **
              .replace(/\*/g, "") // Remove italic *
              .replace(/`/g, "") // Remove code backticks
              .replace(/#{1,6}\s/g, "") // Remove headers
              .trim();
          };

          const parsedProposal: TaskProposalData = {
            title: cleanMarkdown(titleMatch[1]),
            description: descMatch ? cleanMarkdown(descMatch[1]) : undefined,
            category: cleanMarkdown(categoryMatch[1]),
            taskType: cleanMarkdown(typeMatch[1]),
            status: "Pending",
          };

          console.log("📝 Parsed proposal:", parsedProposal);
          setTaskProposal(parsedProposal);
        } else {
          console.log("❌ Could not parse all required task details from text");
        }
      }
    }
  }, [chatLoading, messages]);

  // Compute usage directly from messages for free users (no reset period)
  const userMessagesCount = hasActiveSubscription
    ? 0
    : messages.filter((m) => m.role === "user").length;

  const isLimitExceeded =
    !hasActiveSubscription && userMessagesCount >= FREE_USER_MESSAGE_LIMIT;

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
    if (inputRef.current && !chatLoading) {
      inputRef.current.focus();
    }
  }, [chatLoading]);

  // Scroll to bottom when the component mounts or messages change.
  // This ensures that we scroll down when the user sends a message.
  useEffect(() => {
    scrollToBottom(true);
  }, [messages.length, scrollToBottom]);

  // Scroll to bottom after an AI response is fully streamed.
  // This is triggered when `isLoading` becomes false.
  useEffect(() => {
    if (!chatLoading) {
      // A brief delay to ensure the new message has been rendered.
      const timer = setTimeout(() => scrollToBottom(true), 100);
      return () => clearTimeout(timer);
    }
  }, [chatLoading, scrollToBottom]);

  const handleFormSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isLimitExceeded || !input.trim() || chatLoading) return;

    // Clear any existing task proposal when user sends a new message
    setTaskProposal(null);
    setPendingProposal(null);

    // Immediately scroll to bottom when sending a message
    setTimeout(() => scrollToBottom(true), 0);

    handleSubmit(e);
  };

  const handleTaskProposalConfirm = async () => {
    if (!taskProposal) return;

    setIsCreatingTask(true);

    try {
      // Clear the proposal card first
      setTaskProposal(null);

      // Send a visible user message confirming task creation
      const confirmMessage = "Yes, please create this task.";
      await append({
        role: "user",
        content: confirmMessage,
      });
    } catch (error) {
      console.error("Error creating task:", error);
    } finally {
      setIsCreatingTask(false);
    }
  };

  const handleTaskProposalCancel = () => {
    // Clear the proposal card first
    setTaskProposal(null);

    // Send a visible user message canceling task creation
    const cancelMessage = "No, I don't want to create this task right now.";
    append({
      role: "user",
      content: cancelMessage,
    });
  };

  // Parse messages for task proposals
  useEffect(() => {
    if (messages.length === 0) return;

    const lastMessage = messages[messages.length - 1];
    if (lastMessage.role === "assistant") {
      try {
        // Check if the message contains task proposal JSON
        const taskProposalMatch = lastMessage.content.match(
          /\{[\s\S]*?"type":\s*"task_proposal"[\s\S]*?\}/
        );
        if (taskProposalMatch) {
          const proposalData = JSON.parse(taskProposalMatch[0]);
          if (proposalData.taskProposal) {
            setTaskProposal(proposalData.taskProposal);
          }
        }
      } catch (e) {
        // Not a JSON message, ignore
      }
    }
  }, [messages]);

  const hasMessages = messages.length > 0;
  const showWelcome = !hasMessages;

  // Show loading state while session is being fetched
  if (isLoading) {
    return (
      <div className="flex flex-col h-[calc(100vh-5rem)] w-full mt-4 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
        <p className="mt-2 text-muted-foreground">Loading chat...</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-[calc(100vh-6rem)] w-full">
      {/* Message Limit Indicator for free users */}
      {!hasActiveSubscription && (
        <MessageLimitIndicator
          currentMessages={userMessagesCount}
          maxMessages={FREE_USER_MESSAGE_LIMIT}
          isLimitExceeded={isLimitExceeded}
          onUpgradeClick={() => setIsUpgradePopupOpen(true)}
        />
      )}

      {/* Error Alert - Fixed height */}
      {error && (
        <Alert variant="destructive" className="mb-4 shrink-0">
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
                scrollbarColor: "var(--muted-foreground) transparent",
              }}
            >
              {showWelcome && (
                <WelcomeMessage userName={session?.user?.firstName} />
              )}

              {messages.map((message, index) => {
                // Do not render the last assistant message while it's being generated.
                // The `TypingIndicator` will be displayed below instead.
                if (
                  chatLoading &&
                  message.role === "assistant" &&
                  index === messages.length - 1
                ) {
                  return null;
                }

                return (
                  <motion.div
                    key={message.id || `msg-${index}`}
                    initial={{ opacity: 0, y: 20, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{
                      duration: 0.3,
                      ease: "easeOut",
                      delay: index === messages.length - 1 ? 0 : 0,
                    }}
                    className={`flex items-start gap-3 ${
                      message.role === "user" ? "flex-row-reverse" : ""
                    }`}
                  >
                    <div
                      className={`shrink-0 w-8 h-8 rounded-full ${
                        message.role === "user"
                          ? "bg-muted flex items-center justify-center"
                          : "overflow-hidden"
                      }`}
                    >
                      {message.role === "user" ? (
                        <User className="w-4 h-4" />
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
                      className={`group max-w-[85%] md:max-w-[70%] min-w-0 ${
                        message.role === "user" ? "text-right" : ""
                      }`}
                    >
                      <div
                        className={`rounded-2xl px-4 py-3 break-words overflow-wrap-anywhere ${
                          message.role === "user"
                            ? "bg-primary text-primary-foreground rounded-br-sm"
                            : "bg-muted text-foreground rounded-bl-sm border border-border"
                        }`}
                      >
                        <div className="text-sm leading-relaxed min-w-0 max-w-full overflow-hidden">
                          <Markdown>{message.content}</Markdown>
                        </div>
                      </div>

                      <div
                        className={`text-xs text-muted-foreground mt-1 px-1 ${
                          message.role === "user" ? "text-right" : "text-left"
                        }`}
                      >
                        {(message as any).createdAt
                          ? format(
                              new Date((message as any).createdAt),
                              "HH:mm"
                            )
                          : format(new Date(), "HH:mm")}
                      </div>
                    </div>
                  </motion.div>
                );
              })}

              {/* Task Proposal Card */}
              <AnimatePresence mode="wait">
                {taskProposal && (
                  <motion.div
                    key="task-proposal"
                    initial={{ opacity: 0, y: 30, scale: 0.9 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -20, scale: 0.95 }}
                    transition={{
                      duration: 0.4,
                      ease: [0.4, 0, 0.2, 1],
                    }}
                    className="flex items-start gap-3"
                  >
                    <motion.div
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ delay: 0.1, duration: 0.3 }}
                      className="shrink-0 w-8 h-8 rounded-full overflow-hidden"
                    >
                      <Image
                        src="/Ollie-logo1.png"
                        alt="Ollie"
                        width={32}
                        height={32}
                        className="w-full h-full object-cover"
                      />
                    </motion.div>
                    <motion.div
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.2, duration: 0.3 }}
                      className="flex-1"
                    >
                      <TaskProposalCard
                        task={taskProposal}
                        onConfirm={handleTaskProposalConfirm}
                        onCancel={handleTaskProposalCancel}
                        isLoading={isCreatingTask}
                      />
                    </motion.div>
                  </motion.div>
                )}
              </AnimatePresence>

              <AnimatePresence>
                {chatLoading && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.2 }}
                  >
                    <TypingIndicator />
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Invisible element to anchor automatic scrolling */}
              <div ref={messagesEndRef} />
            </div>
          </ScrollArea>
        </Card>
      </div>

      {/* Input Area - Fixed height at bottom */}
      <div className="shrink-0 h-auto">
        <Card className="border border-border bg-card shadow-sm">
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
                  disabled={chatLoading || isLimitExceeded}
                  className="pr-12 py-3 text-sm resize-none"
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
                disabled={chatLoading || !input.trim() || isLimitExceeded}
                className="shrink-0 h-10 w-10 rounded-full bg-primary hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200"
              >
                {chatLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </Button>
            </form>

            <div className="flex items-center justify-between mt-2 text-xs text-muted-foreground">
              <span>Press Enter to send • Shift+Enter for new line</span>
            </div>
          </div>
        </Card>
      </div>

      {/* Upgrade Popup */}
      <UpgradePopup
        isOpen={isUpgradePopupOpen}
        onClose={() => setIsUpgradePopupOpen(false)}
      />
    </div>
  );
}
