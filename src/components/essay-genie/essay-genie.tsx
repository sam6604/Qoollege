"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { EssaySelection } from "./essay-selection";
import { QuestionsForm } from "./questions-form";
import { DraftDisplay } from "./draft-display";
import { ThinkingAnimation } from "./thinking-animation";
import { GeneratingAnimation } from "./generating-animation";
import { tryCatch } from "@/lib/try-catch";
import { motion, AnimatePresence } from "framer-motion";

type Step = "selection" | "thinking" | "questions" | "generating" | "drafts";

export default function EssayGenie() {
  const [currentStep, setCurrentStep] = useState<Step>("selection");
  const [selectedEssay, setSelectedEssay] = useState<Essay | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const queryClient = useQueryClient();

  const handleEssaySelect = async (essay: Essay) => {
    setSelectedEssay(essay);
    setCurrentStep("thinking");

    // Simulate API call to get questions
    setTimeout(async () => {
      const { data, error } = await tryCatch(
        new Promise<Question[]>((resolve) => {
          setTimeout(() => {
            resolve(mockQuestions[essay.id] || []);
          }, 2000);
        })
      );

      if (data) {
        setQuestions(data);
        setCurrentStep("questions");
      } else {
        console.error("Error fetching questions:", error);
        // Handle error state
      }
    }, 2000);
  };

  const handleQuestionsSubmit = async (formAnswers: Record<string, string>) => {
    setAnswers(formAnswers);
    setCurrentStep("generating");

    // Simulate API call to generate drafts
    setTimeout(async () => {
      const { data, error } = await tryCatch(
        new Promise<Draft[]>((resolve) => {
          setTimeout(() => {
            resolve(mockDrafts);
          }, 4000);
        })
      );

      if (data) {
        setDrafts(data);
        setCurrentStep("drafts");
      } else {
        console.error("Error generating drafts:", error);
        // Handle error state
      }
    }, 3000);
  };

  const resetProcess = () => {
    setCurrentStep("selection");
    setSelectedEssay(null);
    setQuestions([]);
    setAnswers({});
    setDrafts([]);
  };

  return (
    <div className="bg-white dark:bg-gray-950 rounded-lg shadow-sm border p-6">
      <AnimatePresence mode="wait">
        {currentStep === "selection" && (
          <motion.div
            key="selection"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.3 }}
          >
            <EssaySelection onSelect={handleEssaySelect} />
          </motion.div>
        )}

        {currentStep === "thinking" && (
          <motion.div
            key="thinking"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.3 }}
          >
            <ThinkingAnimation essay={selectedEssay!} />
          </motion.div>
        )}

        {currentStep === "questions" && (
          <motion.div
            key="questions"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.3 }}
          >
            <QuestionsForm
              questions={questions}
              essay={selectedEssay!}
              onSubmit={handleQuestionsSubmit}
              onBack={() => setCurrentStep("selection")}
            />
          </motion.div>
        )}

        {currentStep === "generating" && (
          <motion.div
            key="generating"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.3 }}
          >
            <GeneratingAnimation />
          </motion.div>
        )}

        {currentStep === "drafts" && (
          <motion.div
            key="drafts"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.3 }}
          >
            <DraftDisplay
              drafts={drafts}
              essay={selectedEssay!}
              onStartOver={resetProcess}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// Types
export interface Essay {
  id: string;
  title: string;
  description: string;
  icon: string;
}

export interface Question {
  id: string;
  text: string;
  placeholder?: string;
  required?: boolean;
}

export interface Draft {
  id: string;
  title: string;
  content: string;
}

// Mock Data
export const mockEssays: Essay[] = [
  {
    id: "personal-statement",
    title: "Personal Statement",
    description:
      "Share your story and explain why you're a great fit for the program.",
    icon: "User",
  },
  {
    id: "common-app",
    title: "Common App Essay",
    description:
      "Address one of the Common Application prompts in 650 words or less.",
    icon: "FileText",
  },
  {
    id: "scholarship",
    title: "Scholarship Essay",
    description:
      "Demonstrate why you deserve financial support for your education.",
    icon: "Award",
  },
  {
    id: "statement-of-purpose",
    title: "Statement of Purpose",
    description:
      "Outline your academic and career goals for graduate school applications.",
    icon: "Target",
  },
  {
    id: "diversity-statement",
    title: "Diversity Statement",
    description:
      "Explain how your background and experiences contribute to diversity.",
    icon: "Users",
  },
  {
    id: "why-this-college",
    title: "Why This College",
    description: "Articulate why you're interested in a specific institution.",
    icon: "School",
  },
];

