"use client";

import { useEffect, useState } from "react";
import Lottie from "lottie-react";
import thinkingAnimation from "./animations/thinking-animation.json";
import type { Essay } from "./essay-genie";
import { motion, AnimatePresence } from "framer-motion";

interface ThinkingAnimationProps {
  essay: Essay;
}

export function ThinkingAnimation({ essay }: ThinkingAnimationProps) {
  const [currentTextIndex, setCurrentTextIndex] = useState(0);

  const thinkingTexts = [
    `Got it! Thinking about what we need for your ${essay.title}...`,
    "Analyzing the key components of a successful essay...",
    "Preparing thoughtful questions to guide your writing...",
    "Almost there! Finalizing your personalized questions...",
  ];

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTextIndex((prevIndex) =>
        prevIndex === thinkingTexts.length - 1 ? prevIndex : prevIndex + 1
      );
    }, 2500);

    return () => clearInterval(interval);
  }, [thinkingTexts.length]);

  return (
    <div className="flex flex-wrap items-center justify-center py-10">
      <div className="size-72 mb-6">
        <Lottie
          animationData={thinkingAnimation}
          className="h-full w-full"
          loop={true}
        />
      </div>
      <div className="flex items-center justify-center">
        <AnimatePresence mode="wait">
          <motion.p
            key={currentTextIndex}
            className="text-xl font-medium text-center"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.5 }}
          >
            {thinkingTexts[currentTextIndex]}
          </motion.p>
        </AnimatePresence>
      </div>
    </div>
  );
}
