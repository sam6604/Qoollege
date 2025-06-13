import { fetchWithAuth } from "@/lib/api";
import { auth } from "@/auth";
import ChatInterface from "./chat-interface";
import { redirect } from "next/navigation";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from "@/components/ui/button";
import Link from "next/link";

// Define the message interface that will be shared between server and client
export interface Message {
  id: string;
  content: string;
  sender: "bot" | "user";
  timestamp: Date;
  isStreaming?: boolean;
  newContentStartIndex?: number;
}

// Define the API response interface based on the provided example
interface ChatMessagesResponse {
  data: {
    content: string;
    sender: string;
    id: string;
    created_at: string;
    user_id: string;
  }[];
  count: number;
}

export default async function ChatContainer() {
  // Fetch initial messages from the server
  let initialMessages: Message[] = [];
  let errorMessage: string | null = null;
  
  const session = await auth();
  if (!session) {
    redirect("/sign-in");
  }

  try {
    if (!session.backendToken) {
      errorMessage = "Your session is invalid or expired. Please sign in again.";
    } else {
      const response = await fetchWithAuth(
        `${process.env.NEXT_PUBLIC_API_URL}/api/v1/ChatMessages/?skip=0&limit=100`,
        {
          method: "GET",
        },
        session.backendToken
      );

      if (response.ok) {
        const data: ChatMessagesResponse = await response.json();

        // Transform the API response to match our Message interface
        initialMessages = data.data.map((item) => ({
          id: item.id,
          content: item.content,
          sender: item.sender === "user" ? "user" : "bot",
          timestamp: new Date(item.created_at),
        }));

        initialMessages.sort(
          (a, b) => a.timestamp.getTime() - b.timestamp.getTime()
        );
      } else {
        // Handle specific status codes with user-friendly messages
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
            errorMessage = "Too many requests. Please wait a moment before trying again.";
            break;
          case 500:
            errorMessage = "Our server encountered an error while loading your chat history.";
            break;
          case 502:
          case 503:
          case 504:
            errorMessage = "Our chat service is temporarily unavailable. Please try again in a few minutes.";
            break;
          default:
            errorMessage = "Unable to load chat history. You can still start a new conversation.";
        }
      }
    }
  } catch (error: any) {
    console.error("Error fetching initial messages:", error);
    
    // Handle specific "fetch failed" error
    if (error && error.message && error.message.includes("fetch failed")) {
      errorMessage = "Unable to connect to our chat service. Please check your internet connection and try again.";
    }
    // Handle other network/TypeError errors
    else if (error instanceof TypeError) {
      errorMessage = "Network connection problem. Please check your internet connection and try again.";
    }
    // Handle any other errors
    else {
      errorMessage = "Something went wrong loading your chat history. You can still start a new conversation.";
    }
  }

  // If there's an error, show error message but still allow chat usage
  if (errorMessage) {
    return (
      <>
        <Alert variant="destructive" className="mb-4 mt-6">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Error Loading Chat History</AlertTitle>
          <AlertDescription className="flex items-center justify-between">
            <span>{errorMessage}</span>
            <Button variant="outline" size="sm" asChild className="ml-4">
              <Link href="/chatbot">
                <RefreshCw className="h-3 w-3 mr-1" />
                Try Again
              </Link>
            </Button>
          </AlertDescription>
        </Alert>
        
        {/* Still show the chat interface with empty messages */}
        <ChatInterface session={session} initialMessages={[]} />
      </>
    );
  }

  return <ChatInterface session={session} initialMessages={initialMessages} />;
}