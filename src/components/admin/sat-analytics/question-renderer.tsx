import { QuestionResponse } from "@/types/sat-analytics"
import { MCQComponent } from "./mcq-component"
import { ParagraphMCQComponent } from "./paragraph-mcq-component"

interface QuestionRendererProps {
  question: QuestionResponse
}

export function QuestionRenderer({ question }: QuestionRendererProps) {
  switch (question.content.visual_type) {
    case "mcq":
      return <MCQComponent question={question} />

    case "paragraph_mcq":
      return <ParagraphMCQComponent question={question} />

    default:
      return (
        <div className="p-4 text-center text-muted-foreground">
          Unsupported question type: {question.content.visual_type}
        </div>
      )
  }
}
