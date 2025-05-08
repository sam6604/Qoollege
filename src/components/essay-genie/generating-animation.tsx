"use client";

import { useEffect, useState } from "react";
import Lottie from "lottie-react";
import generatingAnimation from "./animations/generating-animation.json";
import { motion, AnimatePresence } from "framer-motion";

export function GeneratingAnimation() {
  const [currentTextIndex, setCurrentTextIndex] = useState(0);
  const [progress, setProgress] = useState(0);

  const generatingTexts = [
    "Analyzing your responses with AI...",
    "Crafting your essay structure with advanced language models...",
    "Developing compelling narratives based on your input...",
    "Our AI is polishing your drafts for clarity and impact...",
    "Almost there! Finalizing your personalized essays...",
  ];

  useEffect(() => {
    const textInterval = setInterval(() => {
      setCurrentTextIndex((prevIndex) =>
        prevIndex === generatingTexts.length - 1 ? prevIndex : prevIndex + 1
      );
    }, 3000);

    const progressInterval = setInterval(() => {
      setProgress((prevProgress) => {
        const newProgress = prevProgress + 1;
        return newProgress > 100 ? 100 : newProgress;
      });
    }, 120);

    return () => {
      clearInterval(textInterval);
      clearInterval(progressInterval);
    };
  }, [generatingTexts.length]);

  return (
    <div className="flex flex-wrap items-center justify-center py-10">
      <motion.div
        className="size-72"
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.5 }}
      >
        <Lottie
          animationData={generatingAnimation}
          loop={true}
          className="h-full w-full"
        />
      </motion.div>
      <div className="  ">
        <AnimatePresence mode="wait">
          <motion.p
            key={currentTextIndex}
            className="text-xl font-medium text-center"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.5 }}
          >
            {generatingTexts[currentTextIndex]}
          </motion.p>
        </AnimatePresence>
        <div className="w-full max-w-md mt-6">
          <div className="h-2 w-full bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
            <motion.div
              className="h-full bg-primary rounded-full"
              initial={{ width: "0%" }}
              animate={{ width: `${progress}%` }}
              transition={{ duration: 0.3 }}
            />
          </div>
          <div className="flex justify-between mt-2 text-sm text-muted-foreground">
            <span>AI generating drafts</span>
            <span>{progress}%</span>
          </div>
        </div>
      </div>
    </div>
  );
}
