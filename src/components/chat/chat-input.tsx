import { forwardRef } from "react";
import { Send, Loader2 } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

interface ChatInputProps {
  input: string;
  onInputChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
  chatLoading: boolean;
  isLimitExceeded: boolean;
  disabled?: boolean;
}

export const ChatInput = forwardRef<HTMLTextAreaElement, ChatInputProps>(
  (
    { input, onInputChange, onSubmit, chatLoading, isLimitExceeded, disabled },
    ref
  ) => {
    return (
      <div className="shrink-0 h-auto">
        <Card className="border border-border bg-card shadow-sm">
          <div className="p-4">
            <form onSubmit={onSubmit} className="flex items-end gap-3">
              <div className="flex-1 relative">
                <Textarea
                  ref={ref}
                  placeholder={
                    isLimitExceeded
                      ? "Message limit reached. Upgrade to continue chatting..."
                      : "Ask me about universities, programs, or get personalized recommendations..."
                  }
                  value={input}
                  onChange={onInputChange}
                  disabled={chatLoading || isLimitExceeded || disabled}
                  className="pr-12 py-3 text-sm resize-none min-h-[2.5rem] max-h-32 overflow-y-auto"
                  maxLength={1000}
                  style={{
                    height: "auto",
                    minHeight: "2.5rem",
                  }}
                  onInput={(e) => {
                    const target = e.target as HTMLTextAreaElement;
                    target.style.height = "auto";
                    target.style.height =
                      Math.min(target.scrollHeight, 128) + "px";
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      const form = e.currentTarget.closest("form");
                      if (form) {
                        const submitEvent = new Event("submit", {
                          bubbles: true,
                          cancelable: true,
                        });
                        form.dispatchEvent(submitEvent);
                      }
                    }
                  }}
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
                disabled={
                  chatLoading || !input.trim() || isLimitExceeded || disabled
                }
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
    );
  }
);

ChatInput.displayName = "ChatInput";
