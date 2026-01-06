"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import toast from "react-hot-toast";
import { useRouter } from "next/navigation";
import Image from "next/image";

// Terms version - increment this when terms are updated
const TERMS_VERSION = "1.0";
const TERMS_STORAGE_KEY = "essay_genie_terms_acceptance";

interface TermsAcceptance {
  accepted: boolean;
  version: string;
  timestamp: string;
  userAgent: string;
}

export default function TermsAndConditions() {
  const [isAgreed, setIsAgreed] = useState(false);
  const router = useRouter();

  // Check if terms have already been accepted
  useEffect(() => {
    const checkPreviousAcceptance = () => {
      try {
        const storedAcceptance = localStorage.getItem(TERMS_STORAGE_KEY);
        // Data is stored but we don't change the UI based on it
      } catch (error) {
        console.error(
          "Error reading terms acceptance from localStorage:",
          error
        );
        // Clear corrupted data
        localStorage.removeItem(TERMS_STORAGE_KEY);
      }
    };

    checkPreviousAcceptance();
  }, []);

  const handleAccept = () => {
    if (!isAgreed) return;

    try {
      const acceptance: TermsAcceptance = {
        accepted: true,
        version: TERMS_VERSION,
        timestamp: new Date().toISOString(),
        userAgent: navigator.userAgent,
      };

      // Store acceptance silently in localStorage
      localStorage.setItem(TERMS_STORAGE_KEY, JSON.stringify(acceptance));

      toast.success(
        <p className="text-sm">Terms accepted! Here comes the Essay Genie!</p>
      );

      // Force a page reload to trigger the client component re-evaluation
      window.location.reload();
    } catch (error) {
      console.error("Error saving terms acceptance:", error);
      toast.error("Error saving your acceptance. Please try again.");
    }
  };

  return (
    <div className="h-[calc(100vh-5rem)] flex">
      {/* Left Side - Compact Ollie Section */}
      <div className="w-1/3 p-4 flex flex-col justify-center items-center">
        <div className="text-center max-w-sm">
          <div className="mb-4">
            <Image
              src="/assets/images/terms-ollie_q60.png"
              alt="Ollie presenting Terms & Conditions"
              width={320}
              height={320}
              className="mx-auto object-contain"
            />
          </div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-3">
            Welcome to Essay Genie!
          </h1>
          <p className="text-sm text-gray-600 dark:text-gray-300 leading-relaxed mb-3">
            Hi! I'm Ollie, your college advisor. Before we start crafting
            amazing essays together, please take a moment to read and accept our
            terms and conditions.
          </p>
          <div className="p-3 bg-blue-100 dark:bg-blue-900 rounded-lg border border-blue-200 dark:border-blue-700">
            <p className="text-xs text-blue-800 dark:text-blue-200">
              💡 <strong>Quick tip:</strong> These terms ensure you use Essay
              Genie as intended - for guidance and inspiration, not as a
              replacement for your own creativity!
            </p>
          </div>
        </div>
      </div>

      {/* Right Side - Terms Section */}
      <div className="w-2/3 p-4 flex flex-col">
        <Card className="shadow-xl border-0 overflow-hidden flex-1 flex flex-col dark:bg-gray-800">
          <CardHeader className="bg-gradient-to-r from-blue-600 to-blue-700 text-white p-4 flex-shrink-0">
            <CardTitle className="text-xl font-bold text-center">
              Terms and Conditions
            </CardTitle>
            <p className="text-blue-100 text-center text-sm mt-1">
              Essay Genie Usage Agreement
            </p>
          </CardHeader>

          <CardContent className="p-0 flex-1 flex flex-col">
            {/* Scrollable Terms Content */}
            <ScrollArea className="h-[calc(100vh-22rem)] px-4 pt-4">
              <div className="space-y-4 pb-4">
                {/* Introduction */}
                <section className="bg-blue-50 dark:bg-blue-900/20 p-3 rounded-lg border-l-4 border-blue-400">
                  <p className="text-gray-700 dark:text-gray-300 text-sm font-medium">
                    🤖 Please read and agree to the following terms before using
                    the Essay Genie. These guidelines ensure you get the most
                    out of our AI assistance while maintaining academic
                    integrity.
                  </p>
                </section>

                {/* Terms Sections */}
                <section className="bg-white dark:bg-gray-700 p-3 rounded-lg border border-green-200 dark:border-green-600 shadow-sm">
                  <h2 className="text-lg font-bold mb-2 flex items-center text-green-700 dark:text-green-400">
                    <span className="bg-green-500 text-white rounded-full w-6 h-6 flex items-center justify-center text-xs mr-2 font-bold">
                      1
                    </span>
                    🎯 Guidance Purpose Only
                  </h2>
                  <p className="text-gray-700 dark:text-gray-300 text-sm pl-8">
                    The Qoollege Essay Genie is provided solely as a tool for{" "}
                    <strong>guidance and inspiration</strong> in the college
                    essay drafting process. It's designed to help you explore
                    ideas, develop a framework, and understand potential
                    approaches to your personal essays.
                  </p>
                </section>

                <section className="bg-white dark:bg-gray-700 p-3 rounded-lg border border-blue-200 dark:border-blue-600 shadow-sm">
                  <h2 className="text-lg font-bold mb-2 flex items-center text-blue-700 dark:text-blue-400">
                    <span className="bg-blue-500 text-white rounded-full w-6 h-6 flex items-center justify-center text-xs mr-2 font-bold">
                      2
                    </span>
                    ✍️ Your Original Work is Essential
                  </h2>
                  <p className="text-gray-700 dark:text-gray-300 text-sm pl-8">
                    Your college essays must be{" "}
                    <strong>your own original work</strong>, reflecting your
                    unique experiences, thoughts, and voice. The Essay Genie
                    assists you in starting this process and developing your own
                    personal narrative.
                  </p>
                </section>

                <section className="bg-white dark:bg-gray-700 p-3 rounded-lg border border-purple-200 dark:border-purple-600 shadow-sm">
                  <h2 className="text-lg font-bold mb-2 flex items-center text-purple-700 dark:text-purple-400">
                    <span className="bg-purple-500 text-white rounded-full w-6 h-6 flex items-center justify-center text-xs mr-2 font-bold">
                      3
                    </span>
                    🛠️ Use Recommendations as a Framework
                  </h2>
                  <p className="text-gray-700 dark:text-gray-300 text-sm pl-8">
                    Any prompts, questions, suggestions, or output provided by
                    the Essay Genie should be used as a
                    <strong>starting point, framework, or inspiration</strong>{" "}
                    for your own original essay. You're responsible for
                    developing your own content and ensuring the final essay
                    reflects your authentic self.
                  </p>
                </section>

                <section className="bg-white dark:bg-gray-700 p-3 rounded-lg border border-red-200 dark:border-red-600 shadow-sm">
                  <h2 className="text-lg font-bold mb-2 flex items-center text-red-700 dark:text-red-400">
                    <span className="bg-red-500 text-white rounded-full w-6 h-6 flex items-center justify-center text-xs mr-2 font-bold">
                      4
                    </span>
                    🚫 Prohibition of Copying or Reproduction
                  </h2>
                  <p className="text-gray-700 dark:text-gray-300 text-sm pl-8">
                    You agree{" "}
                    <strong>not to copy, download, or reproduce</strong> any
                    content generated by the Essay Genie. This includes copying
                    full essays or large portions of content. Presenting
                    AI-generated content as your own is a breach of these terms.
                  </p>
                </section>
              </div>
            </ScrollArea>

            {/* Compact Agreement Section */}
            <div className="flex-shrink-0 p-4 border-t border-gray-200 dark:border-gray-600 bg-gradient-to-r from-orange-50 to-blue-50 dark:from-gray-800 dark:to-gray-800">
              <div className="flex items-start gap-3 mb-3">
                <Checkbox
                  id="agree"
                  checked={isAgreed}
                  onCheckedChange={(v) => setIsAgreed(!!v)}
                  className="mt-0.5"
                />
                <label
                  htmlFor="agree"
                  className="text-gray-700 dark:text-gray-300 text-sm font-medium cursor-pointer flex-1"
                >
                  ✅ I understand and agree to use Essay Genie responsibly for
                  guidance only.
                </label>
              </div>

              <div className="flex justify-center gap-3">
                <Button
                  variant="outline"
                  className="px-6 py-2 text-gray-600 dark:text-gray-300 border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700 text-sm"
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleAccept}
                  disabled={!isAgreed}
                  className="px-6 py-2 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white font-semibold shadow-lg disabled:opacity-50 disabled:cursor-not-allowed text-sm"
                >
                  🚀 Start Writing Essays!
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
