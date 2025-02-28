import { useAuthStore } from "@/store/authStore";
import { getSession } from "next-auth/react";

export async function fetchWithAuth(url: string, options: RequestInit = {}) {
  const authStore = useAuthStore.getState();
  let token = authStore.backendToken;

  if (!token) {
    const session = await getSession();
    token = session?.backendToken!;

    if (token) {
      authStore.setBackendToken(token);
    } else {
      throw new Error("No backend token found");
    }
  }

  // Merge headers properly
  const headers = new Headers({
    "Content-Type": "application/json",
    Accept: "application/json",
    Authorization: `Bearer ${token}`,
    ...Object.fromEntries(new Headers(options.headers)),
  });

  return fetch(url, {
    ...options,
    headers,
  });
}
