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
            <div className="text-center p-8 bg-gray-50 shadow-md rounded-lg">
                <PenTool className="h-12 w-12 text-primary mx-auto mb-4" />
                <div className="flex items-center gap-2 mb-4 justify-center">
                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                    <p className="text-gray-600">
                        Essay Genie data for {userDetails.first_name} will be displayed here.
                    </p>
                </div>
                <div className="mt-4 p-4 bg-blue-50 rounded-lg">
                    <p className="text-sm text-blue-800">No Essay Genie data available yet.</p>
                </div>
            </div>
        )
    }

    if (!essayGenieData || essayGenieData.length === 0) {
        return (
            <div className="text-center p-8 bg-gray-50 shadow-md rounded-lg">
                <PenTool className="h-12 w-12 text-primary mx-auto mb-4" />
                <p className="text-gray-600 mb-2">No Essay data available</p>
            </div>
        )
    }

    return (

        <div className="space-y-6">
            {/* <div className="flex items-center gap-2 mb-4">
                <PenTool className="h-5 w-5 text-orange-600" />
                <h3 className="text-lg font-semibold">Essay Genie</h3>
            </div> */}

            {/* {essayGenieData && essayGenieData.length > 0 ? ( */}
            <Card className="h-full border shadow-md">
                <ScrollArea className="h-[540px]" type="always">
                    {essayGenieData.map((item: any, index: any) => (
                        <Card key={index} className="border-l-4 border-l-orange-500 m-4">
                            <CardHeader className="pb-3">
                                <div className="flex items-start justify-between">
                                    <div className="flex-1">
                                        <div className="flex items-center gap-2 mb-2">
                                            <School className="h-4 w-4 text-orange-600" />
                                            <CardTitle className="text-base font-semibold text-gray-900">
                                                {item.university_name}
                                            </CardTitle>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <BookOpen className="h-4 w-4 text-gray-500" />
                                            <p className="text-sm text-gray-600">{item.program_name}</p>
                                        </div>
                                    </div>
                                </div>
                            </CardHeader>
                            <CardContent>
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                    {/* PIQ Submissions */}
                                    <div className="text-center p-4 bg-orange-50 rounded-lg border">
                                        <div className="flex items-center justify-center gap-2 mb-2">
                                            <FileText className="h-4 w-4 text-orange-600" />
                                            <span className="text-sm font-medium text-gray-700">PIQ Submissions</span>
                                        </div>
                                        <div className="text-2xl font-bold text-orange-600">
                                            {item.total_piq_submissions}
                                        </div>
                                        <div className="text-xs text-gray-500 mt-1">Personal Insight Questions</div>
                                    </div>

                                    {/* UCQs Generated */}
                                    <div className="text-center p-4 bg-blue-50 rounded-lg border">
                                        <div className="flex items-center justify-center gap-2 mb-2">
                                            <TrendingUp className="h-4 w-4 text-blue-600" />
                                            <span className="text-sm font-medium text-gray-700">UCQs Generated</span>
                                        </div>
                                        <div className="text-2xl font-bold text-blue-600">{item.total_ucqs_generated}</div>
                                        <div className="text-xs text-gray-500 mt-1">University-specific Questions</div>
                                    </div>

                                    {/* UCQs Answered */}
                                    <div className="text-center p-4 bg-green-50 rounded-lg border">
                                        <div className="flex items-center justify-center gap-2 mb-2">
                                            <Target className="h-4 w-4 text-green-600" />
                                            <span className="text-sm font-medium text-gray-700">UCQs Answered</span>
                                        </div>
                                        <div className="text-2xl font-bold text-green-600">{item.total_ucqs_answered}</div>
                                        <div className="text-xs text-gray-500 mt-1">Questions Completed</div>
                                    </div>
                                </div>

                                {/* Progress Summary */}
                                <div className="mt-4 p-3 bg-gray-50 rounded-lg">
                                    <div className="flex items-center justify-between text-sm">
                                        <span className="text-gray-600">UCQ Completion Rate:</span>
                                        <span className="font-semibold">
                                            {item.total_ucqs_generated > 0
                                                ? `${Math.round((item.total_ucqs_answered / item.total_ucqs_generated) * 100)}%`
                                                : "N/A"}
                                        </span>
                                    </div>
                                    {item.total_ucqs_generated > 0 && (
                                        <div className="mt-2 w-full bg-gray-200 rounded-full h-2">
                                            <div
                                                className="bg-green-500 h-2 rounded-full transition-all duration-300"
                                                style={{
                                                    width: `${Math.min((item.total_ucqs_answered / item.total_ucqs_generated) * 100, 100)}%`,
                                                }}
                                            ></div>
                                        </div>
                                    )}
                                </div>
                            </CardContent>
                        </Card>
                    ))}

                </ScrollArea>
            </Card>
            {/* ) */}
        </div>
    )
}