import { format } from "date-fns";
import { User } from "lucide-react";
import Image from "next/image";
import { motion } from "framer-motion";
import { Markdown } from "@/components/chat/markdown";

interface MessageBubbleProps {
  message: {
    id?: string;
    role: "user" | "assistant" | "system" | "data";
    content: string;
    createdAt?: string;
  };
  index: number;
  chatLoading: boolean;
}

export const MessageBubble = ({
  message,
  index,
  chatLoading,
}: MessageBubbleProps) => {
  // Don't render the last assistant message if chat is loading
  if (chatLoading) {
    return null;
  }

  // Only render user and assistant messages
  if (message.role !== "user" && message.role !== "assistant") {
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
        delay: 0,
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
          {message.createdAt
            ? format(new Date(message.createdAt), "HH:mm")
            : format(new Date(), "HH:mm")}
        </div>
      </div>
    </motion.div>
  );
};
