"use client";

import Lottie from "lottie-react";
import questionsAnimation from "./animations/questions-animation.json";
import { motion } from "framer-motion";
import type { Essay } from "./essay-genie";

interface QuestionsAnimationProps {
  essay: Essay;
}

export function QuestionsAnimation({ essay }: QuestionsAnimationProps) {
  return (
    <motion.div
      className="flex flex-wrap items-center justify-center mb-6"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
    >
      <div className="w-40 h-40">
        <Lottie
          animationData={questionsAnimation}
          loop={true}
          className="h-full w-full"
        />
      </div>
      <motion.p
        className="text-center text-muted-foreground max-w-md mt-2"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.3, duration: 0.5 }}
      >
        Help us understand your {essay.title.toLowerCase()} better by answering
        a few questions
      </motion.p>
    </motion.div>
  );
}
