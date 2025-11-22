"use client";

import { useMemo, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { LaTeXRenderer } from "@/components/latex-renderer";
import { CheckCircle2, XCircle, AlertCircle, Crown, Sparkles, Keyboard } from "lucide-react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { UpgradePopup } from "@/components/ui/upgrade-popup";
import { createPracticeSession } from "@/lib/actions/test-prep";
import { createTest } from "@/lib/actions/test-prep/create-test";
import { getUserTests } from "@/lib/actions/test-prep/get-user-tests";
import { tryCatch } from "@/lib/try-catch";
import type { Subject } from "@/types/test-prep";
import toast from "react-hot-toast";
import InstructionsContent from "./InstructionsContent";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface PracticeResultsProps {
  reviewData: any;
  isPaid?: boolean;
}

export default function PracticeResults({ reviewData, isPaid = false }: PracticeResultsProps) {
  const router = useRouter();
  const [showExplanations, setShowExplanations] = useState<Record<string, boolean>>({});
  const [isUpgradeOpen, setIsUpgradeOpen] = useState(false);
  const [isStartDialogOpen, setIsStartDialogOpen] = useState(false);
  const [selectedSubjects, setSelectedSubjects] = useState<Subject[]>(["ebrw", "math"]);
  const [testMode, setTestMode] = useState<"timed" | "practice">("practice");
  const [isCreating, setIsCreating] = useState(false);
  const [testCount, setTestCount] = useState<number | null>(null);
  const [isLoadingTestCount, setIsLoadingTestCount] = useState(false);

  const freeTestLimit = 3;
  const isFree = !isPaid;
  const hasReachedFreeLimit = isFree && testCount !== null && testCount >= freeTestLimit;
  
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

  // Set default tab based on which category has questions (prioritize incorrect, then correct, then skipped)
  const defaultTab = useMemo(() => {
    if (categorizedQuestions.incorrect.length > 0) return "incorrect";
    if (categorizedQuestions.correct.length > 0) return "correct";
    if (categorizedQuestions.skipped.length > 0) return "skipped";
    return "correct";
  }, [categorizedQuestions]);

  const [activeTab, setActiveTab] = useState<string>(defaultTab);
  
  // Update active tab when defaultTab changes
  useEffect(() => {
    setActiveTab(defaultTab);
  }, [defaultTab]);
  
  const toggleExplanation = (questionId: string) => {
    setShowExplanations(prev => ({
      ...prev,
      [questionId]: !prev[questionId]
    }));
  };

  const toggleSubject = (subject: Subject) => {
    setSelectedSubjects(prev => {
      if (prev.includes(subject)) {
        // Don't allow removing the last subject
        if (prev.length === 1) return prev;
        return prev.filter(s => s !== subject);
      } else {
        return [...prev, subject];
      }
    });
  };

  const handleStartTest = async () => {
    if (selectedSubjects.length === 0) return;

    setIsCreating(true);
    
    if (testMode === "practice") {
      const { data, error } = await tryCatch(createPracticeSession(selectedSubjects));
      setIsCreating(false);
      
      if (error) {
        // Check if error is about ongoing test
        const errorMessage = error instanceof Error ? error.message : String(error);
        if (errorMessage.includes("ongoing")) {
          toast.error(errorMessage + " Go to Test Prep to resume your test.", {
            duration: 6000,
          });
        } else {
          toast.error(
            errorMessage || "Something went wrong while creating practice session. Please try again or contact support."
          );
        }
        return;
      }
      
      if (!data) {
        toast.error("Something went wrong while creating practice session. Please try again or contact support.");
        return;
      }
      
      setIsStartDialogOpen(false);
      router.push(`/test-prep/practice/${data.practiceSessionId}`);
    } else {
      const { data: created, error } = await tryCatch(
        createTest({ subjects: selectedSubjects, test_type: "SAT" })
      );
      setIsCreating(false);
      
      if (error) {
        // Check if error is about ongoing test
        const errorMessage = error instanceof Error ? error.message : String(error);
        if (errorMessage.includes("ongoing")) {
          toast.error(errorMessage + " Go to Test Prep to resume your test.", {
            duration: 6000,
          });
        } else {
          toast.error(
            errorMessage || "Something went wrong while creating test. Please try again or contact support."
          );
        }
        return;
      }
      
      if (!created) {
        toast.error("Something went wrong while creating test. Please try again or contact support.");
        return;
      }
      
      setIsStartDialogOpen(false);
      // Use full page navigation to ensure server loads fresh data
      window.location.href = `/test-prep/${created.id}/test`;
    }
  };

  // Fetch test count on mount for free users
  useEffect(() => {
    if (isFree && testCount === null) {
      setIsLoadingTestCount(true);
      getUserTests({ test_type: "SAT", skip: 0, limit: 10 })
        .then((data: { count: number }) => {
          setTestCount(data.count || 0);
          setIsLoadingTestCount(false);
        })
        .catch(() => {
          setIsLoadingTestCount(false);
        });
    }
  }, [isFree, testCount]);

  const handleStartPracticeClick = async () => {
    // Check if limit is reached (for cases where testCount was already loaded)
    if (hasReachedFreeLimit) {
      setIsUpgradeOpen(true);
      return;
    }

    // For free users, check test count if not loaded yet
    if (isFree && testCount === null) {
      setIsLoadingTestCount(true);
      try {
        const data = await getUserTests({ test_type: "SAT", skip: 0, limit: 10 });
        const count = data.count || 0;
        setTestCount(count);
        setIsLoadingTestCount(false);
        
        // Check if limit is reached
        if (count >= freeTestLimit) {
          setIsUpgradeOpen(true);
          return;
        }
      } catch (error) {
        setIsLoadingTestCount(false);
        // Continue anyway - server will validate
      }
    }

    // No ongoing test, proceed with normal flow
    setIsStartDialogOpen(true);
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
        {/* Upgrade Banner for Free Users */}
        {!isPaid && (
        <Card
          className={`border-blue-200 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/20 dark:to-indigo-950/20 dark:border-blue-800`}
        >
          <CardContent className="p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-start gap-3 flex-1">
                <div className="flex-shrink-0 p-2 rounded-lg bg-blue-100 dark:bg-blue-900/50">
                  <Sparkles className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                </div>
                <div className="flex-1">
                  <h3 className="font-semibold mb-1 text-blue-900 dark:text-blue-100">
                    Unlock More Practice
                  </h3>
                  <p className="text-sm text-blue-700 dark:text-blue-300">
                    Unlock extended practice sessions. Upgrade to accelerate your SAT prep.
                  </p>
                </div>
              </div>
              <Button
                size="sm"
                onClick={() => setIsUpgradeOpen(true)}
                className="bg-slate-900 hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-100 border border-slate-700 flex-shrink-0"
              >
                <Crown className="h-4 w-4 mr-2" />
                Upgrade
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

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
            <TooltipProvider delayDuration={100}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <span>
                    <Button 
                      variant="outline" 
                      onClick={handleStartPracticeClick}
                      disabled={hasReachedFreeLimit || isLoadingTestCount}
                    >
                      Start New Practice
                    </Button>
                  </span>
                </TooltipTrigger>
                {hasReachedFreeLimit && (
                  <TooltipContent>
                    <p>Upgrade to continue</p>
                  </TooltipContent>
                )}
              </Tooltip>
            </TooltipProvider>
          </div>
        </CardContent>
      </Card>

      
      {/* Question Review */}
      <div className="space-y-6">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="correct" className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-green-600" />
              Answered Correctly ({categorizedQuestions.correct.length})
            </TabsTrigger>
            <TabsTrigger value="incorrect" className="flex items-center gap-2">
              <XCircle className="h-4 w-4 text-red-600" />
              Answered Incorrectly ({categorizedQuestions.incorrect.length})
            </TabsTrigger>
            <TabsTrigger value="skipped" className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-yellow-600" />
              Skipped ({categorizedQuestions.skipped.length})
            </TabsTrigger>
          </TabsList>
          
          <TabsContent value="correct" className="space-y-4 mt-4">
            {categorizedQuestions.correct.length > 0 ? (
              categorizedQuestions.correct.map((q, i) => renderQuestion(q, i))
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                No questions answered correctly.
              </div>
            )}
          </TabsContent>
          
          <TabsContent value="incorrect" className="space-y-4 mt-4">
            {categorizedQuestions.incorrect.length > 0 ? (
              categorizedQuestions.incorrect.map((q, i) => renderQuestion(q, i))
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                No questions answered incorrectly.
              </div>
            )}
          </TabsContent>
          
          <TabsContent value="skipped" className="space-y-4 mt-4">
            {categorizedQuestions.skipped.length > 0 ? (
              <>
                <p className="text-sm text-muted-foreground pb-2">
                  These questions were skipped because you revealed the explanation or answer before attempting.
                </p>
                {categorizedQuestions.skipped.map((q, i) => renderQuestion(q, i))}
              </>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                No questions were skipped.
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>

      {/* Start Test Dialog */}
      <Dialog open={isStartDialogOpen} onOpenChange={setIsStartDialogOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle className="text-lg">
              Ready to start your SAT practice?
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
              {/* Test Mode Selection */}
              <div className="space-y-3">
                <div className="text-sm font-medium">Test Mode</div>
                <Tabs value={testMode} onValueChange={(val) => setTestMode(val as "timed" | "practice")} className="w-full">
                  <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="timed" className="text-sm">
                      Timed Test
                    </TabsTrigger>
                    <TabsTrigger value="practice" className="text-sm">
                      Practice test (Untimed)
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>

              {/* Subjects selection */}
              <div className="space-y-3">
                <div className="text-sm font-medium">Choose subjects</div>
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2">
                    <Checkbox
                      id="ebrw"
                      checked={selectedSubjects.includes("ebrw")}
                      onCheckedChange={() => toggleSubject("ebrw")}
                    />
                    <Label htmlFor="ebrw">EBRW</Label>
                  </div>
                  <div className="flex items-center gap-2">
                    <Checkbox
                      id="math"
                      checked={selectedSubjects.includes("math")}
                      onCheckedChange={() => toggleSubject("math")}
                    />
                    <Label htmlFor="math">Math</Label>
                  </div>
                </div>
              </div>

              {/* Instructions and shortcuts */}
              <div className="space-y-3">
                <InstructionsContent testMode={testMode} />
                <div className="rounded-md border p-3">
                  <div className="flex items-center gap-2 text-sm font-medium mb-2">
                    <Keyboard className="h-4 w-4" /> Shortcuts
                  </div>
                  <ul className="text-sm space-y-2">
                    {testMode === "timed" && (
                      <li className="flex items-center justify-between">
                        <span>Previous question</span>
                        <kbd className="px-2 py-0.5 rounded border bg-muted">←</kbd>
                      </li>
                    )}
                    <li className="flex items-center justify-between">
                      <span>Next question</span>
                      <kbd className="px-2 py-0.5 rounded border bg-muted">→</kbd>
                    </li>
                    <li className="flex items-center justify-between">
                      <span>Select option</span>
                      <span className="inline-flex gap-1">
                        {Array.from({ length: 4 }).map((_, i) => (
                          <kbd
                            key={i}
                            className="px-2 py-0.5 rounded border bg-muted"
                          >
                            {i + 1}
                          </kbd>
                        ))}
                      </span>
                    </li>
                    {testMode === "timed" && (
                      <li className="flex items-center justify-between">
                        <span>Flag / Unflag</span>
                        <kbd className="px-2 py-0.5 rounded border bg-muted">F</kbd>
                      </li>
                    )}
                  </ul>
                  <div className="text-xs text-muted-foreground mt-2">
                    {testMode === "timed" ? (
                      <>Your answers save automatically. The timer will auto-submit when it ends.</>
                    ) : (
                      <>Your answers save automatically. Practice at your own pace.</>
                    )}
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="flex gap-2 pt-1">
                <Button
                  onClick={handleStartTest}
                  disabled={selectedSubjects.length === 0 || isCreating}
                >
                  {isCreating
                    ? "Creating..." 
                    : testMode === "practice" 
                      ? "Start Practice" 
                      : "Start Test"}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setIsStartDialogOpen(false)}
                  disabled={isCreating}
                >
                  Cancel
                </Button>
              </div>
            </div>
        </DialogContent>
      </Dialog>

      <UpgradePopup
        isOpen={isUpgradeOpen}
        onClose={() => setIsUpgradeOpen(false)}
      />
    </div>
  );
}

