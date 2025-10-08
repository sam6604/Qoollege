import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { AlertCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { tryCatch } from "@/lib/try-catch";
import { auth } from "@/lib/auth";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import ChatUi from "./chat-ui";

// Transformed message structure for initialMessages prop of useChat
export interface InitialChatMessage {
  id: string;
  content: string;
  role: "user" | "assistant";
  createdAt: Date;
}

export default async function ChatContainerPage() {
  const headersList = await headers();

  // Get session using Better Auth
  const session = await auth.api.getSession({
    headers: headersList,
  });

  if (!session?.user) {
    redirect("/sign-in");
  }

  let initialMessages: InitialChatMessage[] = [];
  let errorMessage: string | null = null;

  // Fetch chat messages directly from database using Drizzle
  const { data: messages, error: fetchError } = await tryCatch(
    db
      .select()
      .from(schema.chatMessage)
      .where(eq(schema.chatMessage.userId, session.user.id))
      .orderBy(desc(schema.chatMessage.createdAt))
      .limit(100)
  );

  if (fetchError) {
    console.error("Error fetching initial messages:", fetchError);
    errorMessage =
      "Something went wrong loading your chat history. You can still start a new conversation.";
  } else if (messages) {
    // Transform messages to the format expected by useChat
    initialMessages = messages
      .map((message) => ({
        id: message.id,
        content: message.content,
        role:
          message.sender === "user"
            ? ("user" as const)
            : ("assistant" as const),
        createdAt: new Date(message.createdAt),
      }))
      .reverse(); // Reverse to show oldest first (chronological order)
  }

  if (errorMessage) {
    return (
      <div className="flex flex-col h-full w-full">
        <Alert variant="destructive" className="mb-4">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Error Loading Chat History</AlertTitle>
          <AlertDescription className="flex flex-col sm:flex-row items-center justify-between">
            <span>{errorMessage}</span>
            <Button
              variant="outline"
              size="sm"
              asChild
              className="ml-0 sm:ml-4 mt-2 sm:mt-0"
            >
              <Link href="/ollie">
                <RefreshCw className="h-3 w-3 mr-1" />
                Try Again
              </Link>
            </Button>
          </AlertDescription>
        </Alert>
        {/* Still show the chat interface with empty messages if history fails */}
        <div className="w-full grow">
          <ChatUi initialMessages={[]} userId={session.user.id} />
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-full flex flex-col">
      <ChatUi initialMessages={initialMessages} userId={session.user.id} />
    </div>
  );
}
