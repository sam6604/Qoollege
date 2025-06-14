import { auth } from "@/auth";
import ChatUi from "./chat-ui";
import { redirect } from "next/navigation";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { AlertCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { fetchWithAuth } from "@/lib/api"; // Assuming this is your authenticated fetch
import { tryCatch } from "@/lib/try-catch"; // Using your tryCatch utility
import type { CoreMessage } from "ai";

// Define the API response interface for initial messages
interface ChatMessagesApiResponse {
  data: {
    content: string;
    sender: string; // "user" or "bot"
    id: string;
    created_at: string;
    user_id: string;
  }[];
  count: number;
}

// Transformed message structure for initialMessages prop of useChat
export interface InitialChatMessage {
  id: string;
  content: string;
  role: "user" | "assistant";
  createdAt: Date;
}

export default async function ChatContainerPage() {
  const session = await auth();
  if (!session?.user) {
    redirect("/sign-in");
  }

  let initialMessages: InitialChatMessage[] = [];
  let errorMessage: string | null = null;

  if (!session.backendToken) {
    errorMessage = "Your session is invalid or expired. Please sign in again.";
  } else {
    const { data: response, error: fetchError } = await tryCatch(
      fetchWithAuth(
        `${process.env.NEXT_PUBLIC_API_URL}/api/v1/ChatMessages/?skip=0&limit=100`,
        { method: "GET" },
        session.backendToken
      )
    );

    if (fetchError) {
      console.error("Error fetching initial messages:", fetchError);
      if (
        fetchError.message?.includes("fetch failed") ||
        fetchError instanceof TypeError
      ) {
        errorMessage =
          "Unable to connect to our chat service. Please check your internet connection and try again.";
      } else {
        errorMessage =
          "Something went wrong loading your chat history. You can still start a new conversation.";
      }
    } else if (response) {
      if (response.ok) {
        const { data: apiData, error: jsonError } =
          await tryCatch<ChatMessagesApiResponse>(response.json());
        if (jsonError || !apiData) {
          errorMessage =
            "Failed to parse chat history. You can still start a new conversation.";
        } else {
          initialMessages = apiData.data
            .map((item) => ({
              id: item.id,
              content: item.content,
              role:
                item.sender === "user"
                  ? ("user" as const)
                  : ("assistant" as const),
              createdAt: new Date(item.created_at),
            }))
            .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
        }
      } else {
        switch (response.status) {
          case 401:
            errorMessage = "Your session has expired. Please sign in again.";
            break;
          case 403:
            errorMessage = "You don't have permission to access chat history.";
            break;
          case 404:
            errorMessage = "Chat history not found. Start a new conversation!";
            break;
          case 429:
            errorMessage =
              "Too many requests. Please wait a moment before trying again.";
            break;
          case 500:
            errorMessage =
              "Our server encountered an error while loading your chat history.";
            break;
          case 502:
          case 503:
          case 504:
            errorMessage =
              "Our chat service is temporarily unavailable. Please try again in a few minutes.";
            break;
          default:
            errorMessage = `Unable to load chat history (status: ${response.status}). You can still start a new conversation.`;
        }
      }
    }
  }

  if (errorMessage) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-4">
        <Alert variant="destructive" className="mb-4 mt-6 max-w-lg w-full">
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
              <Link href="/chatbot">
                <RefreshCw className="h-3 w-3 mr-1" />
                Try Again
              </Link>
            </Button>
          </AlertDescription>
        </Alert>
        {/* Still show the chat interface with empty messages if history fails */}
        <div className="w-full max-w-3xl flex-grow">
          <ChatUi
            session={session}
            initialMessages={[]}
            userId={session.user.id || ""}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-full">
      <ChatUi
        session={session}
        initialMessages={initialMessages}
        userId={session.user.id || ""}
      />
    </div>
  );
}
