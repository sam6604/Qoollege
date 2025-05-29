"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import toast from "react-hot-toast"
import { useRouter } from "next/navigation"

// Terms version - increment this when terms are updated
const TERMS_VERSION = "1.0"
const TERMS_STORAGE_KEY = "essay_genie_terms_acceptance"

interface TermsAcceptance {
    accepted: boolean
    version: string
    timestamp: string
    userAgent: string
}

export default function TermsAndConditions() {
    const [isAgreed, setIsAgreed] = useState(false)
    const router = useRouter()

    // Check if terms have already been accepted
    useEffect(() => {
        const checkPreviousAcceptance = () => {
            try {
                const storedAcceptance = localStorage.getItem(TERMS_STORAGE_KEY)
                if (storedAcceptance) {
                    const acceptance: TermsAcceptance = JSON.parse(storedAcceptance)
                    // Data is stored but we don't change the UI based on it
                }
            } catch (error) {
                console.error("Error reading terms acceptance from localStorage:", error)
                // Clear corrupted data
                localStorage.removeItem(TERMS_STORAGE_KEY)
            }
        }

        checkPreviousAcceptance()
    }, [])


    const handleAccept = () => {
        if (!isAgreed) return

        try {
            const acceptance: TermsAcceptance = {
                accepted: true,
                version: TERMS_VERSION,
                timestamp: new Date().toISOString(),
                userAgent: navigator.userAgent,
            }

            // Store acceptance silently in localStorage
            localStorage.setItem(TERMS_STORAGE_KEY, JSON.stringify(acceptance))


            toast.success(<p className="text-sm">Terms accepted! Redirecting to Essay Genie</p>)
            router.refresh()
            // Redirect to the Essay Genie page
        } catch (error) {
            console.error("Error saving terms acceptance:", error)
            toast.error("Error saving your acceptance. Please try again.")
        }
    }

    return (
        <div className="pt-7">
            <div className="container mx-auto max-w-5xl">
                <Card className="shadow-lg">
                    <CardHeader className="text-center bg-primary p-3 space-y-0 text-white rounded-t-lg">
                        <CardTitle className="text-xl font-bold">Qoollege - Essay Genie</CardTitle>
                        <p className="text-xs">Terms and Conditions</p>
                    </CardHeader>

                    <CardContent className="p-0">
                        <ScrollArea className="h-[450px] p-4">
                            <div className="space-y-3">
                                {/* Introduction */}
                                <section>
                                    <p className="text-md text-gray-700 leading-relaxed">
                                        Please read and agree to the following terms before using the Essay Genie:
                                    </p>
                                    {/* <div className="bg-blue-50 border-l-4 border-blue-500 p-4 rounded-r-lg">
                                        <p className="text-gray-800 font-medium">
                                            By clicking "I Agree" or by using the Qoollege Essay Genie, you acknowledge that you have read,
                                            understood, and agree to the following terms and conditions:
                                        </p>
                                    </div> */}
                                </section>

                                <Separator />

                                {/* Terms Sections */}
                                <section>
                                    <h2 className="text-lg font-bold text-gray-900 mb-2 flex items-center">
                                        <span className="bg-primary text-white rounded-full w-5 h-5 flex items-center justify-center text-xs mr-2">
                                            1
                                        </span>
                                        Guidance Purpose Only
                                    </h2>
                                    <p className="text-gray-700 leading-relaxed text-sm">
                                        You understand and agree that the Qoollege Essay Genie is provided solely as a tool for guidance and
                                        inspiration in the college essay drafting process. The Essay Genie is designed to help you explore
                                        ideas, develop a framework, and understand potential approaches to your personal essays.
                                    </p>
                                </section>

                                <section>
                                    <h2 className="text-lg font-bold text-gray-900 mb-2 flex items-center">
                                        <span className="bg-primary text-white rounded-full w-5 h-5 flex items-center justify-center text-xs mr-2">
                                            2
                                        </span>
                                        Your Original Work is Essential
                                    </h2>
                                    <p className="text-gray-700 leading-relaxed text-sm">
                                        You acknowledge that the college essays you submit as part of your application must be your own
                                        original work, reflecting your unique experiences, thoughts, and voice. The Essay Genie is intended
                                        to assist you in starting this process and developing your own personal narrative.
                                    </p>
                                </section>

                                <section>
                                    <h2 className="text-lg font-bold text-gray-900 mb-2 flex items-center">
                                        <span className="bg-primary text-white rounded-full w-5 h-5 flex items-center justify-center text-xs mr-2">
                                            3
                                        </span>
                                        Use Recommendations as a Framework
                                    </h2>
                                    <p className="text-gray-700 leading-relaxed text-sm">
                                        You understand and agree that any prompts, questions, suggestions, or output provided by the Essay
                                        Genie should be used as a starting point, a framework, or inspiration for your own original essay.
                                        You are responsible for developing your own content, expressing your own ideas, and ensuring the
                                        final essay reflects your authentic self.
                                    </p>
                                </section>

                                <section>
                                    <h2 className="text-lg font-bold text-gray-900 mb-2 flex items-center">
                                        <span className="bg-red-600 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs mr-2">
                                            4
                                        </span>
                                        Prohibition of Copying, Downloading, or Reproduction
                                    </h2>
                                    <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                                        <p className="text-gray-700 leading-relaxed text-sm">
                                            You explicitly agree that the prompts, questions, and any output generated by the Essay Genie are
                                            for your personal guidance only during the essay drafting process. You are strictly prohibited
                                            from copying, downloading, reproducing, sharing, or distributing the Essay Genie's prompts,
                                            questions, or output in any form. This restriction is in place to ensure that you engage in the
                                            genuine process of writing your own original essays.
                                        </p>
                                    </div>
                                </section>

                                <section>
                                    <h2 className="text-lg font-bold text-gray-900 mb-2 flex items-center">
                                        <span className="bg-primary text-white rounded-full w-5 h-5 flex items-center justify-center text-xs mr-2">
                                            5
                                        </span>
                                        Intellectual Property
                                    </h2>
                                    <p className="text-gray-700 leading-relaxed text-sm">
                                        You acknowledge that Qoollege retains all intellectual property rights to the Essay Genie, including
                                        its prompts, questions, algorithms, and output formats. Your use of the Essay Genie grants you a
                                        limited, non-exclusive, and non-transferable license for personal guidance in the college essay
                                        drafting process only, subject to these Terms and Conditions.
                                    </p>
                                </section>

                                <section>
                                    <h2 className="text-lg font-bold text-gray-900 mb-2 flex items-center">
                                        <span className="bg-primary text-white rounded-full w-5 h-5 flex items-center justify-center text-xs mr-2">
                                            6
                                        </span>
                                        Compliance with College Application Requirements
                                    </h2>
                                    <p className="text-gray-700 leading-relaxed text-sm">
                                        You are solely responsible for understanding and adhering to the specific essay requirements and
                                        originality policies of each college or university to which you apply. Qoollege is not responsible
                                        for any consequences resulting from your failure to submit your own original work.
                                    </p>
                                </section>

                                <section>
                                    <h2 className="text-lg font-bold text-gray-900 mb-2 flex items-center">
                                        <span className="bg-primary text-white rounded-full w-5 h-5 flex items-center justify-center text-xs mr-2">
                                            7
                                        </span>
                                        No Guarantee of Admission
                                    </h2>
                                    <p className="text-gray-700 leading-relaxed text-sm">
                                        You understand and agree that the use of the Essay Genie does not guarantee admission to any college
                                        or university. Admission decisions are based on a multitude of factors, and your essay is just one
                                        component of your application.
                                    </p>
                                </section>

                                <section>
                                    <h2 className="text-lg font-bold text-gray-900 mb-2 flex items-center">
                                        <span className="bg-primary text-white rounded-full w-5 h-5 flex items-center justify-center text-xs mr-2">
                                            8
                                        </span>
                                        Consent to Data Usage
                                    </h2>
                                    <p className="text-gray-700 leading-relaxed text-sm">
                                        By using the Essay Genie, you consent to the collection and use of anonymized usage data to improve
                                        our services. We may collect information about how you interact with the tool, including time spent,
                                        features used, and general usage patterns. This data is used solely for service improvement and is
                                        not linked to your personal identity. For more details, please refer to our Privacy Policy.
                                    </p>
                                </section>

                                <section>
                                    <h2 className="text-lg font-bold text-gray-900 mb-2 flex items-center">
                                        <span className="bg-green-600 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs mr-2">
                                            9
                                        </span>
                                        Acceptance of Terms
                                    </h2>
                                    <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                                        <p className="text-gray-700 leading-relaxed font-medium">
                                            By clicking "I Agree" or using the Essay Genie, you signify your understanding and acceptance of
                                            these Terms and Conditions. If you do not agree with any part of these terms, you should not use
                                            the Essay Genie.
                                        </p>
                                    </div>
                                </section>

                                {/* <Separator /> */}

                                {/* Last Updated */}
                                {/* <section className="text-center">
                                    <p className="text-sm text-gray-500">
                                        Last updated:{" "}
                                        {new Date().toLocaleDateString("en-US", {
                                            year: "numeric",
                                            month: "long",
                                            day: "numeric",
                                        })}
                                    </p>
                                </section> */}
                            </div>
                        </ScrollArea>

                        {/* Agreement Section */}
                        <div className="border-t bg-gray-50 p-2">
                            <div className="flex justify-center items-center space-x-3 mb-3">
                                <Checkbox
                                    id="agree-terms"
                                    checked={isAgreed}
                                    onCheckedChange={(checked) => {
                                        if (typeof checked === 'boolean') {
                                            setIsAgreed(checked);
                                        }
                                    }}
                                    className="data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                                />
                                <label htmlFor="agree-terms" className="text-sm font-medium text-gray-700 cursor-pointer">
                                    I have read, understood, and agree to the Terms and Conditions
                                </label>
                            </div>

                            <div className="flex justify-center space-x-4">
                                <Button variant="outline" className="px-4" onClick={() => window.history.back()}>
                                    Cancel
                                </Button>
                                <Button onClick={handleAccept} disabled={!isAgreed} className="px-4 bg-primary">
                                    I Agree & Continue
                                </Button>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </div>
    )
}
