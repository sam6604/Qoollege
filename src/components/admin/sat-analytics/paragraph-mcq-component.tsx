"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { QuestionResponse } from "@/types/sat-analytics"
import { Calculator, Clock, Tag, BookOpen, CheckCircle, GraduationCap, Signal, Folder, CheckSquare, NotepadText, Brain } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useRouter } from "next/navigation"
import { ArrowLeft } from "lucide-react"

interface ParagraphMCQComponentProps {
    question: QuestionResponse
}

export function ParagraphMCQComponent({ question }: ParagraphMCQComponentProps) {
    const { content } = question
    const router = useRouter()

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
                        </div>
                        <div className="flex items-center gap-2">
                            {question.needs_cal && <Calculator className="h-4 w-4 text-muted-foreground" />}
                            <BookOpen className="h-4 w-4 text-muted-foreground" />
                            <Clock className="h-4 w-4 text-muted-foreground" />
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
                        <CardTitle className="text-lg font-medium leading-relaxed mb-4">{content.question_text}</CardTitle>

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
                                            <span className="flex-1">{option}</span>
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
                            <p className="text-green-700">{content.explanation}</p>
                        </div>

                        {content.hint && (
                            <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
                                <h4 className="font-medium text-blue-800 mb-2">Hint:</h4>
                                <p className="text-blue-700">{content.hint}</p>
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

                        {
                            <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
                                {
                                    question.tags.topics.length > 0 && (
                                        <>
                                            <h4 className="font-medium text-yellow-800 mb-2">Tags:</h4>
                                            <div className="flex flex-wrap gap-1">
                                                {question.tags.topics.map((topic, index) => (
                                                    <Badge
                                                        key={index}
                                                        variant="outline"
                                                        className="text-sm flex items-center gap-2 text-yellow-800 border-yellow-800"
                                                    >
                                                        <Tag className="h-3 w-3" />
                                                        {topic}
                                                    </Badge>
                                                ))}
                                            </div>
                                        </>
                                    )

                                }
                                {
                                    question.tags.skills.length > 0 && (
                                        <>
                                            <h4 className="font-medium text-yellow-800 mb-2 mt-5">Skills:</h4>
                                            <div className="flex flex-wrap gap-1">
                                                {question.tags.skills.map((skill, index) => (
                                                    <Badge
                                                        key={index}
                                                        variant="outline"
                                                        className="text-sm flex items-center gap-2 text-yellow-800 border-yellow-800"
                                                    >
                                                        <Brain className="h-3 w-3" />
                                                        {skill}
                                                    </Badge>
                                                ))}
                                            </div>
                                        </>
                                    )
                                }
                            </div>
                        }
                    </div>
                </CardContent>
            </Card>
        </>
    )
}
