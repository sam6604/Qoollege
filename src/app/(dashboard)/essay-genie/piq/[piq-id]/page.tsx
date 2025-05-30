"use client"

import { useState, useEffect } from "react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { useParams, useRouter } from "next/navigation"
import { fetchWithAuth } from "@/lib/api"
import { Loader2 } from "lucide-react"
import toast from "react-hot-toast"
import { useQuery } from "@tanstack/react-query"
import { Ucqs, PiqDetails, PiqDrafts } from "@/types/essay-genie"
import Markdown from "react-markdown"
import remarkGfm from 'remark-gfm';
import Image from "next/image"

export default function EssayGenerator() {
    const [answers, setAnswers] = useState(["", "", ""])
    const [activeTab, setActiveTab] = useState("draft-0")
    const [isGenerateEnabled, setIsGenerateEnabled] = useState(false)
    const params = useParams()
    const piqId = params["piq-id"]
    const [drafts, setDrafts] = useState<PiqDrafts[]>([])
    const [isLoading, setIsLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [initialAnswers, setInitialAnswers] = useState<string[]>([])
    const router = useRouter()

    useEffect(() => {
        if (!localStorage.getItem("essay_genie_terms_acceptance")) {
            router.push("/essay-genie")
        }
    }, [router]);

    const { data: piqDetails, isLoading: isPiqLoading } = useQuery<PiqDetails>({
        queryKey: ['piqDetails', piqId],
        queryFn: async () => {
            if (!piqId) return;
            const response = await fetchWithAuth(
                `${process.env.NEXT_PUBLIC_API_URL}/api/v1/essay_genie/generate_ucq`,
                {
                    method: 'POST',
                    body: JSON.stringify({ piq_id: piqId })
                }
            );

            if (!response.ok) {
                throw new Error('Failed to fetch PIQ details');
            }

            const data = await response.json();
            return data;
        }
    });

    // Handle the data when it changes
    useEffect(() => {
        if (piqDetails?.ucqs) {
            const initialAnswers = piqDetails.ucqs.map((ucq: Ucqs) => ucq.answer || '');
            setAnswers(initialAnswers);
            setInitialAnswers(initialAnswers);
            if (piqDetails.piq_drafts && Array.isArray(piqDetails.piq_drafts)) {
                const draftContents = piqDetails.piq_drafts.map((d) => ({ ...d, content: d.content }));
                setDrafts(draftContents as PiqDrafts[]);
            } else {
                setDrafts([]);
            }
        }
    }, [piqDetails]);

    // // Handle errors
    useEffect(() => {
        if (!isPiqLoading && !piqDetails) {
            toast.error('Failed to fetch PIQ details. Please try again.');
        }
    }, [isPiqLoading, piqDetails]);

    const mainPiqQuestion = piqDetails?.main_piq_question
    const subQuestions = piqDetails?.ucqs

    // Ensure answers state size matches subQuestions when piqDetails loads
    useEffect(() => {
        if (subQuestions && answers.length !== subQuestions.length) {
            setAnswers(Array(subQuestions.length).fill(''));
        }
    }, [subQuestions, answers.length]);

    // Check if all questions have answers to enable the Generate button
    useEffect(() => {
        const allQuestionsAnswered = subQuestions ? answers.every((a) => a.trim().length > 0) : false;
        const hasChanged = answers.some((a, i) => a.trim() !== (initialAnswers[i]?.trim() || ''));
        setIsGenerateEnabled(allQuestionsAnswered && hasChanged);
    }, [answers, subQuestions, initialAnswers])

    // Handle answer changes
    const handleAnswerChange = (index: number, value: string) => {
        const newAnswers = [...answers]
        newAnswers[index] = value
        setAnswers(newAnswers)
    }

    const handleGenerate = async () => {
        if (!piqDetails || !subQuestions) {
            console.error("PIQ details or sub questions not loaded yet.");
            toast.error("Error: PIQ details not loaded.");
            return;
        }
        // Create the array of answer objects in the format the API expects
        const formattedAnswers = subQuestions.map((question: Ucqs, index: number) => ({
            question_id: question.id,
            answer: answers[index]
        }));

        setIsLoading(true);
        setError(null);

        try {
            const response = await fetchWithAuth(
                `${process.env.NEXT_PUBLIC_API_URL}/api/v1/essay_genie/submit_answers_and_generate_drafts`,
                {
                    method: 'POST',
                    body: JSON.stringify({
                        submission_id: piqDetails.submission_id,
                        answers: formattedAnswers
                    })
                }
            );

            const result = await response.json();

            // Set the generated drafts state
            if (result && Array.isArray(result.drafts)) {
                setDrafts(result.drafts);
                setActiveTab("draft-0");

                // Show success toast with the message from the response
                if (result.message) {
                    toast.success(result.message);
                } else {
                    toast.success("Drafts generated successfully!");
                }

            } else {
                const unexpectedError = "Unexpected response format for drafts.";
                setError(unexpectedError);
                toast.error(unexpectedError);
            }
        } catch (error: unknown) {
            console.error('Error generating essay:', error);
            toast.error('Failed to generate essay. Please try again later.');
        } finally {
            setIsLoading(false);
        }
    };


    const markdownText = "## Draft 1: Focused Narrative\n\nMy biggest challenge came when I decided to build a home automation system on a tight $18,000 budget. I was driven by my interest in computer engineering, but this constraint was a huge hurdle. I couldn't just buy expensive parts; I had to be resourceful. I spent weeks researching microcontrollers, sensors, and communication protocols, always comparing costs and performance. I learned to troubleshoot circuit diagrams, a skill completely new to me. I wrote efficient code for ESP32 boards, figuring out how to make them do what I needed. \n\nThen came the hands-on work. I salvaged components from old electronics, carefully repurposing relays and wires. It was slow, painstaking work, but every successful connection was a victory. I joined an online community focused on budget automation, where I could ask questions and get help. This helped me understand new concepts. The positive outcome was a fully functional, open-source system. The system was able to control lighting, temperature, and security. This experience showed me the power of perseverance and the satisfaction of creating something from nothing. It taught me to be resourceful, to break down complex problems, and to never give up when faced with a challenge."

    return (
        <>
            {
                isPiqLoading && !piqDetails ? (
                    <div className="flex items-center justify-center h-screen">
                        <Loader2 className="h-12 w-12 animate-spin text-primary" />
                        <span className="ml-2 text-gray-600">Loading...</span>
                    </div>
                ) : (
                    <div className="container mx-auto pt-7">
                        <div className="flex flex-col md:flex-row gap-8">
                            {/* Left side - Questions */}
                            <div className="w-full md:w-1/2 flex flex-col p-6 py-0 bg-white border-r border-gray-100">
                                {/* Main PIQ Question */}
                                <div className="mb-5">
                                    <p className="text-base leading-relaxed text-gray-800 border-b border-gray-100 pb-3">
                                        <span className="font-semibold text-gray-900">PIQ: </span>
                                        {mainPiqQuestion}
                                    </p>
                                </div>

                                {/* Scrollable questions area */}
                                <div className="flex-1">
                                    {isLoading && !subQuestions && !error ? (
                                        <div className="flex justify-center items-center h-full">
                                            <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
                                            <span className="ml-2 text-gray-600">Loading questions...</span>
                                        </div>
                                    ) : error && !subQuestions ? (
                                        <div className="text-red-500 p-6">Error loading questions: {error}</div>
                                    ) : (
                                        <ScrollArea className="h-[440px]">
                                            <div className="pr-4 space-y-6">
                                                {subQuestions?.map((question: Ucqs, index: number) => (
                                                    <div key={question.id} className="space-y-3">
                                                        <h3 className="font-medium text-base text-gray-800 leading-relaxed">
                                                            <span className="text-gray-900 font-semibold">{`${index + 1}) `}</span>
                                                            {question.question}
                                                        </h3>
                                                        <Textarea
                                                            placeholder="Type your answer here..."
                                                            value={answers[index] || ''} // Use || '' to handle potential undefined
                                                            onChange={(e) => handleAnswerChange(index, e.target.value)}
                                                            className="min-h-[120px] w-[99%] ml-1 resize-none border-gray-200  text-gray-700 placeholder:text-gray-400"
                                                        />
                                                    </div>
                                                ))}
                                            </div>
                                        </ScrollArea>
                                    )}
                                </div>

                                {/* Generate button - fixed at bottom */}
                                <div className="flex justify-end pt-6 mt-4 border-t border-gray-100">
                                    <Button
                                        onClick={() => handleGenerate()}
                                        disabled={!isGenerateEnabled || isPiqLoading} // Disable button while loading
                                        className="bg-primary text-white px-8 py-2 rounded-full font-medium transition-colors duration-200 disabled:bg-gray-300 disabled:cursor-not-allowed"
                                    >
                                        {isPiqLoading ? <Loader2 className="h-5 w-5 animate-spin mr-2" /> : null}
                                        Generate
                                    </Button>
                                </div>
                            </div>

                            {/* Right side - Drafts */}
                            <div className="w-full md:w-1/2 h-[620px]">
                                <Tabs defaultValue="draft-0" value={activeTab} onValueChange={setActiveTab} className="h-full flex flex-col">
                                    <TabsList className="grid grid-cols-3 mb-2">
                                        {/* Map over drafts or a placeholder array to create tabs */}
                                        {[...Array(Math.max(3, drafts.length))].map((_, index) => (
                                            <TabsTrigger key={`draft-tab-${index}`} value={`draft-${index}`}>
                                                Draft {index + 1}
                                            </TabsTrigger>
                                        ))}
                                    </TabsList>
                                    <ScrollArea className="rounded-md h-[600px]">
                                        {isLoading && drafts.length === 0 ? (
                                            <div className="flex justify-center items-center h-full">
                                                <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
                                                <span className="ml-2 text-gray-600">Generating drafts...</span>
                                            </div>
                                        ) : error ? (
                                            <div className="text-red-500 p-6">Error: {error}</div>
                                        ) : drafts.length > 0 ? (
                                            // Map over generated drafts to create content panels
                                            drafts.map((draft: any, index: any) => (
                                                <TabsContent
                                                    key={`draft-content-${index}`}
                                                    value={`draft-${index}`}
                                                    className="bg-gray-100 p-6 rounded-md flex-1 text-medium whitespace-pre-line mt-0"
                                                >
                                                    <Markdown
                                                        remarkPlugins={[remarkGfm]}
                                                        components={{
                                                            h1: ({ ...props }) => (
                                                                <h1 className="text-xl font-bold text-black" {...props} />
                                                            ),
                                                            h2: ({ ...props }) => (
                                                                <h2 className="text-xl font-bold" {...props} />
                                                            ),
                                                            h3: ({ ...props }) => (
                                                                <h3 className="text-xl font-semibold" {...props} />
                                                            ),
                                                            h4: ({ ...props }) => (
                                                                <h4 className="text-lg font-semibold" {...props} />
                                                            ),
                                                            h5: ({ ...props }) => (
                                                                <h5 className="text-base font-semibold" {...props} />
                                                            ),
                                                            // Paragraphs and text
                                                            p: ({ ...props }) => (
                                                                <p className="text-muted-foreground text-justify leading-relaxed" {...props} />
                                                            ),
                                                            strong: ({ ...props }) => (
                                                                <strong className="font-bold" {...props} />
                                                            ),
                                                            em: ({ ...props }) => (
                                                                <em className="italic" {...props} />
                                                            ),
                                                            // Lists
                                                            ul: ({ ...props }) => (
                                                                <ul className="list-disc pl-6 mb-3 marker:text-primary" {...props} />
                                                            ),
                                                            ol: ({ ...props }) => (
                                                                <ol className="list-decimal pl-6 mb-3 marker:text-primary" {...props} />
                                                            ),
                                                            li: ({ ...props }) => (
                                                                <li className="pl-2 leading-relaxed text-muted-foreground" {...props} />
                                                            ),
                                                            // Links
                                                            a: ({ ...props }) => (
                                                                <a
                                                                    className="text-primary underline transition-colors break-words"
                                                                    target="_blank"
                                                                    rel="noopener noreferrer"
                                                                    {...props}
                                                                />
                                                            ),
                                                            // Images
                                                            img: ({ node, ...props }) => {
                                                                const { src, alt } = props;
                                                                return (
                                                                    <Image
                                                                        src={src || ''}
                                                                        alt={alt || 'Blog image'}
                                                                        width={800}
                                                                        height={400}
                                                                        className="w-full h-auto object-cover rounded-lg mx-auto"
                                                                    />
                                                                );
                                                            },

                                                            // Blockquotes
                                                            blockquote: ({ ...props }) => (
                                                                <blockquote
                                                                    className="border-l-4 border-primary pl-4 italic my-4 text-gray-700"
                                                                    {...props}
                                                                />
                                                            ),
                                                            // Tables
                                                            table: ({ ...props }) => (
                                                                <div className="overflow-x-auto mb-6">
                                                                    <table className="min-w-full border-collapse" {...props} />
                                                                </div>
                                                            ),
                                                            th: ({ ...props }) => (
                                                                <th className="border border-gray-300 px-4 py-2 bg-gray-100 font-semibold" {...props} />
                                                            ),
                                                            td: ({ ...props }) => (
                                                                <td className="border border-gray-300 px-4 py-2" {...props} />
                                                            ),
                                                            // Horizontal rule
                                                            hr: () => <hr className="my-8 border-t border-gray-300" />,

                                                        }}
                                                    >
                                                        {draft.content}
                                                    </Markdown>
                                                </TabsContent>
                                            ))
                                        ) : (
                                            <div className="flex justify-center items-center h-full">
                                                <span className="ml-2 text-gray-600">Generate drafts to see them here. </span>
                                            </div>
                                        )}
                                    </ScrollArea>
                                </Tabs>
                            </div>
                        </div>
                    </div >
                )
            }
        </>
    )

}
