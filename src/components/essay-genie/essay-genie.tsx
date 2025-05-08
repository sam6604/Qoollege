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
import { ConsentScreen } from "./consent-screen"
import { consentScreenConfig } from "@/lib/essay-genie"
import { useRouter } from "next/navigation"

type Step = "consent" | "selection" | "thinking" | "questions" | "generating" | "drafts"
type DraftStatus = "PENDING" | "IN_PROGRESS" | "completed" | "FAILED"
// Updated interface for the API response
interface EssayWithSubmission {
  essay: Essay
  latest_submission: SubmissionInfo | null
}

interface SubmissionInfo {
  id: string
  student_id: string
  essay_id: string
  submitted_at: string
  status: DraftStatus
  updated_at: string | null
}

interface SubmissionDetail {
  submission_id: string
  essay_id: string
  student_id: string
  status: DraftStatus
  submitted_at: string
  updated_at: string | null
}

// Function to fetch essays from the API - updated to use the new endpoint
const fetchEssays = async (): Promise<Essay[]> => {
  try {
    const response = await fetchWithAuth(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/essay/for-me?skip=0&limit=100`, {
      method: "GET",
    })

    if (!response.ok) {
      throw new Error("Failed to fetch essays")
    }

    const data: EssayWithSubmission[] = await response.json()

    // Map the API response to our Essay interface with additional fields
    return data.map((item) => ({
      id: item.essay.id,
      title: item.essay.title,
      description: item.essay.description,
      icon: getDefaultIcon(item.essay.title),
      hasSubmission: !!item.latest_submission,
      submissionId: item.latest_submission?.id || null,
      submissionStatus: item.latest_submission?.status || null,
    }))
  } catch (error) {
    console.error("Error fetching essays:", error)
    throw error
  }
}

// Function to fetch submission details
const fetchSubmissionDetail = async (submissionId: string): Promise<SubmissionDetail> => {
  try {
    const response = await fetchWithAuth(
      `${process.env.NEXT_PUBLIC_API_URL}/api/v1/essay/submissions/${submissionId}/detail`,
      {
        method: "GET",
      },
    )

    if (!response.ok) {
      const errorText = await response.text()
      console.error(`Submission detail fetch error (${response.status}):`, errorText)
      throw new Error("Failed to fetch submission details")
    }

    const data = await response.json()
    console.log("Submission detail fetched successfully:", data)
    return data
  } catch (error) {
    console.error("Error fetching submission detail:", error)
    throw error
  }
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
      placeholder: q.placeholder_text || "Please provide your answer...",
      required: true, // Assuming all questions are required
      response: q.response_text,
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
      title: `Draft ${index + 1}`,
      content: draft.draft_text,
    }))
  } catch (error) {
    console.error("Error fetching drafts:", error)
    throw error
  }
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
  const [currentStep, setCurrentStep] = useState<Step>("consent")
  const [selectedEssay, setSelectedEssay] = useState<Essay | null>(null)
  const [questions, setQuestions] = useState<Question[]>([])
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [drafts, setDrafts] = useState<Draft[]>([])
  const queryClient = useQueryClient()
  const [submissionId, setSubmissionId] = useState<string>("")
  const [draftStatus, setDraftStatus] = useState<DraftStatus>("PENDING")
  const [pollingInterval, setPollingInterval] = useState<NodeJS.Timeout | null>(null)

  const router = useRouter()

  // Check if user has already given consent
  useEffect(() => {
    const hasConsented = localStorage.getItem("essayGenieConsent") === "true"
    if (hasConsented) {
      setCurrentStep("selection")
    }
  }, [])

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
    // Only fetch essays after consent is given
    enabled: currentStep !== "consent",
  })

  const handleConsent = () => {
    // Store consent in localStorage
    localStorage.setItem("essayGenieConsent", "true")
    setCurrentStep("selection")
  }

  const handleDecline = () => {
    // Redirect to home page or another page
    router.push("/")
  }

  const handleEssaySelect = async (essay: Essay) => {
    setSelectedEssay(essay)
    setCurrentStep("thinking")

    try {
      let currentSubmissionId: string

      // Check if the essay already has a submission
      if (essay.hasSubmission && essay.submissionId) {
        // Use the existing submission ID
        currentSubmissionId = essay.submissionId
        console.log("Using existing submission ID:", currentSubmissionId)
      } else {
        // Create a new submission
        currentSubmissionId = await createEssaySubmission(essay.id)
        console.log("Essay submission created successfully with ID:", currentSubmissionId)
      }

      // Set the submission ID
      setSubmissionId(currentSubmissionId)

      // Fetch submission details to check the status
      const submissionDetail = await fetchSubmissionDetail(currentSubmissionId)

      // Check the status and navigate to the appropriate step
      if (submissionDetail.status === "completed") {
        // If status is completed, fetch drafts and go to drafts step
        console.log("Submission is completed, fetching drafts...")
        const fetchedDrafts = await fetchDrafts(currentSubmissionId)
        setDrafts(fetchedDrafts)
        setCurrentStep("drafts")
      } else {
        // If status is IN_PROGRESS or any other status, fetch questions and go to questions step
        console.log("Submission is in progress, fetching questions...")
        const questions = await fetchEssayQuestions(currentSubmissionId)
        setQuestions(questions)
        setCurrentStep("questions")
      }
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

            setCurrentStep("drafts")
          }
          // If status is PENDING or IN_PROGRESS, continue polling
        } catch (error) {
          console.error("Error checking draft status:", error)
          // On error, fall back to mock drafts
          clearInterval(interval)
          setPollingInterval(null)

          setCurrentStep("drafts")
        }
      }, 5000) // Poll every 5 seconds

      setPollingInterval(interval)
    } catch (error) {
      console.error("Error in draft generation process:", error)
      // Fall back to mock drafts
      setTimeout(() => {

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
        {currentStep === "consent" && (
          <motion.div
            key="consent"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.3 }}
          >
            <ConsentScreen
              title={consentScreenConfig.title}
              description={consentScreenConfig.description}
              consentItems={consentScreenConfig.consentItems}
              primaryButtonText={consentScreenConfig.primaryButtonText}
              secondaryButtonText={consentScreenConfig.secondaryButtonText}
              onConsent={handleConsent}
              onDecline={handleDecline}
            />
          </motion.div>
        )}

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
  hasSubmission?: boolean
  submissionId?: string | null
  submissionStatus?: DraftStatus | null
}

export interface Question {
  id: string
  text: string
  placeholder?: string
  required?: boolean
  response?: string | null
}

export interface Draft {
  id: string
  title: string
  content: string
}