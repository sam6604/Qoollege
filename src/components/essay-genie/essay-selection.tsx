"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { type Essay, mockEssays } from "./essay-genie";
import { EssayCard } from "./essay-card";
import { motion } from "framer-motion";
import { WelcomeAnimation } from "./welcome-animation";

interface EssaySelectionProps {
  onSelect: (essay: Essay) => void;
}

export function EssaySelection({ onSelect }: EssaySelectionProps) {
  const [searchQuery, setSearchQuery] = useState("");

  const filteredEssays = mockEssays.filter(
    (essay) =>
      essay.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      essay.description.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <WelcomeAnimation />

      <div className="relative">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
        <Input
          placeholder="Search essay types..."
          className="pl-10"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div>

      <motion.div
        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
        initial="hidden"
        animate="visible"
        variants={{
          hidden: { opacity: 0 },
          visible: {
            opacity: 1,
            transition: {
              staggerChildren: 0.1,
            },
          },
        }}
      >
        {filteredEssays.map((essay) => (
          <EssayCard
            key={essay.id}
            essay={essay}
            onClick={() => onSelect(essay)}
          />
        ))}
      </motion.div>

      {filteredEssays.length === 0 && (
        <div className="text-center py-10">
          <p className="text-muted-foreground">
            No essays found matching your search.
          </p>
          <Button
            variant="link"
            onClick={() => setSearchQuery("")}
            className="mt-2"
          >
            Clear search
          </Button>
        </div>
      )}
    </div>
  );
}
