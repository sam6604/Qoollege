"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import toast from "react-hot-toast";
import { useRouter } from "next/navigation";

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
        if (storedAcceptance) {
          const acceptance: TermsAcceptance = JSON.parse(storedAcceptance);
          // Data is stored but we don't change the UI based on it
        }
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
      router.refresh();
      // Redirect to the Essay Genie page
    } catch (error) {
      console.error("Error saving terms acceptance:", error);
      toast.error("Error saving your acceptance. Please try again.");
    }
  };

  return (
    <div className="pt-2">
      <div className="container mx-auto max-w-5xl">
        <Card className="shadow-lg">
          <CardHeader className="text-center bg-primary text-primary-foreground p-3 space-y-0 rounded-t-lg">
            <CardTitle className="text-xl font-bold">
              Qoollege - Essay Genie
            </CardTitle>
            <p className="text-xs">Terms and Conditions</p>
          </CardHeader>

          <CardContent className="p-0">
            <ScrollArea className="h-[calc(100vh-20rem)] p-4">
              <div className="space-y-3">
                {/* Introduction */}
                <section>
                  <p className="text-md text-muted-foreground leading-relaxed">
                    Please read and agree to the following terms before using
                    the Essay Genie:
                  </p>
                </section>

                <Separator />

                {/* Terms Sections */}
                <section>
                  <h2 className="text-lg font-bold mb-2 flex items-center">
                    <span className="bg-primary text-primary-foreground rounded-full w-5 h-5 flex items-center justify-center text-xs mr-2">
                      1
                    </span>
                    Guidance Purpose Only
                  </h2>
                  <p className="text-muted-foreground leading-relaxed text-sm">
                    You understand and agree that the Qoollege Essay Genie is
                    provided solely as a tool for guidance and inspiration in
                    the college essay drafting process. The Essay Genie is
                    designed to help you explore ideas, develop a framework, and
                    understand potential approaches to your personal essays.
                  </p>
                </section>

                <section>
                  <h2 className="text-lg font-bold mb-2 flex items-center">
                    <span className="bg-primary text-primary-foreground rounded-full w-5 h-5 flex items-center justify-center text-xs mr-2">
                      2
                    </span>
                    Your Original Work is Essential
                  </h2>
                  <p className="text-muted-foreground leading-relaxed text-sm">
                    You acknowledge that the college essays you submit as part
                    of your application must be your own original work,
                    reflecting your unique experiences, thoughts, and voice. The
                    Essay Genie is intended to assist you in starting this
                    process and developing your own personal narrative.
                  </p>
                </section>

                <section>
                  <h2 className="text-lg font-bold mb-2 flex items-center">
                    <span className="bg-primary text-primary-foreground rounded-full w-5 h-5 flex items-center justify-center text-xs mr-2">
                      3
                    </span>
                    Use Recommendations as a Framework
                  </h2>
                  <p className="text-muted-foreground leading-relaxed text-sm">
                    You understand and agree that any prompts, questions,
                    suggestions, or output provided by the Essay Genie should be
                    used as a starting point, a framework, or inspiration for
                    your own original essay. You are responsible for developing
                    your own content, expressing your own ideas, and ensuring
                    the final essay reflects your authentic self.
                  </p>
                </section>

                <section>
                  <h2 className="text-lg font-bold mb-2 flex items-center">
                    <span className="bg-destructive text-destructive-foreground rounded-full w-5 h-5 flex items-center justify-center text-xs mr-2">
                      4
                    </span>
                    Prohibition of Copying, Downloading, or Reproduction
                  </h2>
                  <p className="text-muted-foreground leading-relaxed text-sm">
                    You agree not to copy, download, or reproduce any content
                    generated by the Essay Genie. This includes, but is not
                    limited to, copying full essays or large portions of
                    content. Any attempt to present AI-generated content as your
                    own is a breach of these terms.
                  </p>
                </section>

                {/* Additional sections continue with tokenized colors... */}

                <div className="flex items-center gap-2 pt-2">
                  <Checkbox
                    id="agree"
                    checked={isAgreed}
                    onCheckedChange={(v) => setIsAgreed(!!v)}
                  />
                  <label
                    htmlFor="agree"
                    className="text-sm text-muted-foreground"
                  >
                    I have read and agree to the terms
                  </label>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <Button variant="outline">Cancel</Button>
                  <Button onClick={handleAccept} disabled={!isAgreed}>
                    I Agree
                  </Button>
                </div>
              </div>
            </ScrollArea>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
