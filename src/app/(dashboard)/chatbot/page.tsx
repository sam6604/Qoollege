import { fetchWithAuth } from "@/lib/api";

import { auth } from "@/auth";
import ChatInterface from "./chat-interface";
import { redirect } from "next/navigation";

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
  const session = await auth();
  if (!session) {
    redirect("/sign-in");
  }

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

    // sort the below by timestamp
    initialMessages = data.data.map((item) => ({
      id: item.id,
      content: item.content,
      sender: item.sender === "user" ? "user" : "bot",
      timestamp: new Date(item.created_at),
    }));

    initialMessages.sort(
      (a, b) => a.timestamp.getTime() - b.timestamp.getTime()
    );
  }

  // try {

  // } catch (error) {
  //   console.error("Error fetching initial messages:", error);
  //   return (
  //     <>Something went wrong. Please try again later or contact support.</>
  //   );
  // }

  return <ChatInterface session={session} initialMessages={initialMessages} />;
}
