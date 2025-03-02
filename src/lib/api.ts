/* eslint-disable  @typescript-eslint/no-non-null-assertion */

import { useAuthStore } from "@/store/authStore";
import { getSession } from "next-auth/react";

export async function fetchWithAuth(
  url: string,
  options: RequestInit = {},
  token?: string
) {
  // token =
  //   "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJleHAiOjE3NDE2MjkyMDgsInN1YiI6ImU0ZTk0YTdiLTZhMTgtNGFjOC1iNTdjLTUyMDhkOGIxYWRhMyIsImZpcnN0X25hbWUiOiJNZWV0IiwibGFzdF9uYW1lIjoiVnlhcyIsImVtYWlsIjoibWVldHd5YXNAZ21haWwuY29tIn0.se1wukIh3hKEvPMdB00FmcAAdEEH9jlwyEV0hPri6ko";
  if (token) {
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

  const session = await getSession();
  const backendToken = session?.backendToken!;

  // Merge headers properly
  const headers = new Headers({
    "Content-Type": "application/json",
    Accept: "application/json",
    Authorization: `Bearer ${backendToken}`,
    ...Object.fromEntries(new Headers(options.headers)),
  });

  return fetch(url, {
    ...options,
    headers,
  });
}
