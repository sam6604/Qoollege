'use client'

import { CheckCircle, ChevronRight, XCircle } from "lucide-react"
import { useState } from "react"
import { Card, CardContent } from "../ui/card"
import { Checkbox } from "../ui/checkbox"
import { Label } from "../ui/label"
import { Button } from "../ui/button"
import { useQuery, useMutation } from "@tanstack/react-query";
import { fetchWithAuth } from "@/lib/api";
import { tryCatch } from "@/lib/try-catch";
import { SATQuestion } from "@/types/sat-coach"
import { useRouter } from "next/navigation"

interface SATCoachQnASectionProps {
    selectedGrade: string
}

export default function SATCoachQnASection({ selectedGrade }: SATCoachQnASectionProps) {
    const [selectedAnswers, setSelectedAnswers] = useState<string[]>([])
    const [showExplanation, setShowExplanation] = useState(false)
    const [isSubmitted, setIsSubmitted] = useState(false)
    const router = useRouter()

    const { data: SATQuestions, isLoading: isLoadingQuestions, refetch } = useQuery<SATQuestion>({
        queryKey: ['sat-questions', selectedGrade],
        queryFn: async () => {
            const { data: response, error: fetchError } = await tryCatch(
                fetchWithAuth(
                    `${process.env.NEXT_PUBLIC_API_URL}/api/v1/sat_question/next/?grade=${selectedGrade}`, {
                    method: 'GET'
                })
            );

            if (fetchError) {
                console.error('Fetch error fetching SAT questions:', fetchError);
                throw new Error(fetchError.message || 'Failed to fetch SAT questions');
            }

            if (!response.ok) {
                const errorBody = await tryCatch(response.text());
                const errorMessage = errorBody.data || `HTTP error! status: ${response.status}`;
                console.error('API error fetching SAT questions:', errorMessage);
                throw new Error(errorMessage);
            }

            const { data: result, error: jsonError } = await tryCatch(response.json());

            if (jsonError) {
                console.error('JSON parse error fetching SAT questions:', jsonError);
                throw new Error(jsonError.message || 'Failed to parse SAT questions response');
            }

            return result;
        }
    })

    // const submitAnswerMutation = useMutation({
    //     mutationFn: async () => {
    //         const { data: response, error: fetchError } = await tryCatch(
    //             fetchWithAuth(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/sat-attempt`, {
    //                 method: "POST",
    //                 headers: { "Content-Type": "application/json" },
    //                 body: JSON.stringify({
    //                     question_id: SATQuestions?.id,
    //                     selected_options: Array.from(
    //                         new Set(selectedAnswers.map((answer) =>
    //                             SATQuestions?.options.indexOf(answer)
    //                         ))
    //                     ),
    //                 }),
    //             })
    //         );

    //         if (fetchError) {
    //             console.error("Fetch error submitting answers:", fetchError);
    //             throw new Error(fetchError.message || "Failed to submit answer");
    //         }

    //         if (!response.ok) {
    //             const errorBody = await tryCatch(response.text());
    //             const errorMessage =
    //                 errorBody.data || `HTTP error! status: ${response.status}`;
    //             console.error("API error submitting answer:", errorMessage);
    //             throw new Error(errorMessage);
    //         }

    //         const { data: result, error: jsonError } = await tryCatch(response.json());

    //         if (jsonError) {
    //             console.error("JSON parse error submitting answer:", jsonError);
    //             throw new Error(jsonError.message);
    //         }

    //         return result;
    //     }
    // })

    const handleAnswerChange = (optionId: string, checked: boolean) => {
        if (checked) {
            setSelectedAnswers((prev) => [...prev, optionId])
        } else {
            setSelectedAnswers((prev) => prev.filter((id) => id !== optionId))
        }
    }

    const handleSubmit = async () => {
        if (selectedAnswers.length > 0) {
            setIsSubmitted(true)
            setShowExplanation(true)

            // try {
            //     const result = await submitAnswerMutation.mutateAsync();
            //     console.log("SubmitAnswer:", result);
            // } catch (error) {
            //     console.error("Submission failed:", error);
            // }

            const { data: response, error: fetchError } = await tryCatch(
                fetchWithAuth(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/sat-attempt`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        question_id: SATQuestions?.id,
                        selected_options: Array.from(
                            new Set(selectedAnswers.map((answer) =>
                                SATQuestions?.options.indexOf(answer)
                            ))
                        ),
                    }),
                })
            );

            if (fetchError) {
                console.error("Fetch error submitting answers:", fetchError);
                throw new Error(fetchError.message || "Failed to submit answer");
            }

            if (!response.ok) {
                const errorBody = await tryCatch(response.text());
                const errorMessage =
                    errorBody.data || `HTTP error! status: ${response.status}`;
                console.error("API error submitting answer:", errorMessage);
                throw new Error(errorMessage);
            }

            const { data: result, error: jsonError } = await tryCatch(response.json());

            if (jsonError) {
                console.error("JSON parse error submitting answer:", jsonError);
                throw new Error(jsonError.message);
            }

            return result;

        }
    }

    const handleNextQuestion = async () => {
        setSelectedAnswers([])
        setShowExplanation(false)
        setIsSubmitted(false)
        await refetch()
    }

    const getOptionStyle = (optionId: string) => {
        if (!isSubmitted) {
            return selectedAnswers.includes(optionId) ? "border-blue-500 bg-blue-50" : "border-gray-200 hover:border-gray-300"
        }

        const correctOptionIndices = SATQuestions?.correct_options || []
        const isCorrect =
            SATQuestions && SATQuestions.options.includes(optionId)
                ? correctOptionIndices.includes(SATQuestions.options.indexOf(optionId))
                : false;
        const isSelected = selectedAnswers.includes(optionId)

        if (isCorrect && isSelected) {
            return "border-green-500 bg-green-50" // Correct and selected
        } else if (isCorrect && !isSelected) {
            return "border-green-500 bg-green-50" // Correct but not selected
        } else if (!isCorrect && isSelected) {
            return "border-red-500 bg-red-50" // Incorrect but selected
        }

        return "border-gray-200" // Not selected and not correct
    }
    const getOptionIcon = (optionId: string) => {
        if (!isSubmitted || !SATQuestions) return null;

        const correctOptionIndices = SATQuestions.correct_options || [];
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
    }

    return (
        <Card className="mb-8 shadow-lg border bg-white">
            <CardContent className="space-y-5 mt-3 ">
                <div className="p-3 mt-8 bg-blue-50 rounded-lg border-l-4 border-blue-500">
                    <p className="text-gray-800 leading-relaxed">
                        {/* <span className="font-semibold text-blue-900">PIQ: </span> */}
                        <span className="font-semibold text-md">
                            {SATQuestions?.question_text}
                        </span>
                    </p>
                </div>

                {SATQuestions?.options.map((option) => (
                    <div
                        key={option}
                        className={`relative flex items-center p-3 rounded-lg border-2 transition-all cursor-pointer ${getOptionStyle(option)}`}
                    // onClick={() => !isSubmitted && handleAnswerChange(option, !selectedAnswers.includes(option))}
                    >
                        <Checkbox
                            id={option}
                            checked={selectedAnswers.includes(option)}
                            onCheckedChange={(checked) => !isSubmitted && handleAnswerChange(option, checked as boolean)}
                            disabled={isSubmitted}
                            className="mr-3"
                        />
                        <Label htmlFor={option} className="flex-1 cursor-pointer text-sm">
                            {option}
                        </Label>
                        {getOptionIcon(option)}
                    </div>
                ))}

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
                            disabled={selectedAnswers.length === 0 }
                            className="px-8 py-3 bg-primary"
                        >
                            Submit Answer
                        </Button>
                    ) : (
                        <Button
                            onClick={handleNextQuestion}
                            className="px-8 py-3 bg-black hover:bg-gray-800 flex items-center gap-2"
                        >
                            Next Question
                            <ChevronRight className="w-4 h-4" />
                        </Button>
                    )}
                </div>
            </CardContent>
        </Card >
    )

}