"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ArrowUpRight, Circle } from "lucide-react"

interface DonutChartProps {
    percentage: number
    color: string
    size?: number
    strokeWidth?: number
}

function DonutChart({ percentage, color, size = 120, strokeWidth = 12 }: DonutChartProps) {
    const radius = (size - strokeWidth) / 2
    const circumference = radius * 2 * Math.PI
    const strokeDashoffset = circumference - (percentage / 100) * circumference

    return (
        <div className="relative" style={{ width: size, height: size }}>
            {/* Background circle */}
            <svg className="transform -rotate-90 w-full h-full">
                <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#f3f4f6" strokeWidth={strokeWidth} />
                {/* Animated foreground circle */}
                <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    stroke={color}
                    strokeWidth={strokeWidth}
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeDashoffset}
                    className="transition-all duration-1000 ease-out rounded-full"
                />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-2xl font-semibold">{percentage === (7 / 22) * 100 ? "7k" : "15k"}</span>
            </div>
        </div>
    )
}

export function UndergraduateEnrollments() {
    const totalStudents = 22
    const internationalStudents = 7
    const localStudents = 15

    const internationalPercentage = (internationalStudents / totalStudents) * 100
    const localPercentage = (localStudents / totalStudents) * 100

    return (
        <Card className="w-full mx-auto">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-7">
                <CardTitle className="text-xl font-semibold">Undergraduate Enrollments</CardTitle>
                <div className="flex items-center gap-1 text-emerald-500">
                    <ArrowUpRight className="w-5 h-5" />
                    <span className=" font-semibold">22K</span>
                </div>
            </CardHeader>
            <CardContent>
                <div className="flex flex-col sm:flex-row items-center justify-center gap-8 mb-8">
                    <DonutChart percentage={internationalPercentage} color="#4F46E5" />
                    <DonutChart percentage={localPercentage} color="#10B981" />
                </div>
                <div className="flex flex-col sm:flex-row items-center justify-center gap-6">
                    <div className="flex items-center gap-2">
                        <div className="w-3 h-3 bg-emerald-500" />
                        <span className="text-sm font-medium text-gray-600">LOCAL STUDENTS</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <div className="w-3 h-3 bg-indigo-600" />
                        <span className="text-sm font-medium text-gray-600">INTERNATIONAL STUDENTS</span>
                    </div>
                </div>
            </CardContent>
        </Card>
    )
}