export const mockQuestions: Record<string, Question[]> = {
  "personal-statement": [
    {
      id: "background",
      text: "What aspects of your background or identity would you like to highlight?",
      placeholder:
        "Share details about your cultural background, family, or significant life experiences...",
      required: true,
    },
    {
      id: "challenges",
      text: "What significant challenges have you overcome?",
      placeholder:
        "Describe any obstacles you've faced and how you've grown from them...",
      required: true,
    },
    {
      id: "strengths",
      text: "What are your key strengths and how have you demonstrated them?",
      placeholder:
        "Highlight your unique qualities and provide specific examples...",
      required: true,
    },
    {
      id: "goals",
      text: "What are your academic and career goals?",
      placeholder: "Explain what you hope to achieve and why...",
      required: true,
    },
    {
      id: "program-fit",
      text: "Why is this program a good fit for your goals?",
      placeholder:
        "Describe how this specific program aligns with your aspirations...",
      required: true,
    },
  ],
  "common-app": [
    {
      id: "prompt-choice",
      text: "Which Common App prompt are you addressing?",
      placeholder:
        "Specify which of the seven Common App prompts you're responding to...",
      required: true,
    },
    {
      id: "main-topic",
      text: "What's the main topic or story you want to share?",
      placeholder: "Briefly describe the central focus of your essay...",
      required: true,
    },
    {
      id: "significance",
      text: "Why is this topic significant to you?",
      placeholder:
        "Explain why this topic matters and what it reveals about you...",
      required: true,
    },
    {
      id: "lessons",
      text: "What lessons or insights did you gain from this experience?",
      placeholder:
        "Share how this experience shaped your perspective or values...",
      required: true,
    },
  ],
  // Add questions for other essay types as needed
};

export const mockDrafts: Draft[] = [
  {
    id: "draft-1",
    title: "Draft 1: Emphasizing Personal Growth",
    content: `Growing up in a small town in rural Michigan, I never imagined that my passion for solving puzzles would lead me to pursue a degree in computer science. My journey began when my grandfather, a retired engineer, gifted me a broken radio on my tenth birthday. "Figure out how to fix it," he challenged me with a twinkle in his eye.

That radio became my first real puzzle. For weeks, I disassembled and reassembled it, researching components and testing theories. When I finally heard static crackle through the speaker, I experienced a sense of accomplishment unlike anything before. This moment sparked a curiosity that has guided my academic pursuits ever since.

In high school, I faced significant challenges when my family experienced financial hardship after my father lost his job. I took on part-time work while maintaining my studies, often completing homework during breaks or late at night. Despite these obstacles, I founded our school's first Robotics Club, creating a space where students could explore engineering concepts with limited resources.

Through determination and creative problem-solving, our team built a functioning robot from recycled electronics and competed at the state level. This experience taught me that innovation often emerges from constraint, a principle that continues to guide my approach to complex problems.

My academic journey has been defined by this blend of perseverance and creativity. As I look toward my future at your institution, I am excited to contribute these qualities to your collaborative learning environment while expanding my understanding of computer science and its applications in solving real-world challenges.`,
  },
  {
    id: "draft-2",
    title: "Draft 2: Highlighting Community Impact",
    content: `"We don't have the budget for that," my principal said when I proposed establishing a technology mentorship program at our underresourced high school. This wasn't the first time I'd heard those words, but I was determined to find a solution.

Growing up in a community where many families couldn't afford computers, I recognized that the digital divide was widening the opportunity gap for my peers. This realization came into sharp focus during my sophomore year when I noticed that many classmates were struggling with basic computer literacy, while others couldn't complete digital assignments at home.

Rather than accepting this inequality, I developed a plan to create a peer-to-peer technology mentorship program that would utilize our school's limited resources more effectively. I secured donations of refurbished computers from local businesses, recruited tech-savvy students as volunteer mentors, and created a curriculum that addressed both basic digital literacy and advanced skills like coding.

The program's impact extended beyond improving computer skills. Students who previously felt marginalized found confidence as they mastered new abilities, and mentors discovered the fulfillment of empowering others. When Jasmine, a freshman mentee, told me she was now considering a career in IT—something she'd never thought possible—I understood the true value of creating access to opportunity.

This experience shaped my understanding of how technology can either reinforce or break down barriers, depending on who controls access. As I pursue my education at your institution, I aim to further explore the intersection of technology and social equity, developing solutions that make digital opportunities accessible to all communities.`,
  },
  {
    id: "draft-3",
    title: "Draft 3: Focusing on Academic Passion",
    content: `The first time I encountered differential equations in my advanced calculus class, I was captivated by their elegant description of change over time. What began as an intellectual curiosity quickly evolved into a passionate pursuit as I discovered how these mathematical tools could model everything from population growth to the spread of disease.

My fascination led me to seek opportunities beyond the classroom. I reached out to Dr. Lin, a professor at our local community college, who allowed me to audit her applied mathematics course. Recognizing my enthusiasm, she later invited me to assist with her research modeling the environmental factors affecting algae blooms in our regional lakes.

Working alongside graduate students, I helped collect and analyze water samples, then collaborated on developing a mathematical model that could predict dangerous bloom conditions. When our model successfully forecasted a bloom that prompted preventative measures by local authorities, I witnessed firsthand how abstract mathematical concepts could translate into real-world impact.

This experience solidified my desire to pursue research at the intersection of mathematics and environmental science. I'm particularly drawn to your institution's renowned Computational Science program and the work being done by Dr. Ramirez on climate modeling. The opportunity to contribute to research that addresses urgent environmental challenges while advancing mathematical methods represents my ideal academic environment.

As I continue my education, I aim to develop innovative mathematical approaches to environmental modeling that can inform policy decisions and conservation efforts. By combining rigorous quantitative analysis with a commitment to sustainability, I hope to contribute to solutions for our most pressing ecological challenges.`,
  },
];
