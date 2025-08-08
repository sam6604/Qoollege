import type { Metadata } from "next";
import { Geist } from "next/font/google";
import "./globals.css";
import { QueryProvider } from "@/lib/QueryProvider";
import { CSPostHogProvider } from "@/lib/PHProvider";
import { SessionProvider } from "next-auth/react";
import { Toaster } from "react-hot-toast";
import NextTopLoader from "nextjs-toploader";
import Head from "next/head";
import { Figtree } from "next/font/google";
import { PostHogIdentifySession } from "@/lib/posthog-identify";
import Script from "next/script";
import { auth } from "@/auth";

const figtree = Figtree({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800", "900"],
  variable: "--font-figtree",
  display: "swap",
});

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Qoollege",
  description: "WIP",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await auth();
  return (
    <html lang="en">
      <Head>
        <link rel="icon" href="/favicon.ico" />
      </Head>
      <CSPostHogProvider>
        <body className={figtree.className + " text-[#171717]"}>
          <NextTopLoader color="hsl(var(--primary))" initialPosition={0.2} />
          <SessionProvider
            session={session}
            refetchOnWindowFocus={true}
            refetchInterval={300}
            refetchWhenOffline={false}
          >
            <PostHogIdentifySession />
            <Toaster />
            <QueryProvider>{children}</QueryProvider>
          </SessionProvider>
          <Script
            async
            src="https://cdn.promotekit.com/promotekit.js"
            data-promotekit="2bb91411-0117-4f33-b406-af1563bdadb3"
          />
        </body>
      </CSPostHogProvider>
    </html>
  );
}
