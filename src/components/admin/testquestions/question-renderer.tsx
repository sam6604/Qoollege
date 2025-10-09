import { QuestionData } from "@/lib/actions/admin/questions";
import { MCQComponent } from "./mcq-component";
import { ParagraphMCQComponent } from "./paragraph-mcq-component";

interface QuestionRendererProps {
  question: QuestionData;
}

export function QuestionRenderer({ question }: QuestionRendererProps) {
  const visualType = question.content?.visual_type;

  switch (visualType) {
    case "mcq":
      return <MCQComponent question={question} />;

    case "paragraph_mcq":
      return <ParagraphMCQComponent question={question} />;

    default:
      return (
        <div className="p-4 text-center text-muted-foreground">
          Unsupported question type: {visualType || "unknown"}
        </div>
      );
  }
}
