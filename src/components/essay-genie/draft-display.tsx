"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Copy, Download, MoveLeft, RefreshCw } from "lucide-react";
import type { Draft, Essay } from "./essay-genie";
import toast from "react-hot-toast";
import { motion, AnimatePresence } from "framer-motion";

interface DraftDisplayProps {
  drafts: Draft[];
  essay: Essay;
  onStartOver: () => void;
}

export function DraftDisplay({
  drafts,
  essay,
  onStartOver,
}: DraftDisplayProps) {
  const [activeTab, setActiveTab] = useState(drafts[0]?.id || "");

  const handleCopy = (content: string) => {
    navigator.clipboard.writeText(content);
    toast.success("Copied to clipboard", {
      duration: 3000,
    });
  };

  const handleDownload = (draft: Draft) => {
    const element = document.createElement("a");
    const file = new Blob([draft.content], { type: "text/plain" });
    element.href = URL.createObjectURL(file);
    element.download = `${essay.title} - ${draft.title}.txt`;
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold">{essay.title} Drafts</h2>
          <p className="text-muted-foreground">
            Review your personalized essay drafts and choose the one you prefer.
          </p>
        </div>
        <Button
          variant="outline"
          onClick={onStartOver}
          className="flex items-center gap-2"
        >
          <MoveLeft className="h-4 w-4" />
          Go back
        </Button>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="w-full justify-start overflow-x-auto">
          {drafts.map((draft) => (
            <TabsTrigger key={draft.id} value={draft.id} className="min-w-max">
              {draft.title.split(":")[0]}
            </TabsTrigger>
          ))}
        </TabsList>

        {drafts.map((draft) => (
          <TabsContent key={draft.id} value={draft.id} className="mt-6">
            <AnimatePresence mode="wait">
              <motion.div
                key={draft.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.3 }}
              >
                <Card>
                  <CardContent className="p-6">
                    <div className="flex justify-between items-center mb-4 flex-wrap gap-2">
                      <h3 className="text-lg font-medium">{draft.title}</h3>
                      {/* <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleCopy(draft.content)}
                          className="flex items-center gap-1"
                        >
                          <Copy className="h-4 w-4" />
                          Copy
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleDownload(draft)}
                          className="flex items-center gap-1"
                        >
                          <Download className="h-4 w-4" />
                          Download
                        </Button>
                      </div> */}
                    </div>
                    <motion.div
                      className="prose dark:prose-invert max-w-none"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: 0.2, duration: 0.5 }}
                    >
                      {draft.content.split("\n\n").map((paragraph, index) => (
                        <motion.p
                          key={index}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: 0.1 * index, duration: 0.3 }}
                        >
                          {paragraph}
                        </motion.p>
                      ))}
                    </motion.div>
                  </CardContent>
                </Card>
              </motion.div>
            </AnimatePresence>
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
