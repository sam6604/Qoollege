"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  Sparkles,
  BarChart3,
  Bot,
  GraduationCap,
  PenTool,
  CheckSquare,
  ArrowRight,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useRouter } from "next/navigation";
import { Button } from "../ui/button";
import Image from "next/image";
import { ScrollArea } from "../ui/scroll-area";

export interface SlideContent {
  name: string;
  title: string;
  description: string;
  image: string;
  color: string;
  accent: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface AuthSliderProps {
  slides?: SlideContent[];
  className?: string;
}

export function AuthSlider({
  slides = [
    {
      name: "Dashboard",
      title: "AI-Powered Dashboard",
      description:
        "Get personalized college recommendations and track your application progress with our intelligent dashboard that learns from your preferences.",
      image: "/assets/new-screenshots/homepage.webp",
      color: "from-blue-500 to-purple-600",
      accent: "bg-blue-500",
      icon: BarChart3,
    },
    {
      name: "Ollie - Chatbot",
      title: "Meet Ollie, Your AI Assistant",
      description:
        "Chat with Ollie to get instant answers about colleges, applications, and your college journey. Available 24/7 for personalized guidance.",
      image: "/assets/new-screenshots/ollie.webp",
      color: "from-emerald-500 to-teal-600",
      accent: "bg-emerald-500",
      icon: Bot,
    },
    {
      name: "SAT Coach",
      title: "Personalized SAT Preparation",
      description:
        "Improve your SAT scores with AI-driven practice tests and personalized study plans tailored to your learning style and goals.",
      image: "/assets/new-screenshots/test-prep.webp",
      color: "from-orange-500 to-red-600",
      accent: "bg-orange-500",
      icon: GraduationCap,
    },
    {
      name: "Essay Genie",
      title: "AI-Powered Essay Writing",
      description:
        "Get help crafting compelling college essays with our intelligent writing assistant that maintains your unique voice and style.",
      image: "/assets/new-screenshots/essay-genie-questions-answers.webp",
      color: "from-purple-500 to-pink-600",
      accent: "bg-purple-500",
      icon: PenTool,
    },
    {
      name: "Task Board",
      title: "Application Task Management",
      description:
        "Stay organized with deadlines, requirements, and application milestones all in one place with smart reminders and progress tracking.",
      image: "/assets/new-screenshots/taskboard.webp",
      color: "from-indigo-500 to-blue-600",
      accent: "bg-indigo-500",
      icon: CheckSquare,
    },
  ],
  className,
}: AuthSliderProps) {
  const [activeIndex, setActiveIndex] = React.useState(0);
  const [progress, setProgress] = React.useState(0);
  const intervalRef = React.useRef<NodeJS.Timeout | undefined>(undefined);
  const router = useRouter();

  // Auto-advance functionality - simple approach without dependencies
  React.useEffect(() => {
    const startTimer = () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }

      let currentProgress = 0;

      intervalRef.current = setInterval(() => {
        currentProgress += 0.625; // 0.625% every 50ms = 8 seconds total

        if (currentProgress >= 100) {
          currentProgress = 0;
          setActiveIndex((current) => {
            const next = (current + 1) % slides.length;
            console.log(
              `Auto-advancing from slide ${current} to slide ${next}`
            );
            return next;
          });
          setProgress(0);
        } else {
          setProgress(currentProgress);
        }
      }, 50);
    };

    startTimer();

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = undefined;
      }
    };
  }, [slides.length]); // Only depend on slides.length

  // Reset progress when activeIndex changes manually
  React.useEffect(() => {
    setProgress(0);
  }, [activeIndex]);

  const handleSlideClick = (index: number) => {
    console.log(`Manual click: switching to slide ${index}`); // Debug log
    setActiveIndex(index);
    // Progress will be reset by useEffect when activeIndex changes
  };

  const currentSlide = slides[activeIndex];

  return (
    <ScrollArea className="max-h-screen w-full relative">
      <div className="absolute inset-0 dark:bg-transparent bg-gradient-to-br from-slate-900 dark:from-transparent via-gray-900 dark:via-transparent to-slate-900 dark:to-transparent h-full" />
      <div className={cn(" hidden lg:block h-screen w-full", className)}>
        {/* Force dark background regardless of theme */}

        {/* Animated background elements */}
        <div className="absolute inset-0 opacity-20">
          <motion.div
            className="absolute top-1/4 left-1/4 w-72 h-72 bg-blue-500/20 rounded-full blur-3xl"
            animate={{
              scale: [1, 1.2, 1],
              opacity: [0.1, 0.3, 0.1],
            }}
            transition={{
              duration: 8,
              repeat: Infinity,
              ease: "easeInOut",
            }}
          />
          <motion.div
            className="absolute bottom-1/3 right-1/4 w-96 h-96 bg-purple-500/15 rounded-full blur-3xl"
            animate={{
              scale: [1.2, 1, 1.2],
              opacity: [0.15, 0.25, 0.15],
            }}
            transition={{
              duration: 10,
              repeat: Infinity,
              ease: "easeInOut",
              delay: 2,
            }}
          />
          <motion.div
            className="absolute top-1/2 left-1/2 w-64 h-64 bg-emerald-400/10 rounded-full blur-3xl"
            animate={{
              scale: [1, 1.3, 1],
              opacity: [0.1, 0.2, 0.1],
            }}
            transition={{
              duration: 6,
              repeat: Infinity,
              ease: "easeInOut",
              delay: 4,
            }}
          />
        </div>

        {/* Subtle pattern overlay */}
        <div
          className="absolute inset-0 opacity-5"
          style={{
            backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23ffffff' fill-opacity='0.1'%3E%3Ccircle cx='30' cy='30' r='2'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
          }}
        />

        <div className="relative h-full flex flex-col px-8 py-4">
          {/* Header with back button */}
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="flex items-center justify-between mb-4"
          >
            <Button
              size="sm"
              variant="ghost"
              className="bg-white/10 text-white hover:bg-white/20 transition-all duration-300 backdrop-blur-sm border border-white/20"
              onClick={() => router.back()}
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Go Back
            </Button>

            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="inline-flex items-center gap-2 bg-white/10 border border-white/20 px-4 py-2 rounded-full backdrop-blur-sm"
            >
              <Sparkles className="text-blue-400 w-4 h-4" />
              <span className="text-white font-medium text-sm">
                Complete College Prep Suite
              </span>
            </motion.div>
          </motion.div>

          {/* Main content area - LEFT ALIGNED */}
          <div className="flex-1 flex flex-col items-start text-left">
            {/* Hero section - LEFT ALIGNED */}
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.3 }}
              className="mb-4 text-left"
            >
              <h1 className="text-4xl font-bold text-white mb-2 leading-tight">
                Your All-in-One College Prep{" "}
                <span className="text-white">Sidekick!</span>
              </h1>
              <p className="text-lg text-gray-300 max-w-2xl leading-relaxed">
                Experience the power of AI-driven college preparation with our
                comprehensive suite of tools
              </p>
            </motion.div>

            {/* Feature showcase */}
            <div className="flex-1 w-full max-w-4xl">
              {/* Main feature display */}
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.8, delay: 0.5 }}
                className="relative bg-white/10 backdrop-blur-xl rounded-3xl border border-white/20 p-6 shadow-2xl mb-6 overflow-hidden"
              >
                {/* Glowing progress line at top */}
                <div className="absolute top-0 left-0 right-0 h-1 bg-white/10 overflow-hidden rounded-t-3xl">
                  <div
                    className="h-full bg-gradient-to-r from-blue-400 to-blue-500 shadow-lg shadow-blue-500/50 transition-all duration-75 ease-linear"
                    style={{ width: `${progress}%` }}
                  />
                </div>

                {/* Feature header */}
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-10 h-10 rounded-xl bg-gradient-to-br ${currentSlide.color} flex items-center justify-center`}
                    >
                      {React.createElement(currentSlide.icon, {
                        className: "text-white w-5 h-5",
                      })}
                    </div>
                    <div>
                      <h3 className="text-xl font-bold text-white">
                        {currentSlide.title}
                      </h3>
                      <p className="text-sm text-gray-400">
                        {currentSlide.name}
                      </p>
                    </div>
                  </div>

                  {/* Navigation pills in header - in correct order */}
                  <div className="flex gap-1">
                    {slides.map((slide, index) => (
                      <button
                        key={index}
                        onClick={() => handleSlideClick(index)}
                        className={`w-8 h-8 rounded-full transition-all duration-300 flex items-center justify-center ${
                          activeIndex === index
                            ? "bg-blue-500 scale-110 shadow-lg shadow-blue-500/25"
                            : "bg-white/10 hover:bg-white/20 border border-white/20"
                        }`}
                        title={slide.name}
                      >
                        {React.createElement(slide.icon, {
                          className: `w-4 h-4 ${activeIndex === index ? "text-white" : "text-gray-300"}`,
                        })}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Feature image */}
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeIndex}
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 1.05 }}
                    transition={{ duration: 0.5 }}
                    className="relative rounded-2xl overflow-hidden bg-white/5 mb-4 w-full aspect-video h-auto"
                  >
                    <Image
                      src={currentSlide.image}
                      alt={currentSlide.title}
                      fill
                      priority
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent" />
                  </motion.div>
                </AnimatePresence>

                {/* Feature description */}
                <motion.p
                  key={activeIndex}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, delay: 0.2 }}
                  className="text-gray-300 leading-relaxed mb-4"
                >
                  {currentSlide.description}
                </motion.p>

                {/* Sleek slide indicator */}
                <div className="flex items-center gap-4 mb-4">
                  <div className="flex gap-2 flex-1">
                    {slides.map((slide, index) => (
                      <button
                        key={index}
                        onClick={() => handleSlideClick(index)}
                        className={`h-2 rounded-full transition-all duration-500 relative overflow-hidden ${
                          index === activeIndex
                            ? "flex-1 bg-white/20"
                            : "w-8 bg-white/10 hover:bg-white/15"
                        }`}
                      >
                        {index === activeIndex && (
                          <div
                            className="h-full bg-blue-500 transition-all duration-100 ease-linear"
                            style={{ width: `${progress}%` }}
                          />
                        )}
                        {index < activeIndex && (
                          <div className="h-full w-full bg-blue-500" />
                        )}
                      </button>
                    ))}
                  </div>

                  {/* Slide counter */}
                  <div className="flex items-center gap-2 px-3 py-1 bg-white/10 rounded-full border border-white/20">
                    <span className="text-xs font-medium text-white">
                      {activeIndex + 1}
                    </span>
                    <div className="w-1 h-1 bg-gray-400 rounded-full" />
                    <span className="text-xs text-gray-400">
                      {slides.length}
                    </span>
                  </div>
                </div>
              </motion.div>

              {/* Bottom CTA */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: 0.9 }}
                className="text-left"
              >
                <div className="inline-flex items-center gap-2 bg-gradient-to-r from-blue-500/10 to-purple-500/10 border border-blue-400/20 px-6 py-3 rounded-xl backdrop-blur-sm">
                  <Sparkles className="text-white/80 w-4 h-4" />
                  <span className="text-white/80 font-medium">
                    Join thousands of students already succeeding
                  </span>
                  <ArrowRight className="text-white/80 w-4 h-4" />
                </div>
              </motion.div>
            </div>
          </div>
        </div>
      </div>
    </ScrollArea>
  );
}
