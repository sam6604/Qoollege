import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { fetchWithAuth } from "@/lib/api";
import { User } from "@/types/user";
import { useQuery } from "@tanstack/react-query";
import { PenTool, School, BookOpen, FileText, TrendingUp, Target, Loader2 } from "lucide-react";
import toast from "react-hot-toast";

export default function EssayGenieTab({ userDetails }: { userDetails: User }) {
    const { data: essayGenieData, isLoading } = useQuery({
        queryKey: ["essayGenieData", userDetails.id],
        queryFn: async () => {
            const response = await fetchWithAuth(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/essay-genie/overview?user_id=${userDetails.id}`);

            if (!response.ok) {
                throw new Error("Essay Genie data fetch failed");
            }

            const result = await response.json();
            return result;
        },
    })

    if (isLoading) {
        return (
            <div className="h-full flex items-center justify-center">
                <div className="text-center">
                    <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto mb-2" />
                    <p className="text-sm text-gray-600">Loading essay data...</p>
                </div>
            </div>
        )
    }

    if (!essayGenieData || essayGenieData.length === 0) {
        return (
            <div className="h-full flex items-center justify-center">
                <div className="text-center">
                    <PenTool className="h-8 w-8 text-gray-400 mx-auto mb-2" />
                    <p className="text-sm text-gray-600">No essay data available</p>
                </div>
            </div>
        )
    }

    return (
        <Card className="h-full border shadow-sm">
            <ScrollArea className="h-full" type="always">
                <div className="p-2 space-y-2">
                    {essayGenieData.map((item: any, index: any) => (
                        <div key={index} className="border border-gray-200 rounded-lg p-3">
                            <div className="flex items-start justify-between mb-2">
                                <div className="flex-1">
                                    <div className="flex items-center gap-1.5 mb-1">
                                        <School className="h-3.5 w-3.5 text-orange-600" />
                                        <h3 className="text-sm font-semibold text-gray-900">
                                            {item.university_name}
                                        </h3>
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                        <BookOpen className="h-3 w-3 text-gray-500" />
                                        <p className="text-xs text-gray-600">{item.program_name}</p>
                                    </div>
                                </div>
                            </div>
                            <div className="grid grid-cols-3 gap-2">
                                {/* PIQ Submissions */}
                                <div className="text-center p-2 bg-orange-50 rounded border border-orange-100">
                                    <div className="flex items-center justify-center gap-1 mb-1">
                                        <FileText className="h-3 w-3 text-orange-600" />
                                        <span className="text-xs font-medium text-gray-700">PIQs</span>
                                    </div>
                                    <div className="text-lg font-bold text-orange-600">
                                        {item.total_piq_submissions}
                                    </div>
                                    <div className="text-xs text-gray-500">Submissions</div>
                                </div>

                                {/* UCQs Generated */}
                                <div className="text-center p-2 bg-blue-50 rounded border border-blue-100">
                                    <div className="flex items-center justify-center gap-1 mb-1">
                                        <TrendingUp className="h-3 w-3 text-blue-600" />
                                        <span className="text-xs font-medium text-gray-700">Generated</span>
                                    </div>
                                    <div className="text-lg font-bold text-blue-600">{item.total_ucqs_generated}</div>
                                    <div className="text-xs text-gray-500">UCQs</div>
                                </div>

                                {/* UCQs Answered */}
                                <div className="text-center p-2 bg-green-50 rounded border border-green-100">
                                    <div className="flex items-center justify-center gap-1 mb-1">
                                        <Target className="h-3 w-3 text-green-600" />
                                        <span className="text-xs font-medium text-gray-700">Answered</span>
                                    </div>
                                    <div className="text-lg font-bold text-green-600">{item.total_ucqs_answered}</div>
                                    <div className="text-xs text-gray-500">UCQs</div>
                                </div>
                            </div>

                            {/* Progress Summary */}
                            {item.total_ucqs_generated > 0 && (
                                <div className="mt-2 p-2 bg-gray-50 rounded">
                                    <div className="flex items-center justify-between text-xs">
                                        <span className="text-gray-600">Completion:</span>
                                        <span className="font-semibold">
                                            {Math.round((item.total_ucqs_answered / item.total_ucqs_generated) * 100)}%
                                        </span>
                                    </div>
                                    <div className="mt-1 w-full bg-gray-200 rounded-full h-1.5">
                                        <div
                                            className="bg-green-500 h-1.5 rounded-full transition-all duration-300"
                                            style={{
                                                width: `${Math.min((item.total_ucqs_answered / item.total_ucqs_generated) * 100, 100)}%`,
                                            }}
                                        ></div>
                                    </div>
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            </ScrollArea>
        </Card>
    )
}