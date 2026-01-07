"use client";

import { motion } from "framer-motion";
import {
  Crown,
  Target,
  PenTool,
  MessageSquare,
  TrendingUp,
  Rocket,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import ConfettiExplosion from "react-confetti-explosion";

interface PaymentSuccessScreenProps {
  showConfetti: boolean;
  isRevalidating: boolean;
  onProceed: () => void;
}

export function PaymentSuccessScreen({
  showConfetti,
  isRevalidating,
  onProceed,
}: PaymentSuccessScreenProps) {
  return (
    <div className="max-h-[80vh] overflow-y-auto">
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
        className="space-y-6 relative overflow-hidden"
      >
        {/* Confetti Explosion */}
        {showConfetti && (
          <div className="pointer-events-none absolute inset-0 z-100">
            <div className="absolute top-6 left-1/2 -translate-x-1/2 z-101">
              <ConfettiExplosion
                force={0.7}
                duration={3000}
                particleCount={180}
                colors={["#057DCD", "#1D4ED8", "#3B82F6", "#93C5FD"]}
                zIndex={9999}
                style={{ zIndex: 9999 }}
              />
            </div>
            <div className="absolute top-10 left-8 z-101">
              <ConfettiExplosion
                force={0.5}
                duration={2500}
                particleCount={80}
                colors={["#057DCD", "#1D4ED8", "#3B82F6", "#93C5FD"]}
                zIndex={9999}
                style={{ zIndex: 9999 }}
              />
            </div>
            <div className="absolute top-10 right-8 z-101">
              <ConfettiExplosion
                force={0.5}
                duration={2500}
                particleCount={80}
                colors={["#057DCD", "#1D4ED8", "#3B82F6", "#93C5FD"]}
                zIndex={9999}
                style={{ zIndex: 9999 }}
              />
            </div>
          </div>
        )}

        {/* Main Success Content */}
        <div className="relative z-10 text-center space-y-6 p-6">
          {/* Success Icon with Pulse */}
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{
              delay: 0.2,
              type: "spring",
              stiffness: 200,
              damping: 10,
            }}
            className="flex justify-center mb-2"
          >
            <div className="relative">
              <motion.div
                animate={{
                  scale: [1, 1.05, 1],
                  rotate: [0, 3, -3, 0],
                }}
                transition={{
                  duration: 2,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
                className="w-20 h-20 bg-gradient-to-br from-[#057DCD] via-primary to-[#1D4ED8] rounded-full flex items-center justify-center shadow-2xl"
              >
                <Crown className="w-10 h-10 text-white" />
              </motion.div>
              <motion.div
                animate={{
                  scale: [1, 1.3, 1],
                  opacity: [0.5, 0.8, 0.5],
                }}
                transition={{
                  duration: 2,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
                className="absolute inset-0 w-20 h-20 bg-primary/40 rounded-full blur-xl"
              />
            </div>
          </motion.div>

          {/* Success Message */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
            className="space-y-3"
          >
            <h3 className="text-3xl font-bold text-foreground">
              🎉 Welcome to Premium!
            </h3>
            <p className="text-base text-muted-foreground">
              You've unlocked your college success toolkit
            </p>
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: "100%" }}
              transition={{ delay: 0.6, duration: 0.8 }}
              className="h-1.5 bg-gradient-to-r from-[#057DCD] via-primary to-[#1D4ED8] rounded-full mx-auto max-w-48"
            />
          </motion.div>

          {/* Feature Grid */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.8 }}
            className="grid grid-cols-2 gap-4 max-w-md mx-auto pt-2"
          >
            {[
              {
                icon: Target,
                title: "SAT Coach",
                desc: "Practice tests",
                gradient: "from-blue-500 to-blue-600",
              },
              {
                icon: PenTool,
                title: "Essay Genie",
                desc: "Perfect essays",
                gradient: "from-purple-500 to-purple-600",
              },
              {
                icon: MessageSquare,
                title: "Unlimited Chat",
                desc: "24/7 AI assistant",
                gradient: "from-emerald-500 to-emerald-600",
              },
              {
                icon: TrendingUp,
                title: "Smart Recs",
                desc: "AI-powered",
                gradient: "from-amber-500 to-amber-600",
              },
            ].map((feature, index) => (
              <motion.div
                key={feature.title}
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{
                  delay: 1 + index * 0.1,
                  type: "spring",
                  stiffness: 150,
                }}
                whileHover={{
                  scale: 1.05,
                  y: -4,
                  transition: { duration: 0.2 },
                }}
                className="relative group"
              >
                <div className="bg-card rounded-xl p-4 border border-border shadow-sm hover:shadow-md transition-all duration-300 hover:border-primary/30">
                  <div
                    className={`w-10 h-10 bg-gradient-to-br ${feature.gradient} rounded-xl flex items-center justify-center mb-3 mx-auto shadow-lg`}
                  >
                    <feature.icon className="w-5 h-5 text-white" />
                  </div>
                  <h4 className="font-semibold text-foreground text-sm mb-1">
                    {feature.title}
                  </h4>
                  <p className="text-xs text-muted-foreground/80">
                    {feature.desc}
                  </p>
                </div>
              </motion.div>
            ))}
          </motion.div>

          {/* Premium Badge */}
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 1.5 }}
            className="flex justify-center pt-2"
          >
            <div className="relative inline-flex">
              <div className="bg-gradient-to-r from-[#057DCD] to-[#1D4ED8] text-white px-6 py-2 rounded-full text-sm font-bold shadow-lg">
                ✨ Premium Member ✨
              </div>
              <motion.div
                animate={{
                  scale: [1, 1.1, 1],
                  opacity: [0.4, 0.7, 0.4],
                }}
                transition={{
                  duration: 2,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
                className="absolute -inset-1 bg-gradient-to-r from-[#057DCD] to-[#1D4ED8] rounded-full blur-md -z-10"
              />
            </div>
          </motion.div>

          {/* Call to Action */}
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 2 }}
            className="pt-2"
          >
            <Button
              onClick={onProceed}
              disabled={isRevalidating}
              className="w-full bg-gradient-to-r from-[#057DCD] to-[#1D4ED8] hover:from-[#046BB8] hover:to-[#1a45c4] text-white font-semibold py-3 px-6 rounded-lg shadow-lg hover:shadow-xl transition-all duration-300 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {isRevalidating ? (
                <div className="flex items-center justify-center gap-2">
                  <div className="animate-spin rounded-full h-4 w-4 border-2 border-white/30 border-t-white"></div>
                  <span>Activating Premium...</span>
                </div>
              ) : (
                <div className="flex items-center justify-center gap-2">
                  <Rocket className="w-4 h-4" />
                  <span>Start Your Success Journey</span>
                </div>
              )}
            </Button>
          </motion.div>

          {/* Subtle Thank You */}
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 2.5 }}
            className="text-sm text-muted-foreground/70 pb-2"
          >
            Thank you for investing in your future! 🚀
          </motion.p>
        </div>
      </motion.div>
    </div>
  );
}
