"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { LaTeXRenderer } from "@/components/latex-renderer";
import { CheckCircle2, XCircle, AlertCircle } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { cn } from "@/lib/utils";

interface PracticeResultsProps {
  reviewData: any;
}

export default function PracticeResults({ reviewData }: PracticeResultsProps) {
  const router = useRouter();
  const [showExplanations, setShowExplanations] = useState<Record<string, boolean>>({});
  
  const { 
    totalServed,
    totalAttempted, 
    totalCorrect, 
    totalIncorrect, 
    totalSkipped,
    accuracyPercentage,
    questions,
    subjects,
  } = reviewData;
  
  // Categorize questions
  const categorizedQuestions = useMemo(() => {
    const correct: any[] = [];
    const incorrect: any[] = [];
    const skipped: any[] = [];
    
    questions.forEach((q: any) => {
      if (q.is_skipped) {
        skipped.push(q);
      } else if (q.is_correct === true) {
        correct.push(q);
      } else if (q.is_correct === false) {
        incorrect.push(q);
      }
    });
    
    return { correct, incorrect, skipped };
  }, [questions]);
  
  const toggleExplanation = (questionId: string) => {
    setShowExplanations(prev => ({
      ...prev,
      [questionId]: !prev[questionId]
    }));
  };
  
  const renderQuestion = (q: any, index: number) => {
    const content = q.content;
    const options = content.options || [];
    const correctAnswer = content.correct_answer || [];
    const userAnswer = q.user_answer || [];
    const showExplanation = showExplanations[q.question_id] || false;
    const isCorrect = q.is_correct === true;
    const isIncorrect = q.is_correct === false;
    
    return (
      <Card key={q.question_id}>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="font-semibold">Question {q.question_number}</span>
              <Badge variant="secondary">{q.subject}</Badge>
              {q.difficulty && <Badge variant="outline">{q.difficulty}</Badge>}
            </div>
            {q.is_skipped ? (
              <Badge variant="outline" className="bg-yellow-100 text-black">
                <AlertCircle className="text-black h-3 w-3 mr-1" />
                Skipped
              </Badge>
            ) : isCorrect ? (
              <Badge variant="outline" className="bg-green-50 text-green-700">
                <CheckCircle2 className="h-3 w-3 mr-1" />
                Correct
              </Badge>
            ) : (
              <Badge variant="outline" className="bg-red-50 text-red-700">
                <XCircle className="h-3 w-3 mr-1" />
                Incorrect
              </Badge>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {content.paragraph && (
            <div className="p-4 rounded bg-blue-50/50 border">
              <div className="text-sm font-medium text-muted-foreground mb-2">
                Reading Passage
              </div>
              <LaTeXRenderer 
                content={Array.isArray(content.paragraph) ? content.paragraph.join(" ") : content.paragraph} 
                className="text-sm leading-relaxed"
              />
            </div>
          )}
          
          <div>
            <div className="font-medium mb-2">
              <LaTeXRenderer content={content.question_text || content.question} />
            </div>
            
            <div className="space-y-2">
              {options.map((opt: string, i: number) => {
                const isCorrectOption = correctAnswer.includes(i);
                const isUserAnswerOption = userAnswer.includes(i);
                
                return (
                  <div
                    key={i}
                    className={cn(
                      "flex items-start gap-3 rounded-lg border-2 p-4 transition-all duration-200",
                      // Color coding matching PracticeInterface
                      isCorrectOption && isUserAnswerOption && "border-green-500 bg-green-50 dark:bg-green-950/20",
                      isIncorrect && isUserAnswerOption && !isCorrectOption && "border-red-500 bg-red-50 dark:bg-red-950/20",
                      isCorrectOption && !isUserAnswerOption && "border-green-500 bg-white dark:bg-gray-900",
                      !isCorrectOption && !isUserAnswerOption && "border-border"
                    )}
                  >
                    <span className="flex-shrink-0 w-8 h-8 rounded-full border-2 border-current flex items-center justify-center text-sm font-bold">
                      {String.fromCharCode(65 + i)}
                    </span>
                    <LaTeXRenderer content={opt} className="flex-1 text-sm leading-relaxed" />
                    <div className="flex items-center gap-2 flex-shrink-0">
                      {isCorrectOption && (
                        <CheckCircle2 className="h-5 w-5 text-green-600 dark:text-green-400" />
                      )}
                      {isUserAnswerOption && !isCorrectOption && (
                        <XCircle className="h-5 w-5 text-red-600 dark:text-red-400" />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          
          {content.explanation && (
            <div>
              {!showExplanation ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => toggleExplanation(q.question_id)}
                >
                  Show Explanation
                </Button>
              ) : (
                <div className="p-4 rounded bg-blue-50 border border-blue-200">
                  <div className="text-sm font-medium text-blue-900 mb-1">
                    Explanation
                  </div>
                  <LaTeXRenderer 
                    content={content.explanation} 
                    className="text-sm text-blue-800"
                  />
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    );
  };
  
  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Summary Card */}
      <Card>
        <CardHeader>
          <CardTitle>Practice Session Complete!</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Stats Grid */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            <div className="text-center">
              <div className="text-3xl font-bold text-blue-600">{totalServed}</div>
              <div className="text-sm text-muted-foreground">Total Served</div>
            </div>
            <div className="text-center">
              <div className="text-3xl font-bold text-gray-600">{totalAttempted}</div>
              <div className="text-sm text-muted-foreground">Attempted</div>
            </div>
            <div className="text-center">
              <div className="text-3xl font-bold text-green-600">{totalCorrect}</div>
              <div className="text-sm text-muted-foreground">Correct</div>
            </div>
            <div className="text-center">
              <div className="text-3xl font-bold text-red-600">{totalIncorrect}</div>
              <div className="text-sm text-muted-foreground">Incorrect</div>
            </div>
            <div className="text-center">
              <div className="text-3xl font-bold text-yellow-600">{totalSkipped}</div>
              <div className="text-sm text-muted-foreground">Skipped</div>
            </div>
          </div>
          
          {/* Accuracy */}
          {totalAttempted > 0 && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium">
                  Accuracy (excluding skipped)
                </span>
                <span className="text-2xl font-bold text-primary">
                  {accuracyPercentage}%
                </span>
              </div>
              <Progress value={accuracyPercentage} className="h-3" />
            </div>
          )}
          
          {/* Actions */}
          <div className="flex gap-2">
            <Button onClick={() => router.push("/test-prep")}>
              Back to Tests
            </Button>
            <Button 
              variant="outline" 
              onClick={() => window.location.reload()}
            >
              Start New Practice
            </Button>
          </div>
        </CardContent>
      </Card>
      
      {/* Question Review */}
      <div className="space-y-6">
        <Accordion type="multiple" className="w-full">
          {/* Correct Questions */}
          {categorizedQuestions.correct.length > 0 && (
            <AccordionItem value="correct">
              <AccordionTrigger className="text-xl font-semibold">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-6 w-6 text-green-600" />
                  Answered Correctly ({categorizedQuestions.correct.length})
                </div>
              </AccordionTrigger>
              <AccordionContent>
                <div className="space-y-4 pt-2">
                  {categorizedQuestions.correct.map((q, i) => renderQuestion(q, i))}
                </div>
              </AccordionContent>
            </AccordionItem>
          )}
          
          {/* Incorrect Questions */}
          {categorizedQuestions.incorrect.length > 0 && (
            <AccordionItem value="incorrect">
              <AccordionTrigger className="text-xl font-semibold">
                <div className="flex items-center gap-2">
                  <XCircle className="h-6 w-6 text-red-600" />
                  Answered Incorrectly ({categorizedQuestions.incorrect.length})
                </div>
              </AccordionTrigger>
              <AccordionContent>
                <div className="space-y-4 pt-2">
                  {categorizedQuestions.incorrect.map((q, i) => renderQuestion(q, i))}
                </div>
              </AccordionContent>
            </AccordionItem>
          )}
          
          {/* Skipped Questions */}
          {categorizedQuestions.skipped.length > 0 && (
            <AccordionItem value="skipped">
              <AccordionTrigger className="text-xl font-semibold">
                <div className="flex items-center gap-2">
                  <AlertCircle className="h-6 w-6 text-yellow-600" />
                  Skipped Questions ({categorizedQuestions.skipped.length})
                </div>
              </AccordionTrigger>
              <AccordionContent>
                <div className="space-y-4 pt-2">
                  <p className="text-sm text-muted-foreground pb-2">
                    These questions were skipped because you revealed the explanation or answer before attempting.
                  </p>
                  {categorizedQuestions.skipped.map((q, i) => renderQuestion(q, i))}
                </div>
              </AccordionContent>
            </AccordionItem>
          )}
        </Accordion>
      </div>
    </div>
  );
}

