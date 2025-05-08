"use client";

import Lottie from "lottie-react";
import welcomeAnimation from "./animations/welcome-animation.json";
import { motion } from "framer-motion";

export function WelcomeAnimation() {
  return (
    <motion.div
      className="flex items-center justify-center flex-wrap"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
    >
      <div className="size-72 flex items-center justify-center">
        <Lottie
          animationData={welcomeAnimation}
          loop={true}
          className="h-full w-full"
        />
      </div>
      <div>
        <motion.h2
          className="text-2xl font-bold"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3, duration: 0.5 }}
        >
          Welcome to Essay Genie!
        </motion.h2>
        <motion.p
          className="text-muted-foreground max-w-md mt-2"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5, duration: 0.5 }}
        >
          Select an essay type below to get started on your personalized drafts
        </motion.p>
      </div>
    </motion.div>
  );
}
