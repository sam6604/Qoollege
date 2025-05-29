"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
    DialogFooter,
} from "@/components/ui/dialog"
import { Loader2, Plus } from "lucide-react"
import { fetchWithAuth } from "@/lib/api"
import { useRouter } from "next/navigation"
import { useParams } from "next/navigation"
import { Card, CardContent } from "@/components/ui/card"
import { essayPiq } from "@/types/essay-genie"

export default function EssayPIQ() {
    const [open, setOpen] = useState(false)
    const [newQuestion, setNewQuestion] = useState("")
    const [newWordCount, setNewWordCount] = useState(250)
    const [isLoading, setIsLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [essayPiq, setEssayPiq] = useState<essayPiq[]>([])
    const router = useRouter()
    const params = useParams()
    const uniId = params["uni-id"]
    const programId = params["program-id"]
    const [universityName, setUniversityName] = useState("")
    const [programName, setProgramName] = useState("")

    useEffect(() => {
        if (!localStorage.getItem("essay_genie_terms_acceptance")) {
            router.push("/essay-genie")
        }
    }, [router])

    const generatePIQ = async () => {
        setIsLoading(true);
        setError(null);
        try {
            const response = await fetchWithAuth(
                `${process.env.NEXT_PUBLIC_API_URL}/api/v1/essay_genie/piq`,
                {
                    method: 'POST',
                    body: JSON.stringify({
                        university_id: uniId,
                        program_id: programId
                    })
                }
            );

            if (!response.ok) {
                throw new Error('Failed to start essay generation');
            }

            const data = await response.json();

            const essayQuestions = data.piq_objects.map((question: any) => {
                return {
                    id: question.id,
                    universityId: question.university_id,
                    programId: question.program_id,
                    question: question.question,
                    wordLimit: question.word_limit,
                }
            })

            setEssayPiq(essayQuestions);
            setUniversityName(data.university_name)
            setProgramName(data.program_name)
        } catch (err) {
            console.error('Error starting essay generation:', err);
            setError(err instanceof Error ? err.message : 'An error occurred');
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        generatePIQ()
    }, [uniId, programId])


    const createNewPIQ = async () => {
        setOpen(true)
        try {
            const response = await fetchWithAuth(
                `${process.env.NEXT_PUBLIC_API_URL}/api/v1/essay_genie/add_piq`,
                {
                    method: 'POST',
                    body: JSON.stringify({
                        university_id: uniId,
                        program_id: programId,
                        question: newQuestion,
                        word_limit: newWordCount
                    })
                }
            );

            if (!response.ok) {
                throw new Error('Failed to add new PIQ');
            }

            const data = await response.json();

            generatePIQ()
        } catch (error) {
            console.error('Error starting essay generation:', error);
        } finally {
            setOpen(false)
        }
    }

    if (isLoading) {
        return (
            <div className="flex items-center justify-center h-screen">
                <Loader2 className="h-12 w-12 animate-spin text-primary" />
                <span className="ml-2 text-gray-600">Loading...</span>
            </div>
        );
    }

    return (
        <Card>
            <CardContent>
                <main className="container mx-auto py-10">
                    <div className="w-full px-4 mx-auto mb-5 font-semibold text-md flex justify-between">
                        <div>
                            <h1 className="mb-2 text-2xl font-bold">{universityName}</h1>
                            <h2 className="text-sm font-medium">{programName}</h2>
                        </div>
                        <Button onClick={() => router.push(`/essay-genie`)}>Change University/Program</Button>
                    </div>
                    <div className="w-full mx-auto border border-gray-200 rounded-md overflow-hidden">
                        {/* Header row */}
                        <div className="flex items-center justify-between px-6 py-3 border-b border-gray-200 bg-white">
                            <h2 className="text-lg font-medium">Questions</h2>
                            <Button

                                className="font-medium"
                                onClick={() => setOpen(true)}
                            >
                                NEW
                                <Plus />
                            </Button>
                        </div>

                        {/* Question rows */}
                        {
                            isLoading ? (
                                <div className="mt-8 flex justify-center items-center h-64">
                                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                                    <span className="ml-2">Loading PIQ's...</span>
                                </div>
                            ) : (
                                essayPiq.map((piq) => (
                                    <div
                                        key={piq.id}
                                        className="flex items-center justify-between px-6 py-4 border-b border-gray-200 bg-white last:border-b-0"
                                    >
                                        <div className="font-medium max-w-[90%]">{piq.question}</div>
                                        <Button
                                            variant="link"
                                            className="p-0"
                                            onClick={() => router.push(`/essay-genie/piq/${piq.id}`)}
                                        >
                                            select
                                        </Button>
                                    </div>
                                ))
                            )
                        }
                    </div>

                    {/* Centered Dialog */}
                    <Dialog open={open} onOpenChange={setOpen}>
                        <DialogContent className="sm:max-w-[50%]">
                            <DialogHeader>
                                <DialogTitle>Add New Question</DialogTitle>
                                <DialogDescription>Enter the question details below.</DialogDescription>
                            </DialogHeader>
                            <div className="grid gap-4 py-4">
                                <div className="grid gap-2">
                                    <Label htmlFor="question">Question</Label>
                                    <Textarea
                                        id="question"
                                        placeholder="Enter your question here"
                                        value={newQuestion}
                                        onChange={(e) => setNewQuestion(e.target.value)}
                                        className="resize-none"
                                    />
                                </div>
                                <div className="grid gap-2">
                                    <Label htmlFor="wordLimit">Word Limit</Label>
                                    <Input
                                        id="wordLimit"
                                        type="number"
                                        value={newWordCount}
                                        onChange={(e) => setNewWordCount(Number.parseInt(e.target.value) || 0)}
                                        min={1}
                                    />
                                </div>
                            </div>
                            <DialogFooter>
                                <Button onClick={() => createNewPIQ()}>Submit</Button>
                            </DialogFooter>
                        </DialogContent>
                    </Dialog>
                </main>
            </CardContent>
        </Card>
    )
}
