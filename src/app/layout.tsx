import type { Metadata } from "next";
import { Geist } from "next/font/google";
import "./globals.css";
import { QueryProvider } from "@/lib/QueryProvider";
import { CSPostHogProvider } from "@/lib/PHProvider";
import { SessionProvider } from "next-auth/react"
import { Toaster } from "sonner"


const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Qoollege",
  description: "WIP",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <CSPostHogProvider>
        <body
          className={`${geistSans.variable} antialiased font-[family-name:var(--font-geist-sans)]`}
        >
              <SessionProvider>

          <QueryProvider>{children}</QueryProvider>
          <Toaster />

          </SessionProvider>

        </body>
      </CSPostHogProvider>
    </html>
  );
}
