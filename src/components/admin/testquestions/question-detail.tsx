import { getQuestionById } from "@/lib/actions/admin/questions";
import { QuestionRenderer } from "./question-renderer";

interface QuestionDetailProps {
  questionId: string;
}

export async function QuestionDetail({ questionId }: QuestionDetailProps) {
  const questionData = await getQuestionById(questionId);

  if (!questionData) {
    return (
      <div className="p-8 text-center">
        <h1 className="text-2xl font-bold text-red-600">Error</h1>
        <p className="text-muted-foreground mt-2">
          Question not found or has been deleted
        </p>
      </div>
    );
  }

  return <QuestionRenderer question={questionData} />;
}
