import { getSession } from "next-auth/react";

export async function fetchWithAuth(
  url: string,
  options: RequestInit = {},
  token?: string
) {  

  let session;

  if (!token) {
    session = await getSession();

    if (!session?.backendToken) {
      throw new Error("No backend token found");
    }
  }

  // Merge headers properly
  const headers = new Headers({
    "Content-Type": "application/json", // Ensure JSON is sent
    Accept: "application/json", // Ensure JSON response is expected
    Authorization: `Bearer ${token || session?.backendToken}`, // Add auth token
    ...Object.fromEntries(new Headers(options.headers)), // Merge user-passed headers
  });

  return fetch(url, {
    ...options,
    headers,
  });
}
