"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { ArrowLeft, Send } from "lucide-react"
import type { Essay, Question } from "./essay-genie"
import { Progress } from "@/components/ui/progress"
import { motion, AnimatePresence } from "framer-motion"
import { QuestionsAnimation } from "./questions-animation"
import { Alert, AlertDescription } from "@/components/ui/alert"

interface QuestionsFormProps {
  questions: Question[]
  essay: Essay
  onSubmit: (answers: Record<string, string>) => void
  onBack: () => void
  onAnswerChange?: (questionId: string, answer: string) => Promise<void>
}

export function QuestionsForm({ questions, essay, onSubmit, onBack, onAnswerChange}: QuestionsFormProps) {
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0)
  const [answers, setAnswers] = useState<Record<string, string>>(() => {
    // Initialize answers with any existing responses
    const initialAnswers: Record<string, string> = {}
    questions.forEach((question) => {
      if (question.response) {
        initialAnswers[question.id] = question.response
      }
    })
    return initialAnswers
  })
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Safety check: if questions array is empty, show an error
  if (!questions || questions.length === 0) {
    return (
      <div className="max-w-2xl mx-auto">
        <QuestionsAnimation essay={essay} />
        <Alert>
          <AlertDescription>
            No questions available for this essay type. Please go back and select a different essay.
          </AlertDescription>
        </Alert>
        <div className="mt-4">
          <Button onClick={onBack}>Back to Essays</Button>
        </div>
      </div>
    )
  }

  const currentQuestion = questions[currentQuestionIndex]
  const progress = ((currentQuestionIndex + 1) / questions.length) * 100

  const handleNext = () => {
     // Save the current answer when moving to the next question or submitting
     const currentAnswer = answers[currentQuestion.id]
     if (currentAnswer && onAnswerChange) {
       onAnswerChange(currentQuestion.id, currentAnswer).catch((error) => {
         console.error("Failed to save answer when moving to next question:", error)
       })
     }
    if (currentQuestionIndex < questions.length - 1) {
      setCurrentQuestionIndex(currentQuestionIndex + 1)
    } else {
      setIsSubmitting(true)
      onSubmit(answers)
    }
  }

  const handlePrevious = () => {
    if (currentQuestionIndex > 0) {
      setCurrentQuestionIndex(currentQuestionIndex - 1)
    } else {
      onBack()
    }
  }

  const updateAnswer = (value: string) => {
    setAnswers({
      ...answers,
      [currentQuestion.id]: value,
    })
  }

  const isNextDisabled = () => {
    if (!currentQuestion.required) return false
    return !answers[currentQuestion.id] || answers[currentQuestion.id].trim() === ""
  }

  return (
    <div className="max-w-2xl mx-auto">
      <QuestionsAnimation essay={essay} />

      <div className="mb-8">
        <h2 className="text-2xl font-bold mb-2">{essay.title}</h2>
        <p className="text-muted-foreground mb-4">
          Answer these questions to help us create your personalized essay drafts.
        </p>
        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span>
              Question {currentQuestionIndex + 1} of {questions.length}
            </span>
            <span>{Math.round(progress)}% complete</span>
          </div>
          <Progress value={progress} className="h-2" />
        </div>
      </div>

      <div className="space-y-6">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentQuestion.id}
            className="space-y-4"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.3 }}
          >
            <h3 className="text-lg font-medium">{currentQuestion.text}</h3>
            <Textarea
              placeholder={currentQuestion.placeholder}
              value={answers[currentQuestion.id] || ""}
              onChange={(e) => updateAnswer(e.target.value)}
              className="min-h-[150px]"
              required={currentQuestion.required}
            />
          </motion.div>
        </AnimatePresence>

        <div className="flex justify-between pt-4">
          <Button variant="outline" onClick={handlePrevious} className="flex items-center gap-2">
            <ArrowLeft className="h-4 w-4" />
            {currentQuestionIndex === 0 ? "Back to Essays" : "Previous"}
          </Button>

          <Button onClick={handleNext} disabled={isNextDisabled() || isSubmitting} className="flex items-center gap-2">
            {currentQuestionIndex === questions.length - 1 ? (
              <>
                {isSubmitting ? "Submitting..." : "Submit"}
                <Send className="h-4 w-4" />
              </>
            ) : (
              "Next"
            )}
          </Button>
        </div>
      </div>
    </div>
  )
}
