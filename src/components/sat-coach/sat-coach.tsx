"use client";

import { CheckCircle, ChevronRight, RefreshCw, XCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { Card, CardContent } from "../ui/card";
import { Checkbox } from "../ui/checkbox";
import { Label } from "../ui/label";
import { Button } from "../ui/button";
import { useQuery, useMutation } from "@tanstack/react-query";
import { fetchWithAuth } from "@/lib/api";
import { tryCatch } from "@/lib/try-catch";
import { SATQuestion } from "@/types/sat-coach";
import { useQueryClient } from "@tanstack/react-query";
import { Badge } from "../ui/badge";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";

interface SATCoachQnASectionProps {
    selectedGrade: string;
}

export default function SATCoachQnASection({
    selectedGrade,
}: SATCoachQnASectionProps) {
    const [selectedAnswers, setSelectedAnswers] = useState<string[]>([]);
    const [showExplanation, setShowExplanation] = useState(false);
    const [isSubmitted, setIsSubmitted] = useState(false);
    const [correctOptions, setCorrectOptions] = useState<number[]>([]);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isLoadingNext, setIsLoadingNext] = useState(false);
    const [questionStartTime, setQuestionStartTime] = useState<number | null>(
        null
    );
    const queryClient = useQueryClient();

    const {
        data: SATQuestions,
        isLoading: isLoadingQuestions,
        refetch,
        error: fetchQuestionsError,
    } = useQuery<SATQuestion>({
        queryKey: ["sat-questions", selectedGrade],
        queryFn: async () => {
            const { data: response, error: fetchError } = await tryCatch(
                fetchWithAuth(
                    `${process.env.NEXT_PUBLIC_API_URL}/api/v1/sat_question/next/?grade=${selectedGrade}`,
                    { method: "GET" }
                )
            );

            if (fetchError) {
                throw new Error(fetchError.message || "Failed to fetch SAT questions");
            }

            const { data: parsed, error: jsonError } = await tryCatch(
                response.json()
            );

            if (jsonError) {
                throw new Error(
                    jsonError.message || "Failed to parse SAT questions response"
                );
            }

            if (!response.ok) {
                const errorMessage =
                    parsed?.detail || `HTTP error! status: ${response.status}`;
                throw new Error(errorMessage);
            }

            return parsed;
        },
        refetchOnWindowFocus: false,
        staleTime: Infinity,
        gcTime: Infinity,
        refetchOnMount: false,
        refetchOnReconnect: false,
        refetchInterval: false,
        refetchIntervalInBackground: false,
    });

    useEffect(() => {
        if (SATQuestions) {
            setQuestionStartTime(Date.now());
        }
    }, [SATQuestions]);

    const { mutateAsync: submitAnswerMutation, error: submitAnswerError } =
        useMutation({
            mutationFn: async ({ timeSpent }: { timeSpent: number | null }) => {
                const { data: response, error: fetchError } = await tryCatch(
                    fetchWithAuth(
                        `${process.env.NEXT_PUBLIC_API_URL}/api/v1/sat-attempt/`,
                        {
                            method: "POST",
                            body: JSON.stringify({
                                question_id: SATQuestions?.id,
                                selected_options: Array.from(
                                    new Set(
                                        selectedAnswers.map((answer) =>
                                            SATQuestions?.options.indexOf(answer)
                                        )
                                    )
                                ),
                                time_spent: timeSpent ?? 0,
                            }),
                        }
                    )
                );

                if (fetchError) {
                    throw new Error(fetchError.message || "Failed to submit answer");
                }

                if (!response.ok) {
                    const errorBody = await tryCatch(response.text());
                    const errorMessage =
                        errorBody.data || `HTTP error! status: ${response.status}`;
                    throw new Error(errorMessage);
                }

                const { data: result, error: jsonError } = await tryCatch(
                    response.json()
                );

                if (jsonError) {
                    throw new Error(jsonError.message);
                }

                return result;
            },
        });

    const handleAnswerChange = (optionId: string, checked: boolean) => {
        if (checked) {
            setSelectedAnswers((prev) => [...prev, optionId]);
        } else {
            setSelectedAnswers((prev) => prev.filter((id) => id !== optionId));
        }
    };

    const handleSubmit = async () => {
        if (selectedAnswers.length > 0) {
            const timeSpent = questionStartTime
                ? Math.round((Date.now() - questionStartTime) / 1000)
                : null;
            setShowExplanation(true);
            setIsSubmitting(true);
            try {
                const result = await submitAnswerMutation({ timeSpent });
                setCorrectOptions(result.correct_options || []);
                setIsSubmitted(true);
                queryClient.invalidateQueries({ queryKey: ["userProgress"] });
            } catch (error) {
                console.error(error);
            } finally {
                setIsSubmitting(false);
            }
        }
    };

    const handleNextQuestion = async () => {
        setIsLoadingNext(true);
        setSelectedAnswers([]);
        setShowExplanation(false);
        setIsSubmitted(false);
        setQuestionStartTime(null);
        await refetch();
        setIsLoadingNext(false);
    };

    const getOptionStyle = (optionId: string) => {
        if (!isSubmitted || !SATQuestions) return null;

        if (!isSubmitted) {
            return selectedAnswers.includes(optionId)
                ? "border-blue-500 bg-blue-50"
                : "border-gray-200 hover:border-gray-300";
        }

        const correctOptionIndices = correctOptions || [];
        const optionIndex = SATQuestions?.options.indexOf(optionId);
        const isCorrect = correctOptionIndices.includes(optionIndex);
        const isSelected = selectedAnswers.includes(optionId);

        if (isCorrect && isSelected) {
            return "border-green-500 bg-green-50"; // Correct and selected
        } else if (isCorrect && !isSelected) {
            return "border-green-500 bg-green-50"; // Correct but not selected
        } else if (!isCorrect && isSelected) {
            return "border-red-500 bg-red-50"; // Incorrect but selected
        }

        return "border-gray-200"; // Not selected and not correct
    };

    const getOptionIcon = (optionId: string) => {
        if (!isSubmitted || !SATQuestions) return null;

        const correctOptionIndices = correctOptions || [];
        const optionIndex = SATQuestions.options.indexOf(optionId);

        const isCorrect = correctOptionIndices.includes(optionIndex);
        const isSelected = selectedAnswers.includes(optionId);

        if (isCorrect) {
            return <CheckCircle className="w-5 h-5 text-green-600" />;
        }

        if (!isCorrect && isSelected) {
            return <XCircle className="w-5 h-5 text-red-600" />;
        }

        return null;
    };

    // Handle loading state
    if (isLoadingQuestions || isLoadingNext) {
        return (
            <Card className="mb-8 shadow-lg border bg-white">
                <CardContent className="py-12 px-8">
                    <div className="flex flex-col items-center text-center space-y-4">
                        <div className="relative">
                            <div className="w-12 h-12 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin"></div>
                        </div>

                        <div className="space-y-2">
                            <h3 className="text-lg font-semibold text-gray-700">
                                Loading Questions
                            </h3>
                            <p className="text-sm text-gray-500">
                                Please wait while we fetch your SAT questions...
                            </p>
                        </div>
                    </div>
                </CardContent>
            </Card>
        );
    }

    // Handle no questions error state
    if (fetchQuestionsError) {
        return (
            <Card className={`mb-8 shadow-lg border border-gray-200 bg-gray-50`}>
                <CardContent className="py-12 px-8">
                    <div className="flex flex-col items-center text-center space-y-4">
                        <div className="space-y-2">
                            <h3 className={`text-lg font-semibold`}>
                                Unable to Load Questions
                            </h3>
                            <p className={`text-sm max-w-md`}>
                                We encountered an issue while loading your SAT questions.
                            </p>
                        </div>

                        <div className="mt-3 p-3 bg-white rounded-md border max-w-md">
                            <p className={`text-sm max-w-md`}>
                                {fetchQuestionsError.message}
                            </p>
                        </div>

                        <Button
                            onClick={() => window.location.reload()}
                            variant="outline"
                            className="mt-4 flex items-center gap-2"
                        >
                            <RefreshCw className="w-4 h-4" />
                            Try Again
                        </Button>
                    </div>
                </CardContent>
            </Card>
        );
    }

    // Assuming SATQuestions will be null or undefined if no questions are available based on the API response structure
    if (!SATQuestions) {
        return (
            <Card className={`mb-8 shadow-lg border border-gray-200 bg-gray-50`}>
                <CardContent className="py-12 px-8">
                    <div className="flex flex-col items-center text-center space-y-4">
                        <div className="space-y-2">
                            <h3 className={`text-lg font-semibold`}>
                                No Questions Available
                            </h3>
                            <p className={`text-sm max-w-md`}>
                                There are currently no SAT questions available for your selected
                                grade level. Please check back later or contact support if this
                                issue persists.
                            </p>
                        </div>

                        <div className="mt-3 p-3 bg-white rounded-md border max-w-md">
                            <p className={`text-sm max-w-md`}>{submitAnswerError?.message}</p>
                        </div>

                        <Button
                            onClick={() => window.location.reload()}
                            variant="outline"
                            className="mt-4 flex items-center gap-2"
                        >
                            <RefreshCw className="w-4 h-4" />
                            Try Again
                        </Button>
                    </div>
                </CardContent>
            </Card>
        );
    }

    return (
        <Card className="mb-8 shadow-lg border bg-white">
            <CardContent className="space-y-5 mt-3 ">
                <div className="flex justify-end">
                    <Badge variant="default" className="ml-2">
                        {SATQuestions.difficulty}
                    </Badge>
                </div>
                <div className="p-3 mt-8 bg-blue-50 font-semibold rounded-lg border-l-4 border-blue-500">
                    <Markdown remarkPlugins={[remarkGfm]}>
                        {SATQuestions?.question_text}
                    </Markdown>
                </div>

                {SATQuestions?.options.map((option) => {
                    const optionId = `option-${option}`; // Unique and safe id

                    return (
                        <label
                            key={option}
                            htmlFor={optionId}
                            className={`relative flex items-center p-3 rounded-lg border-2 transition-all cursor-pointer ${getOptionStyle(
                                option
                            )}`}
                        >
                            <Checkbox
                                id={optionId}
                                checked={selectedAnswers.includes(option)}
                                onCheckedChange={(checked) =>
                                    !isSubmitted &&
                                    !isSubmitting &&
                                    handleAnswerChange(option, checked as boolean)
                                }
                                disabled={isSubmitted || isSubmitting}
                                className="mr-3 pointer-events-none" // prevent double focus
                            />
                            <span className="flex-1 text-sm">
                                <Markdown remarkPlugins={[remarkGfm]}>
                                    {option}
                                </Markdown>
                            </span>
                            {getOptionIcon(option)}
                        </label>
                    );
                })}

                {/* {showExplanation && (
                    <div className="mt-8 p-6 bg-blue-50 rounded-lg border border-blue-200">
                        <h3 className="font-semibold text-primary text-blue-900 mb-2">Explanation:</h3>
                        <p className="text-gray-800">The correct answer is highlighted above.</p>
                    </div>
                )} */}

                <div className="mt-8 flex justify-end">
                    {!isSubmitted ? (
                        <Button
                            onClick={handleSubmit}
                            disabled={selectedAnswers.length === 0}
                            className="px-8 py-3 bg-primary"
                        >
                            Submit Answer
                        </Button>
                    ) : (
                        <Button
                            onClick={handleNextQuestion}
                            className="px-8 py-3 bg-primary flex items-center gap-2"
                        >
                            Next Question
                            <ChevronRight className="w-4 h-4" />
                        </Button>
                    )}
                </div>
            </CardContent>
        </Card>
    );
}
