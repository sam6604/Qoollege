"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Confetti } from "@/components/ui/confetti";
import { Button } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";

export default function Congratulations() {
  const router = useRouter();
  const [countdown, setCountdown] = useState(5);

  useEffect(() => {
    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          router.replace("/");
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [router]);

  return (
    <div className="flex flex-col items-center justify-center h-full w-full min-h-[50vh] ">
      <Confetti />
      <motion.div
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.5 }}
        className=""
      >
        <motion.div
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.2, duration: 0.5 }}
        >
          <h1 className="text-4xl font-bold mb-4 text-primary">
            Congratulations!
          </h1>
          <p className="text-xl mb-8 text-gray-700">
            You've successfully completed all the steps.
          </p>
        </motion.div>
        <motion.div
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.4, duration: 0.5 }}
        >
          <p className="text-lg mb-6 text-gray-600">
            Redirecting to dashboard in{" "}
            <span className="font-bold text-primary">{countdown}</span>{" "}
            seconds...
          </p>
          {/* <Button
            onClick={() => router.push("/")}
            className="bg-primary text-white font-bold py-2 px-4 rounded-full transition-colors duration-300 flex items-center justify-center"
          >
            Go to Dashboard
            <ArrowRight className="ml-2 h-5 w-5" />
          </Button> */}
        </motion.div>
      </motion.div>
    </div>
  );
}
