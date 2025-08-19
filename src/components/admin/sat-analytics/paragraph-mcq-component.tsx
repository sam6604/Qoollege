"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { QuestionResponse } from "@/types/sat-analytics"
import { Calculator, Clock, Tag, BookOpen, CheckCircle, GraduationCap, Signal, Folder, CheckSquare, NotepadText, Brain, FileDigit, FileType2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useRouter } from "next/navigation"
import { ArrowLeft } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/dialog";
import { useState } from "react"
import toast from "react-hot-toast"
import { useSession } from "next-auth/react"
import { LaTeXRenderer } from "@/components/latex-renderer"

interface ParagraphMCQComponentProps {
    question: QuestionResponse
}

export function ParagraphMCQComponent({ question }: ParagraphMCQComponentProps) {
    const { content } = question
    const router = useRouter()
    const session = useSession()
    const [isDialogOpen, setIsDialogOpen] = useState(false)
    const [loading, setLoading] = useState(false)

    const handleDeleteQuestion = async () => {
        if (!session.data?.backendToken) return
        setLoading(true)

        try {
            const response = await fetch(
                `${process.env.NEXT_PUBLIC_API_URL}/api/v1/questions/${question.id}`,
                {
                    method: "DELETE",
                    headers: {
                        Authorization: `Bearer ${session.data.backendToken}`,
                    },
                }
            )

            if (!response.ok) throw new Error("Failed to delete question")

            router.push('/admin/analytics-dashboard')
            toast.success("Question deleted successfully")
        } catch (error) {
            console.error("Error deleting question:", error)
            toast.error("Failed to delete question")
        } finally {
            setLoading(false)
            setIsDialogOpen(false)
        }
    }

    const getSubjectIcon = (subject: string) => {
        return subject.toLowerCase() === "math" ? Calculator : BookOpen
    }

    const getDifficultyVariant = (difficulty: string) => {
        switch (difficulty) {
            case "easy":
                return "default"
            case "medium":
                return "secondary"
            case "hard":
                return "destructive"
            default:
                return "outline"
        }
    }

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
                            <Badge variant="outline" className="flex items-center gap-1">
                                <NotepadText className="h-3 w-3" />
                                Test: {question.test_type.toUpperCase()}
                            </Badge>

                            <Badge variant="secondary" className="flex items-center gap-1">
                                {getSubjectIcon(question.subject) === Calculator ? (
                                    <Calculator className="h-3 w-3" />
                                ) : (
                                    <BookOpen className="h-3 w-3" />
                                )}
                                Subject: {question.subject}
                            </Badge>

                            <Badge variant={getDifficultyVariant(question.difficulty)} className="flex items-center gap-1">
                                <Signal className="h-3 w-3" />
                                Level: {question.difficulty}
                            </Badge>

                            <Badge variant="outline" className="flex items-center gap-1">
                                <Folder className="h-3 w-3" />
                                Category: {question.category}
                            </Badge>

                            <Badge
                                variant={question.status === "published" ? "default" : "secondary"}
                                className="flex items-center gap-1"
                            >
                                <CheckSquare className="h-3 w-3" />
                                Status: {question.status}
                            </Badge>
                            <Badge
                                variant={question.needs_cal === false ? "default" : "secondary"}
                                className="flex items-center gap-1"
                            >
                                <Calculator className="h-3 w-3" />
                                Needs cal: {question.needs_cal ? "Yes" : "No"}
                            </Badge>
                        </div>
                        <div className="flex items-center gap-2">
                            <Button
                                variant="destructive"
                                disabled={loading}
                                onClick={() => setIsDialogOpen(true)}
                            >
                                {loading ? "Deleting..." : "Delete"}
                            </Button>
                        </div>
                    </div>
                </CardHeader>

                <CardContent className="space-y-6">
                    {/* Passage Section */}
                    {content.paragraph && (
                        <div className="bg-gray-50 p-6 rounded-lg border">
                            <h3 className="font-medium mb-4 flex items-center gap-2">
                                <BookOpen className="h-4 w-4" />
                                Reading Passage
                            </h3>
                            <div className="space-y-2">
                                {content.paragraph.map((line, index) => {
                                    const isReferenced = content.line_references?.includes(index)
                                    return (
                                        <p
                                            key={index}
                                            className={`leading-relaxed ${isReferenced ? "bg-yellow-100 px-2 py-1 rounded border-l-4 border-yellow-400" : ""
                                                }`}
                                        >
                                            <span className="text-gray-400 text-sm mr-3">{index + 1}</span>
                                            {line}
                                        </p>
                                    )
                                })}
                            </div>
                        </div>
                    )}

                    {/* Question Section */}
                    <div>
                        <CardTitle className="text-lg font-medium leading-relaxed mb-4"><LaTeXRenderer content={content.question_text} /></CardTitle>

                        <div className="space-y-3">
                            {content.options.map((option, index) => {
                                const isCorrect = content.correct_answer.includes(index)

                                return (
                                    <div
                                        key={index}
                                        className={`w-full p-4 rounded-lg border-2 ${isCorrect ? "bg-green-50 border-green-200 text-green-800" : "bg-gray-50 border-gray-200"
                                            }`}
                                    >
                                        <div className="flex items-center gap-3">
                                            <span className="font-medium">{String.fromCharCode(65 + index)}.</span>
                                            <span className="flex-1"><LaTeXRenderer content={option} /></span>
                                            {isCorrect && <CheckCircle className="h-5 w-5 text-green-600" />}
                                        </div>
                                    </div>
                                )
                            })}
                        </div>
                    </div>

                    {/* Explanation, Hint, and Line References Section */}
                    <div className="mt-6 space-y-3">
                        <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
                            <h4 className="font-medium text-green-800 mb-2">Explanation:</h4>
                            <LaTeXRenderer content={content.explanation} className="text-green-700" />
                        </div>

                        {content.hint && (
                            <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
                                <h4 className="font-medium text-blue-800 mb-2">Hint:</h4>
                                <LaTeXRenderer content={content.hint} className="text-blue-700" />
                            </div>
                        )}

                        {content.line_references && content.line_references.length > 0 && (
                            <div className="p-4 bg-purple-50 border border-purple-200 rounded-lg">
                                <h4 className="font-medium text-purple-800 mb-2">Referenced Lines:</h4>
                                <p className="text-purple-700">
                                    Lines {content.line_references.map((line) => line + 1).join(", ")} in the passage support this answer.
                                </p>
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
                                        {question.tags.page_number !== null ? question.tags.page_number : "N/A"}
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
                                        {question.tags.source_pdf !== null ? (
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

            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                <DialogContent>
                    <DialogTitle>Confirm Deletion</DialogTitle>
                    <DialogDescription>
                        Are you sure you want to delete this question? This cannot be undone.
                    </DialogDescription>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
                            Cancel
                        </Button>
                        <Button
                            variant="destructive"
                            disabled={loading}
                            onClick={handleDeleteQuestion}
                        >
                            Confirm
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    )
}
