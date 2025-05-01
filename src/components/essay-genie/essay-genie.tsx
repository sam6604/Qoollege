"use client"

import { useState, useEffect } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { EssaySelection } from "./essay-selection"
import { QuestionsForm } from "./questions-form"
import { DraftDisplay } from "./draft-display"
import { ThinkingAnimation } from "./thinking-animation"
import { GeneratingAnimation } from "./generating-animation"
import { tryCatch } from "@/lib/try-catch"
import { motion, AnimatePresence } from "framer-motion"
import { fetchWithAuth } from "@/lib/api"

type Step = "selection" | "thinking" | "questions" | "generating" | "drafts"
type DraftStatus = "PENDING" | "IN_PROGRESS" | "completed" | "FAILED"
// Function to fetch essays from the API
const fetchEssays = async (): Promise<Essay[]> => {
  const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/essay?skip=0&limit=100`)
  if (!response.ok) {
    throw new Error("Failed to fetch essays")
  }
  const data = await response.json()

  // Add default icons based on essay title
  return data.map((essay: Essay) => ({
    ...essay,
    icon: getDefaultIcon(essay.title),
  }))
}

// Helper function to assign default icons based on essay title
const getDefaultIcon = (title: string): string => {
  if (title.includes("Personal Statement")) return "User"
  if (title.includes("Common App")) return "FileText"
  if (title.includes("Scholarship")) return "Award"
  if (title.includes("Statement of Purpose")) return "Target"
  if (title.includes("Diversity")) return "Users"
  if (title.includes("Why This College")) return "School"
  return "FileText" // Default icon
}

// Function to fetch essay questions by submission ID
const fetchEssayQuestions = async (submissionId: string): Promise<Question[]> => {
  try {
    const response = await fetchWithAuth(
      `${process.env.NEXT_PUBLIC_API_URL}/api/v1/essay/submissions/${submissionId}/questions-responses`,
      {
        method: "GET",
      },
    )

    if (!response.ok) {
      const errorText = await response.text()
      console.error(`Questions fetch error (${response.status}):`, errorText)
      throw new Error("Failed to fetch essay questions")
    }

    const data = await response.json()
    console.log("Questions fetched successfully:", data.length)

    // Map the API response to our Question interface
    return data.map((q: any) => ({
      id: q.question_id,
      text: q.question_text,
      required: true, // Assuming all questions are required
      placeholder: "Please provide your answer...",
    }))
  } catch (error) {
    console.error("Error fetching essay questions:", error)
    throw error
  }
}

// Function to save a question response
const saveQuestionResponse = async (
  submissionId: string,
  questionId: string,
  responseText: string,
): Promise<boolean> => {
  try {
    const response = await fetchWithAuth(
      `${process.env.NEXT_PUBLIC_API_URL}/api/v1/essay/submissions/${submissionId}/responses`,
      {
        method: "POST",
        body: JSON.stringify({
          question_id: questionId,
          response_text: responseText,
        }),
      },
    )

    if (!response.ok) {
      const errorText = await response.text()
      console.error(`Response save error (${response.status}):`, errorText)
      throw new Error("Failed to save question response")
    }

    const data = await response.json()
    console.log("Response saved successfully:", data)
    return true
  } catch (error) {
    console.error("Error saving question response:", error)
    return false
  }
}

// Function to request draft generation
const requestDraftGeneration = async (submissionId: string): Promise<boolean> => {
  try {
    
    const response = await fetchWithAuth(
      `${process.env.NEXT_PUBLIC_API_URL}/api/v1/essay/submissions/${submissionId}/request_drafts`,
      {
        method: "POST",
      },
    )

    if (!response.ok) {
      const errorText = await response.text()
      console.error(`Draft generation request error (${response.status}):`, errorText)
      throw new Error("Failed to request draft generation")
    }

    const data = await response.json()
    console.log("Draft generation requested successfully:", data)
    return true
  } catch (error) {
    console.error("Error requesting draft generation:", error)
    return false
  }
}

// Function to check draft status
const checkDraftStatus = async (submissionId: string): Promise<DraftStatus> => {
  try {
  
    const response = await fetchWithAuth(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/essay/submissions/${submissionId}/status`, {
      method: "GET",
    })

    if (!response.ok) {
      const errorText = await response.text()
      console.error(`Draft status check error (${response.status}):`, errorText)
      throw new Error("Failed to check draft status")
    }

    const data = await response.json()
    console.log("Draft status checked successfully:", data)
    return data.status as DraftStatus
  } catch (error) {
    console.error("Error checking draft status:", error)
    return "FAILED"
  }
}

// Function to fetch drafts
const fetchDrafts = async (submissionId: string): Promise<Draft[]> => {
  try {
    const response = await fetchWithAuth(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/essay/submissions/${submissionId}/drafts`, {
      method: "GET",
    })

    if (!response.ok) {
      const errorText = await response.text()
      console.error(`Drafts fetch error (${response.status}):`, errorText)
      throw new Error("Failed to fetch drafts")
    }

    const data = await response.json()
    console.log("Drafts fetched successfully:", data)

    // Map the API response to our Draft interface
    return data.map((draft: any, index: number) => ({
      id: draft.id,
      title: `Draft ${index + 1}: ${getDefaultDraftTitle(index)}`,
      content: draft.draft_text,
    }))
  } catch (error) {
    console.error("Error fetching drafts:", error)
    throw error
  }
}

// Helper function to get default draft titles
const getDefaultDraftTitle = (index: number): string => {
  const titles = ["Emphasizing Personal Growth", "Highlighting Community Impact", "Focusing on Academic Passion"]
  return titles[index % titles.length]
}

// Function to create an essay submission
const createEssaySubmission = async (essayId: string): Promise<string> => {
  try {
    // Create a direct fetch request to have full control over the request
    const response = await fetchWithAuth(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/essay/submissions`, {
      method: "POST",
      body: JSON.stringify({
        essay_id: essayId,
      }),
    })

    if (!response.ok) {
      const errorText = await response.text()
      console.error(`Submission error (${response.status}):`, errorText)
      throw new Error(`Failed to create essay submission: ${response.status}`)
    }

    const data = await response.json()
    console.log("Submission created successfully:", data)

    // Store submission ID in localStorage
    localStorage.setItem("essaySubmissionId", data.submission_id)

    return data.submission_id
  } catch (error) {
    console.error("Essay submission error:", error)
    throw error
  }
}

