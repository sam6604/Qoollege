import { getSession } from "next-auth/react"

export async function fetchWithAuth(url: string, options: RequestInit = {}) {
  const session = await getSession()

  if (!session?.backendToken) {
    throw new Error("No backend token found")
  }

  const headers = new Headers(options.headers)
  headers.set("Authorization", `Bearer ${session.backendToken}`)

  return fetch(url, {
    ...options,
    headers,
  })
}

// const res = await fetchWithAuth("https://jsonplaceholder.typicode.com/todos/1", {
//   body: JSON.stringify({ title: "foo" }),
//   method: "POST",
// })