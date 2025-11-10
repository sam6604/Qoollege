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
import { MessageBubble } from "@/components/chat/message-bubble";
import { ChatInput } from "@/components/chat/chat-input";
import { TypingIndicator } from "@/components/chat/typing-indicator";
import { WelcomeMessage } from "@/components/chat/welcome-message";
import { MessageLimitIndicator } from "@/components/chat/message-limit-indicator";

interface ChatUiProps {
  initialMessages: InitialChatMessage[];
  userId: string;
}
interface TaskProposalArgs {
  title: string;
  description?: string;
  taskTypeName: string;
  categoryName: string;
  taskTypeId: string;
  universityName?: string;
  universityId?: string;
  dueDate?: string;
}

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
        setTaskError(null); // Clear any previous errors

        if (toolCall.args) {
          const args = toolCall.args as TaskProposalArgs;

          const proposal: TaskProposalData & { _metadata?: any } = {
            title: args.title,
            description: args.description,
            taskType: args.taskTypeName,
            category: args.categoryName,
            universityName: args.universityName,
            dueDate: args.dueDate,
            status: "Pending",
            _metadata: {
              taskTypeId: args.taskTypeId,
              universityId: args.universityId,
              dueDate: args.dueDate,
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
  const [taskError, setTaskError] = useState<string | null>(null);

  useEffect(() => {
    if (!chatLoading && pendingProposal) {
      setTimeout(() => {
        setTaskProposal(pendingProposal);
        setPendingProposal(null);
      }, 100);
    }
  }, [chatLoading, pendingProposal]);

  useEffect(() => {
    if (!chatLoading && messages.length > 0) {
      const lastMessage = messages[messages.length - 1];

      if (lastMessage.role !== "assistant") return;

      const content = lastMessage.content;

      if (
        content.toLowerCase().includes("task proposal") ||
        content.toLowerCase().includes("i've prepared a task")
      ) {
        const titleMatch = content.match(/(?:task title|title):\s*([^\n]+)/i);
        const descMatch = content.match(/(?:description):\s*([^\n]+)/i);
        const categoryMatch = content.match(/(?:category):\s*([^\n]+)/i);
        const typeMatch = content.match(/(?:task type|type):\s*([^\n]+)/i);

        if (titleMatch && categoryMatch && typeMatch) {
          const cleanMarkdown = (text: string) => {
            return text
              .replace(/\*\*/g, "")
              .replace(/\*/g, "")
              .replace(/`/g, "")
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

          setTaskProposal(parsedProposal);
        }
      }
    }
  }, [chatLoading, messages]);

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

  useEffect(() => {
    scrollToBottom(true);
  }, [messages.length, scrollToBottom]);

  useEffect(() => {
    if (!chatLoading) {
      const timer = setTimeout(() => scrollToBottom(true), 100);
      return () => clearTimeout(timer);
    }
  }, [chatLoading, scrollToBottom]);

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isLimitExceeded || !input.trim() || chatLoading) return;

    setTaskProposal(null);
    setPendingProposal(null);
    setTaskError(null); // Clear any previous errors
    setTimeout(() => scrollToBottom(true), 0);

    try {
      handleSubmit(e);
    } catch (error) {
      console.error("Error submitting message:", error);
      const errorMessage =
        error instanceof Error
          ? error.message
          : "Failed to send message. Please try again.";
      setTaskError(errorMessage);
    }
  };

  const handleTaskProposalConfirm = async () => {
    if (!taskProposal) return;

    setIsCreatingTask(true);
    setTaskError(null); // Clear any previous errors

    try {
      setTaskProposal(null);

      const confirmMessage = "Yes, please create this task.";
      await append({
        role: "user",
        content: confirmMessage,
      });
    } catch (error) {
      console.error("Error creating task:", error);
      const errorMessage =
        error instanceof Error
          ? error.message
          : "Failed to create task. Please try again.";
      setTaskError(errorMessage);
    } finally {
      setIsCreatingTask(false);
    }
  };

  const handleTaskProposalCancel = () => {
    setTaskProposal(null);
    setTaskError(null); // Clear any errors when canceling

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

              <AnimatePresence mode="wait">
                {taskError && (
                  <motion.div
                    key="task-error"
                    initial={{ opacity: 0, y: 20, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -10, scale: 0.95 }}
                    transition={{
                      duration: 0.3,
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
                      <div className="bg-red-50 border border-red-200 rounded-lg p-4 max-w-md">
                        <div className="flex items-center gap-2 mb-2">
                          <AlertCircle className="w-5 h-5 text-red-600" />
                          <span className="text-red-800 font-medium text-sm">
                            Task Creation Failed
                          </span>
                        </div>
                        <p className="text-red-700 text-sm mb-3">{taskError}</p>
                        <button
                          onClick={() => setTaskError(null)}
                          className="text-red-600 hover:text-red-800 text-sm font-medium transition-colors"
                        >
                          Dismiss
                        </button>
                      </div>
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
