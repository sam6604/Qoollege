import { customSessionClient, adminClient } from "better-auth/client/plugins";
import type { auth } from "@/lib/auth"; // Import the auth instance as a type

import { createAuthClient } from "better-auth/client";
import { env } from "@/env";
export const authClient = createAuthClient({
  baseURL: env.NEXT_PUBLIC_PORTAL_URL || "http://localhost:3000",
  // Explicitly set the auth endpoint
  fetchOptions: {
    onError: (error) => {
      console.error("Auth client error:", error);
    },
  },
  plugins: [customSessionClient<typeof auth>(), adminClient()],
});
