"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowUpRight } from "lucide-react";

interface EnrollmentStatsProps {
    title: string;
    totalStudents: number;
    localStudents: number;
    internationalStudents: number;
    Label1: string;
    Label2: string;
}

export default function EnrollmentStats({ title, totalStudents, localStudents, internationalStudents, Label1, Label2 }: EnrollmentStatsProps) {
    const internationalPercentage = (internationalStudents / totalStudents) * 100;
    const localPercentage = (localStudents / totalStudents) * 100;
    
    return (
        <Card className="w-full mx-auto">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-7">
                <h3 className="font-medium">{title}</h3>
                {/* <div className="flex items-center gap-1 text-emerald-500">
                    <ArrowUpRight className="w-5 h-5" />
                    <span className="font-semibold">{totalStudents}K</span>
                </div> */}
            </CardHeader>
            <CardContent>
                <div className="flex flex-col sm:flex-row items-center justify-center gap-8 mb-8">
                    <DonutChart percentage={internationalPercentage} color="#4F46E5">
                        <span className="text-2xl font-semibold">{internationalPercentage}%</span>
                    </DonutChart>
                    <DonutChart percentage={localPercentage} color="#10B981">
                        <span className="text-2xl font-semibold">{localPercentage}%</span>
                    </DonutChart>
                </div>
                <div className="flex flex-col sm:flex-row items-center justify-center gap-6">
                    <div className="flex items-center gap-2">
                        <div className="w-3 h-3  bg-indigo-600" />
                        <span className="text-sm font-medium text-gray-600">{Label1}</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <div className="w-3 h-3 bg-emerald-500" />
                        <span className="text-sm font-medium text-gray-600">{Label2}</span>
                    </div>
                </div>
            </CardContent>
        </Card>
    );
}

interface DonutChartProps {
    percentage: number;
    color: string;
    size?: number;
    strokeWidth?: number;
    children?: React.ReactNode;
}

function DonutChart({ percentage, color, size = 120, strokeWidth = 12, children }: DonutChartProps) {
    const radius = (size - strokeWidth) / 2;
    const circumference = radius * 2 * Math.PI;
    const strokeDashoffset = circumference - (percentage / 100) * circumference;

    return (
        <div className="relative" style={{ width: size, height: size }}>
            <svg className="transform -rotate-90 w-full h-full">
                <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#f3f4f6" strokeWidth={strokeWidth} />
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
            <div className="absolute inset-0 flex items-center justify-center">{children}</div>
        </div>
    );
}
