"use client"

import { ArrowUpRight } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

interface ProgressBarProps {
    value: number
    maxValue: number
    color: string
    label: string
    amount: string
}

function ProgressBar({ value, maxValue, color, label, amount }: ProgressBarProps) {
    const percentage = (value / maxValue) * 100

    return (
        <div className="flex flex-col items-center">
            <span className="text-base font-medium mb-2">{amount}</span>
            <div className="h-40 w-16 bg-gray-100 rounded-md relative mb-2">
                <div
                    className="absolute bottom-0 w-full rounded-md transition-all duration-700 ease-out"
                    style={{
                        height: `${percentage}%`,
                        backgroundColor: color,
                    }}
                />
            </div>
        </div>
    )
}

export function ApplicationFee() {
    return (
        <Card className="w-full ">
            
            <CardContent >
            <div className="flex  flex-row items-center justify-between pt-4 mb-4">
                <h3 className="font-medium">Application Fee</h3>
                <div className="flex items-center gap-1 text-emerald-500">
                    <ArrowUpRight className="w-5 h-5" />
                    <span className=" font-semibold">22K</span>
                </div>
            </div>
                <div className="flex space-x-6">
                    <p className="text-gray-600 text-sm leading-relaxed">
                        Maecenas vehicula ornare hendrerit. Duis venenatis faucibus semper. Duis viverra non nunc quis bibendum. Fusce
                        ac sapien leo. Quisque
                    </p>

                    <div className="flex gap-12 pt-4">
                        <ProgressBar value={10000} maxValue={14000} color="#10B981" label="LOCAL STUDENTS" amount="$10,000" />
                        <ProgressBar value={14000} maxValue={14000} color="#4F46E5" label="INTERNATIONAL STUDENTS" amount="$14,000" />
                    </div>
                </div>


                <div className="flex flex-col justify-end items-start gap-2 h-full">
                    <div className="flex items-center gap-2">
                        <div className="w-3 h-3 bg-emerald-500 rounded-sm" />
                        <span className="text-sm font-medium">LOCAL STUDENTS</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <div className="w-3 h-3 bg-indigo-600 rounded-sm" />
                        <span className="text-sm font-medium">INTERNATIONAL STUDENTS</span>
                    </div>
                </div>



            </CardContent>
        </Card>
    )
}

