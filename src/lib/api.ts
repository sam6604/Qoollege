import { useAuthStore } from "@/store/authStore";
import { getSession } from "next-auth/react";

export async function fetchWithAuth(
  url: string,
  options: RequestInit = {},
  token?: string
) {
  if (url.includes('/university/') && options.method === 'PUT') {
    console.log("[DEBUG] fetchWithAuth - bodyType:", typeof options.body, "hasToken:", !!token);
  }

  // token =
  //   "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJleHAiOjE3NDE2MjkyMDgsInN1YiI6ImU0ZTk0YTdiLTZhMTgtNGFjOC1iNTczLTUyMDhkOGIxYWRhMyIsImZpcnN0X25hbWUiOiJNZWV0IiwibGFzdF9uYW1lIjoiVnlhcyIsImVtYWlsIjoibWVldHd5YXNAZ21haWwuY29tIn0.se1wukIh3hKEvPMdB00FmcAAdEEH9jlwyEV0hPri6ko";
  if (token) {
    if (url.includes('/university/') && options.method === 'PUT') {
      console.log("[DEBUG] fetchWithAuth - PATH: token");
    }
    // Merge headers properly - let options.headers override defaults
    const defaultHeaders = {
      "Content-Type": "application/json",
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    };

    const headers = new Headers({
      ...defaultHeaders,
      ...Object.fromEntries(new Headers(options.headers)),
    });

    return fetch(url, {
      ...options,
      headers,
    });
  }

  const session = await getSession();
  const backendToken = session?.backendToken!;

  if (url.includes('/university/') && options.method === 'PUT') {
    console.log("[DEBUG] fetchWithAuth - PATH: session, hasSession:", !!session, "hasToken:", !!backendToken);
  }

  // Merge headers properly - let options.headers override defaults
  const defaultHeaders = {
    "Content-Type": "application/json",
    Accept: "application/json",
    Authorization: `Bearer ${backendToken}`,
  };

  const headers = new Headers({
    ...defaultHeaders,
    ...Object.fromEntries(new Headers(options.headers)),
  });

  const finalOptions = {
    ...options,
    headers,
  };

  if (url.includes('/university/') && options.method === 'PUT') {
    const relevantHeaders = Array.from(headers.entries()).filter(([k]) => k.includes('content-type') || k.includes('authorization'));
    console.log("[DEBUG] fetchWithAuth - Headers:", relevantHeaders);
    relevantHeaders.forEach(([k,v]) => console.log(`[DEBUG] Header ${k}: ${v}`));
  }

  return fetch(url, finalOptions);
}
