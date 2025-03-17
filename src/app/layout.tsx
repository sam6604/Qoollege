import type { Metadata } from "next";
import { Geist } from "next/font/google";
import "./globals.css";
import { QueryProvider } from "@/lib/QueryProvider";
import { CSPostHogProvider } from "@/lib/PHProvider";
import { SessionProvider } from "next-auth/react";
import { Toaster } from "react-hot-toast";
import NextTopLoader from "nextjs-toploader";
import Head from "next/head";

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
      
      <Head>
        <link rel="icon" href="/favicon.ico" />
      </Head>
      <CSPostHogProvider>
        <body
          className={`${geistSans.variable} antialiased font-[family-name:var(--font-geist-sans)]`}
        >
          <NextTopLoader color="hsl(var(--primary))" initialPosition={0.2} />
          <SessionProvider refetchOnWindowFocus={false}>
            <Toaster />
            <QueryProvider>{children}</QueryProvider>
          </SessionProvider>
        </body>
      </CSPostHogProvider>
    </html>
  );
}
