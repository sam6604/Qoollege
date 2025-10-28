"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import { useChat } from "@ai-sdk/react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { InitialChatMessage } from "./page";
import Image from "next/image";
import { UpgradePopup } from "@/components/ui/upgrade-popup";
import { authClient } from "@/lib/auth-client";
import {
  TaskProposalCard,
  type TaskProposalData,
} from "@/components/chat/task-proposal-card";
import { motion, AnimatePresence } from "framer-motion";
import { WelcomeMessage } from "@/components/chat/welcome-message";
import { TypingIndicator } from "@/components/chat/typing-indicator";
import { MessageLimitIndicator } from "@/components/chat/message-limit-indicator";
import { MessageBubble } from "@/components/chat/message-bubble";
import { ChatInput } from "@/components/chat/chat-input";

interface ChatUiProps {
  initialMessages: InitialChatMessage[];
  userId: string;
}

// Message limit for free users
const FREE_USER_MESSAGE_LIMIT = 10;

export default function ChatUi({ initialMessages, userId }: ChatUiProps) {
  const [session, setSession] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);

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

  const hasActiveSubscription =
    session?.user?.stripeSubscriptionStatus === "active";

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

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
    onFinish: () => {},
    onError: (err) => {
      console.error("Chat API error:", err);
    },
    onToolCall: ({ toolCall }) => {
      if (toolCall.toolName === "proposeTask") {
        if (toolCall.args) {
          const args = toolCall.args as any;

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

          setPendingProposal(proposal);
        }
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
  const [proposalFromTool, setProposalFromTool] = useState<boolean>(false);
  const [taskProposalDismissed, setTaskProposalDismissed] =
    useState<boolean>(false);

  // Handle pending proposal display after chat response is complete
  useEffect(() => {
    if (!chatLoading && pendingProposal) {
      // Use requestAnimationFrame for better timing than arbitrary timeout
      const frameId = requestAnimationFrame(() => {
        setTaskProposal(pendingProposal);
        setPendingProposal(null);
        setProposalFromTool(true);
      });

      return () => cancelAnimationFrame(frameId);
    }
  }, [chatLoading, pendingProposal]);

  // Fallback: Parse text-based proposals only if tool call didn't work
  useEffect(() => {
    // Skip if we already got a proposal from tool call, have any proposal showing, or user dismissed it
    if (
      proposalFromTool ||
      taskProposal ||
      pendingProposal ||
      taskProposalDismissed
    )
      return;

    if (!chatLoading && messages.length > 0) {
      const lastMessage = messages[messages.length - 1];

      if (lastMessage.role !== "assistant") return;

      const content = lastMessage.content;

      // Only attempt text parsing if no tool-based proposal exists
      if (
        content.toLowerCase().includes("task proposal") ||
        content.toLowerCase().includes("i've prepared a task")
      ) {
        console.log("Text parsing triggered for:", content);
        const titleMatch = content.match(/(?:task title|title):\s*([^\n]+)/i);
        const descMatch = content.match(/(?:description):\s*([^\n]+)/i);
        const categoryMatch = content.match(/(?:category):\s*([^\n]+)/i);
        const typeMatch = content.match(/(?:task type|type):\s*([^\n]+)/i);

        if (titleMatch && categoryMatch && typeMatch) {
          const cleanMarkdown = (text: string) => {
            return text
              .replace(/\*\*/g, "")
              .replace(/\*/g, "")
              .replace(/#{1,6}\s/g, "")
              .trim();
          };

          const parsedProposal: TaskProposalData = {
            title: cleanMarkdown(titleMatch[1]),
            description: descMatch ? cleanMarkdown(descMatch[1]) : undefined,
            category: cleanMarkdown(categoryMatch[1]),
            taskType: cleanMarkdown(typeMatch[1]),
            status: "Pending",
          };

          console.log("Setting parsed proposal:", parsedProposal);
          setTaskProposal(parsedProposal);
          setProposalFromTool(false);
        }
      }
    }
  }, [
    chatLoading,
    messages,
    pendingProposal,
    taskProposal,
    proposalFromTool,
    taskProposalDismissed,
  ]);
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

  // Auto-scroll to bottom with proper cleanup
  useEffect(() => {
    const timers: NodeJS.Timeout[] = [];

    // Stagger scroll attempts for better reliability
    timers.push(setTimeout(() => scrollToBottom(), 50));
    timers.push(setTimeout(() => scrollToBottom(), 200));
    timers.push(setTimeout(() => scrollToBottom(), 500));

    return () => {
      timers.forEach(clearTimeout);
    };
  }, [messages, scrollToBottom]);

  useEffect(() => {
    if (inputRef.current && !chatLoading) {
      inputRef.current.focus();
    }
  }, [chatLoading]);

  useEffect(() => {
    scrollToBottom(true);
  }, [messages.length, scrollToBottom]);

  useEffect(() => {
    if (!chatLoading) {
      const timer = setTimeout(() => scrollToBottom(true), 100);
      return () => clearTimeout(timer);
    }
  }, [chatLoading, scrollToBottom]);

  const handleFormSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isLimitExceeded || !input.trim() || chatLoading) return;

    // Clear any existing proposals and reset all tracking states
    setTaskProposal(null);
    setPendingProposal(null);
    setProposalFromTool(false);
    setTaskProposalDismissed(false); // Reset for new conversations
    setTimeout(() => scrollToBottom(true), 0);

    handleSubmit(e);
  };

  const handleTaskProposalConfirm = async () => {
    if (!taskProposal) return;

    console.log("Confirming task proposal - clearing states");
    setIsCreatingTask(true);

    try {
      // Clear the card immediately and prevent it from reappearing
      setTaskProposal(null);
      setPendingProposal(null);
      setProposalFromTool(false);
      setTaskProposalDismissed(true); // Mark as dismissed to prevent recreation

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
    console.log("Canceling task proposal - clearing states");
    // Clear the card immediately and prevent it from reappearing
    setTaskProposal(null);
    setPendingProposal(null);
    setProposalFromTool(false);
    setTaskProposalDismissed(true); // Mark as dismissed to prevent recreation

    const cancelMessage = "No, I don't want to create this task right now.";
    append({
      role: "user",
      content: cancelMessage,
    });
  };

  const hasMessages = messages.length > 0;
  const showWelcome = !hasMessages;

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
      {!hasActiveSubscription && (
        <MessageLimitIndicator
          currentMessages={userMessagesCount}
          maxMessages={FREE_USER_MESSAGE_LIMIT}
          isLimitExceeded={isLimitExceeded}
          onUpgradeClick={() => setIsUpgradePopupOpen(true)}
        />
      )}

      {error && (
        <Alert variant="destructive" className="mb-4 shrink-0">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Connection Error</AlertTitle>
          <AlertDescription>
            {error.message || "Something went wrong. Please try again."}
          </AlertDescription>
        </Alert>
      )}

      <div className="flex-1 min-h-0 mb-4">
        <Card className="h-full border-0 shadow-none">
          <ScrollArea className="h-full" type="always">
            <div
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
                // Skip rendering the last assistant message if chat is loading
                if (
                  chatLoading &&
                  message.role === "assistant" &&
                  index === messages.length - 1
                ) {
                  return null;
                }

                return (
                  <MessageBubble
                    key={message.id || `msg-${index}`}
                    message={{
                      ...message,
                      createdAt:
                        message.createdAt instanceof Date
                          ? message.createdAt.toISOString()
                          : message.createdAt,
                    }}
                    index={index}
                    chatLoading={false}
                  />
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

              <div ref={messagesEndRef} />
            </div>
          </ScrollArea>
        </Card>
      </div>

      <ChatInput
        ref={inputRef}
        input={input}
        onInputChange={handleInputChange}
        onSubmit={handleFormSubmit}
        chatLoading={chatLoading}
        isLimitExceeded={isLimitExceeded}
      />

      <UpgradePopup
        isOpen={isUpgradePopupOpen}
        onClose={() => setIsUpgradePopupOpen(false)}
      />
    </div>
  );
}
