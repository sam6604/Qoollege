import type { Metadata } from "next";
import { Geist, Inter, Karla } from "next/font/google";
import "./globals.css";
import { QueryProvider } from "@/lib/QueryProvider";
import { CSPostHogProvider } from "@/lib/PHProvider";
import { Toaster } from "react-hot-toast";
import NextTopLoader from "nextjs-toploader";
import { PostHogIdentifySession } from "@/lib/posthog-identify";
import Script from "next/script";
import ThemeToggle from "@/components/ui/theme-toggle";
import { Suspense } from "react";
import { ImpersonationBar } from "@/components/layout/impersonation-bar";
import Image from "next/image";

const figtree = Inter({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800"],
  variable: "--font-figtree",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Qoollege",
  description: "WIP",
  icons: {
    icon: "/favicon.ico",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <CSPostHogProvider>
        {/* used to wrap the app with the posthog provider */}
        <body className={figtree.className}>
          <NextTopLoader color="hsl(var(--primary))" initialPosition={0.2} />
          <ImpersonationBar />

          <Suspense fallback={null}>
            {/* used to identify the user with posthog */}
            <PostHogIdentifySession />
          </Suspense>
          <Toaster />
          <QueryProvider>
            <div className="relative dark:bg-linear-to-t dark:from-[#AF91FF]/30 dark:via-[#092262] dark:to-[#011246]">
              {children}
              <div className="fixed -bottom-10 -left-40 h-150 w-150 p-2 rotate-24 -z-1">
                <Image
                  alt="Ollie"
                  src="/ollie.png"
                  height={50}
                  width={50}
                  unoptimized
                  className="w-full h-full object-contain dark:grayscale-100 opacity-20 "
                />
              </div>
            </div>
          </QueryProvider>
          <ThemeToggle />
          {/* this script tag loads the promotekit script */}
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
