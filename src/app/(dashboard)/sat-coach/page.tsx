'use client'

import { useState } from "react";
import SATCoachQnASection from "@/components/sat-coach/sat-coach";
import SATUsersProgressDashboard from "@/components/sat-coach/sat-users-progress";
import { Brain } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import GradeLevelModal from "@/components/sat-coach/sat-class-popover";


export default function SATCoach() {
    const [selectedGradeLevel, setSelectedGradeLevel] = useState<string>("")

    const HandleGradeSelection = async (grade: string) => {
        setSelectedGradeLevel(grade)
    }


    if (!selectedGradeLevel) {
        return (
            <div className="container mx-auto py-8 space-y-6">
                {/* <Card>
                    <CardContent className="space-y-4"> */}
                <div className="flex items-center gap-4">
                    <GradeLevelModal onGradeSelect={HandleGradeSelection} showOnMount={true} />
                </div>
                {/* </CardContent>
                </Card> */}
            </div>
        )
    }
    return (
        <div className="min-h-screen bg-slate-50">
            {/* {!selectedGradeLevel && <GradeLevelModal onGradeSelect={handleGradeSelection} showOnMount={true} />} */}

            <div className="container mx-auto py-8 px-4">
                {/* Header */}
                <div className="text-center mb-8">
                    <div className="flex items-center justify-center gap-3 mb-4">
                        <div className="p-3 bg-primary rounded-full">
                            <Brain className="h-8 w-8 text-white" />
                        </div>
                        <h1 className="text-4xl font-bold text-primary">SAT Coach</h1>
                    </div>
                    <p className="text-lg text-gray-600 max-w-2xl mx-auto">
                        Practice real test scenarios, track your progress, and boost your confidence
                    </p>
                </div>

                <div className=" bg-gray-50 flex">
                    <div className="flex-1 py-8 max-w-4xl">
                        <SATCoachQnASection selectedGrade={selectedGradeLevel} />
                    </div>
                    <div className="p-8 px-4 w-96">
                        <SATUsersProgressDashboard />
                    </div>
                </div>
            </div>
        </div>
    )
} 