"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { QuestionData, updateQuestionStatus } from "@/lib/actions/admin/questions";
import { Calculator, BookOpen, CheckCircle, Signal, Folder, CheckSquare, ArrowLeft, NotepadText, FileDigit, FileType2, Eye, EyeOff } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { LaTeXRenderer } from "@/components/latex-renderer";
import { DeleteButton } from "@/components/DeleteButton";
import { useState } from "react";
import toast from "react-hot-toast";

interface ParagraphMCQComponentProps {
  question: QuestionData;
}

export function ParagraphMCQComponent({ question }: ParagraphMCQComponentProps) {
  const { content } = question;
  const router = useRouter();
  const [isUpdating, setIsUpdating] = useState(false);

  const getSubjectIcon = (subject: string) => {
    return subject.toLowerCase() === "math" ? Calculator : BookOpen;
  };

  const getDifficultyVariant = (difficulty: string) => {
    switch (difficulty) {
      case "EASY":
        return "default";
      case "MEDIUM":
        return "secondary";
      case "HARD":
        return "destructive";
      default:
        return "outline";
    }
  };

  const getDifficultyClassName = (difficulty: string) => {
    switch (difficulty) {
      case "EASY":
        return "bg-green-100 text-green-800 border-green-200";
      case "MEDIUM":
        return "bg-yellow-100 text-yellow-800 border-yellow-200";
      case "HARD":
        return "bg-red-100 text-red-800 border-red-200";
      default:
        return "";
    }
  };

  const handleToggleStatus = async () => {
    setIsUpdating(true);
    const newStatus = question.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED";
    
    try {
      const result = await updateQuestionStatus(question.id, newStatus);
      
      if (result.success) {
        toast.success(`Question ${newStatus === "PUBLISHED" ? "published" : "unpublished"} successfully`);
        router.refresh();
      } else {
        toast.error(result.error || "Failed to update question status");
      }
    } catch (error) {
      toast.error("An unexpected error occurred");
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <>
      <Button className="mb-3 text-sm" onClick={() => router.back()}>
        <ArrowLeft className="h-4 w-4" />
        Back
      </Button>
      <Card className="w-full">
        <CardHeader className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 flex-wrap">
              <Badge variant="outline" className="flex items-center gap-1 text-xs">
                <NotepadText className="h-3 w-3" />
                Test: {question.testType}
              </Badge>

              <Badge variant="secondary" className="flex items-center gap-1 text-xs">
                {getSubjectIcon(question.subject) === Calculator ? (
                  <Calculator className="h-3 w-3" />
                ) : (
                  <BookOpen className="h-3 w-3" />
                )}
                Subject: {question.subject}
              </Badge>

              <Badge variant={getDifficultyVariant(question.difficulty)} className={`flex items-center gap-1 text-xs ${getDifficultyClassName(question.difficulty)}`}>
                <Signal className="h-3 w-3" />
                Level: {question.difficulty.toLowerCase()}
              </Badge>

              <Badge variant="outline" className="flex items-center gap-1 text-xs">
                <Folder className="h-3 w-3" />
                Category: {question.category || "N/A"}
              </Badge>

              <Badge
                variant={question.status === "PUBLISHED" ? "default" : "secondary"}
                className={`flex items-center gap-1 text-xs ${question.status === "PUBLISHED" ? "bg-blue-600 text-white border-blue-600" : "bg-gray-100 text-gray-800 border-gray-200"}`}
              >
                <CheckSquare className="h-3 w-3" />
                Status: {question.status}
              </Badge>

              <Badge
                variant="default"
                className="flex items-center gap-1 text-xs bg-blue-600 text-white border-blue-600"
              >
                <Calculator className="h-3 w-3" />
                Needs cal: {question.needsCal ? "Yes" : "False"}
              </Badge>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant={question.status === "PUBLISHED" ? "default" : "secondary"}
                size="sm"
                onClick={handleToggleStatus}
                disabled={isUpdating}
                className="rounded-full"
              >
                {question.status === "PUBLISHED" ? (
                  <>
                    <EyeOff className="h-4 w-4 mr-1" />
                    Unpublish
                  </>
                ) : (
                  <>
                    <Eye className="h-4 w-4 mr-1" />
                    Publish
                  </>
                )}
              </Button>
              <DeleteButton id={question.id} itemName="question" />
            </div>
          </div>

          <CardTitle className="text-lg font-medium leading-relaxed">
            <LaTeXRenderer content={content?.question_text || "No question text available"} />
          </CardTitle>
        </CardHeader>

        <CardContent className="space-y-4">
          {/* Paragraph Section */}
          {content?.paragraph && content.paragraph.length > 0 && (
            <div className="space-y-3">
              <div className="text-sm font-medium text-muted-foreground">
                Passage
              </div>
              <div className="p-4 bg-gray-50 border border-gray-200 rounded-lg">
                <div className="space-y-2">
                  {content.paragraph.map((line: string, index: number) => {
                    const isReferenced = content?.line_references?.includes(index + 1);
                    return (
                      <div
                        key={index}
                        className={`text-sm leading-relaxed ${
                          isReferenced ? "bg-yellow-200/60 px-2 py-1 rounded" : ""
                        }`}
                      >
                        <span className="text-muted-foreground mr-2">
                          {index + 1}.
                        </span>
                        <LaTeXRenderer content={line} />
                      </div>
                    );
                  })}
                </div>
                {content?.line_references && content.line_references.length > 0 && (
                  <div className="flex items-center gap-2 text-xs text-muted-foreground mt-2">
                    <div className="w-3 h-3 bg-yellow-200/60 rounded"></div>
                    <span>
                      Highlighted text is referenced in the question
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Question Section */}
          <div>
            <div className="text-sm font-medium text-muted-foreground mb-3">
              Question
            </div>
            <div className="space-y-3">
              {content?.options?.map((option: string, index: number) => {
                const isCorrect = content?.correct_answer?.includes(index);

                return (
                  <div
                    key={index}
                    className={`w-full p-4 rounded-lg border-2 ${
                      isCorrect 
                        ? "bg-green-50 border-green-200 text-green-800" 
                        : "bg-gray-50 border-gray-200"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="font-medium">{String.fromCharCode(65 + index)}.</span>
                      <span className="flex-1">
                        <LaTeXRenderer content={option} />
                      </span>
                      {isCorrect && <CheckCircle className="h-5 w-5 text-green-600" />}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Explanation, Hint, and Line References Section */}
          <div className="mt-6 space-y-3">
            {content?.explanation && (
              <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
                <h4 className="font-medium text-green-800 mb-2">Explanation:</h4>
                <LaTeXRenderer content={content.explanation} className="text-green-700" />
              </div>
            )}

            {content?.hint && (
              <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
                <h4 className="font-medium text-blue-800 mb-2">Hint:</h4>
                <LaTeXRenderer content={content.hint} className="text-blue-700" />
              </div>
            )}

            {question.tags && (
              <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-lg space-y-2">
                {/* Page Number */}
                <div className="flex items-center gap-2">
                  <span className="font-medium text-yellow-800">Page Number:</span>
                  <Badge
                    variant="outline"
                    className="text-sm flex items-center gap-2 text-yellow-800 border-yellow-800"
                  >
                    <FileDigit className="h-3 w-3" />
                    {question.tags?.page_number !== null ? question.tags.page_number : "N/A"}
                  </Badge>
                </div>

                {/* Source PDF */}
                <div className="flex items-center gap-2">
                  <span className="font-medium text-yellow-800">Source PDF:</span>
                  <Badge
                    variant="outline"
                    className="text-sm flex items-center gap-2 text-yellow-800 border-yellow-800"
                  >
                    <FileType2 className="h-3 w-3" />
                    {question.tags?.source_pdf !== null ? (
                      <LaTeXRenderer content={question.tags.source_pdf} />
                    ) : (
                      "N/A"
                    )}
                  </Badge>
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </>
  );
}