export default function EssayGenie() {
  const [currentStep, setCurrentStep] = useState<Step>("selection")
  const [selectedEssay, setSelectedEssay] = useState<Essay | null>(null)
  const [questions, setQuestions] = useState<Question[]>([])
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [drafts, setDrafts] = useState<Draft[]>([])
  const queryClient = useQueryClient()
  const [submissionId, setSubmissionId] = useState<string>("")
  const [draftStatus, setDraftStatus] = useState<DraftStatus>("PENDING")
  const [pollingInterval, setPollingInterval] = useState<NodeJS.Timeout | null>(null)

  // Effect to handle polling for draft status
  useEffect(() => {
    // Clean up polling interval when component unmounts
    return () => {
      if (pollingInterval) {
        clearInterval(pollingInterval)
      }
    }
  }, [pollingInterval])
  // Fetch essays using React Query
  const {
    data: essays,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["essays"],
    queryFn: fetchEssays,
  })

  const handleEssaySelect = async (essay: Essay) => {
    setSelectedEssay(essay)
    setCurrentStep("thinking")

    try {
      // Create a submission and store the ID
      const submissionId = await createEssaySubmission(essay.id)
      setSubmissionId(submissionId)
      console.log("Essay submission created successfully with ID:", submissionId)

      // Fetch questions for the selected essay using the submission ID
      const questions = await fetchEssayQuestions(submissionId)
      setQuestions(questions)
      setCurrentStep("questions")
    } catch (error) {
      console.error("Error in essay selection process:", error)
      // Return to selection if everything fails
      setCurrentStep("selection")
    }
  }

  // Inside the EssayGenie component, add this function above the return statement
  const saveAnswer = async (questionId: string, answer: string) => {
    if (submissionId) {
      try {
        await saveQuestionResponse(submissionId, questionId, answer)
      } catch (error) {
        console.error("Failed to save answer:", error)
      }
    } else {
      console.error("No submission ID available, cannot save answer")
    }
  }

  const handleQuestionsSubmit = async (formAnswers: Record<string, string>) => {
    setAnswers(formAnswers)
    setCurrentStep("generating")

    try {
      // Request draft generation
      if (!submissionId) {
        throw new Error("No submission ID available")
      }

      const success = await requestDraftGeneration(submissionId)
      if (!success) {
        throw new Error("Failed to request draft generation")
      }

      // Set up polling to check draft status
      const interval = setInterval(async () => {
        try {
          const status = await checkDraftStatus(submissionId)
          setDraftStatus(status)

          if (status === "completed") {
            // Clear the polling interval
            clearInterval(interval)
            setPollingInterval(null)

            // Fetch the drafts
            const fetchedDrafts = await fetchDrafts(submissionId)
            setDrafts(fetchedDrafts)
            setCurrentStep("drafts")
          } else if (status === "FAILED") {
            // Clear the polling interval
            clearInterval(interval)
            setPollingInterval(null)

            // Handle failure - for now, fall back to mock drafts
            console.error("Draft generation failed, using mock drafts")
            setDrafts(mockDrafts)
            setCurrentStep("drafts")
          }
          // If status is PENDING or IN_PROGRESS, continue polling
        } catch (error) {
          console.error("Error checking draft status:", error)
          // On error, fall back to mock drafts
          clearInterval(interval)
          setPollingInterval(null)
          setDrafts(mockDrafts)
          setCurrentStep("drafts")
        }
      }, 5000) // Poll every 5 seconds

      setPollingInterval(interval)
    } catch (error) {
      console.error("Error in draft generation process:", error)
      // Fall back to mock drafts
      setTimeout(() => {
        setDrafts(mockDrafts)
        setCurrentStep("drafts")
      }, 3000)
    }
  }

  const resetProcess = () => {
    // Clear polling interval if it exists
    if (pollingInterval) {
      clearInterval(pollingInterval)
      setPollingInterval(null)
    }

    setCurrentStep("selection")
    setSelectedEssay(null)
    setQuestions([])
    setAnswers({})
    setDrafts([])
    setSubmissionId("")
    setDraftStatus("PENDING")
  }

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
            <EssaySelection onSelect={handleEssaySelect} essays={essays} isLoading={isLoading} error={error} />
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
              onAnswerChange={saveAnswer}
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
            <DraftDisplay drafts={drafts} essay={selectedEssay!} onStartOver={resetProcess} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

// Types
export interface Essay {
  id: string
  title: string
  description: string
  icon?: string
}

export interface Question {
  id: string
  text: string
  placeholder?: string
  required?: boolean
}

export interface Draft {
  id: string
  title: string
  content: string
}

// Mock drafts data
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
]
