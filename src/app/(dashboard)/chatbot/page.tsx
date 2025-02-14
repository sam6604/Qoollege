"use client";

import { useState, useRef, useEffect } from "react";
import { format } from "date-fns";
import { MoreVertical, Paperclip, Send, Check } from 'lucide-react';
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface Message {
  id: string;
  content: string;
  sender: "bot" | "user";
  timestamp: Date;
  seen?: boolean;
}

export default function ChatInterface() {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "1",
      content: "onec pellentesque eros a turpis porta faucibus. Nulla facilisi. In dapibus convallis est, nec sagittis purus viverra feugiat. Donec nec sapien a lectus scelerisque tristique.",
      sender: "bot",
      timestamp: new Date(),
      seen: true,
    },
    {
      id: "2",
      content: "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Duis urna justo, bibendum et suscipit ac, viverra eu nulla. Duis sit amet justo elit. Aliquam erat volutpat.",
      sender: "user",
      timestamp: new Date(),
      seen: true,
    },
    {
      id: "3",
      content: "onec pellentesque eros a turpis porta faucibus. Nulla facilisi. In dapibus convallis est, nec sagittis purus viverra feugiat. Donec nec sapien a lectus scelerisque tristique.",
      sender: "bot",
      timestamp: new Date(),
      seen: true,
    },
  ]);

  const [newMessage, setNewMessage] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSend = () => {
    if (!newMessage.trim()) return;

    const message: Message = {
      id: Date.now().toString(),
      content: newMessage,
      sender: "user",
      timestamp: new Date(),
      seen: false,
    };

    setMessages([...messages, message]);
    setNewMessage("");

    // Simulate bot response
    setTimeout(() => {
      const botResponse: Message = {
        id: (Date.now() + 1).toString(),
        content: "This is a bot response.",
        sender: "bot",
        timestamp: new Date(),
        seen: false,
      };
      setMessages(prev => [...prev, botResponse]);
    }, 1000);
  };

  return (
    <div className="flex flex-col h-[calc(100vh-5rem)] rounded-lg border bg-white">
      {/* Fixed Header */}
      <div className="flex items-center justify-between border-b px-6 py-4">
        <h2 className="text-lg font-medium">Chat Bot</h2>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon">
              <MoreVertical className="h-5 w-5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem>Clear Chat</DropdownMenuItem>
            <DropdownMenuItem>Settings</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Scrollable Messages Container */}
      <div className="flex-1 overflow-y-auto px-6 py-4" style={{ scrollbarWidth: 'thin' }}>
        <div className="space-y-6">
          {messages.map((message) => (
            <div key={message.id} className="flex flex-col">
              <div className={`flex items-center gap-2 mb-1 ${
                message.sender === "user" ? "justify-end" : "justify-start"
              }`}>
                <span className="text-sm text-[#71717A]">
                  {message.sender === "bot" ? "Bot" : "Me"}
                </span>
                <span className="text-sm text-[#71717A]">
                  {format(message.timestamp, "HH:mm")}
                </span>
              </div>
              <div className={`flex ${
                message.sender === "user" ? "justify-end" : "justify-start"
              }`}>
                <div className={`rounded-2xl px-4 py-3 max-w-[85%] ${
                  message.sender === "user"
                    ? "bg-primary text-primary-foreground"
                    : "bg-[#F4F4F5]"
                }`}>
                  <p className="text-sm">{message.content}</p>
                </div>
              </div>
              {message.seen && message.sender === "user" && (
                <div className="flex justify-end mt-1">
                  <span className="flex items-center gap-1 text-xs text-[#71717A]">
                    <Check className="h-3 w-3" /> Seen at {format(message.timestamp, "HH:mm")}
                  </span>
                </div>
              )}
            </div>
          ))}
          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Fixed Input Area */}
      <div className="border-t bg-white px-6 py-4">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" className="shrink-0">
            <Paperclip className="h-5 w-5" />
          </Button>
          <Input
            placeholder="Type Here"
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            onKeyPress={(e) => {
              if (e.key === "Enter") {
                handleSend();
              }
            }}
            className="flex-1"
          />
          <Button
            onClick={handleSend}
            size="icon"
            className="shrink-0 bg-primary text-primary-foreground"
          >
            <Send className="h-5 w-5" />
          </Button>
        </div>
      </div>
    </div>
  );
}

