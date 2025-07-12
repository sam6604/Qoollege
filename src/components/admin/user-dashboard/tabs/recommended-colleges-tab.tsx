import { GraduationCap, Loader2 } from "lucide-react";
import { User } from "@/types/user";
import { useQuery } from "@tanstack/react-query";
import { fetchWithAuth } from "@/lib/api";
import type { RecommendationResponse } from "@/types/recommendation";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { PenTool, School, BookOpen, FileText, TrendingUp, Target } from "lucide-react";


export default function RecommendedCollegesTab({ userDetails }: { userDetails: User }) {
    const { data: recommendationData, isLoading } = useQuery<RecommendationResponse>({
        queryKey: ["recommendationData", userDetails.id],
        queryFn: async () => {
            const response = await fetchWithAuth(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/recommendations/admin/recommendation-per-user?user_id=${userDetails.id}`);

            if (!response.ok) {
                throw new Error("Essay Genie data fetch failed");
            }

            const result = await response.json();
            return result;
        },
    })

    const chunkArray = (array: any[], chunkSize: number) => {
        const chunks = [];
        for (let i = 0; i < array.length; i += chunkSize) {
            chunks.push(array.slice(i, i + chunkSize));
        }
        return chunks;
    };

    if (isLoading) {
        return (
            <div className="text-center p-8 bg-gray-50 shadow-md rounded-lg">
                <GraduationCap className="h-12 w-12 text-primary mx-auto mb-4" />
                <div className="flex items-center gap-2 mb-4 justify-center">
                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                    <p className="text-gray-600">
                        College recommendation data and preferences for {userDetails?.first_name} will be displayed here.
                    </p>
                </div>
                <div className="mt-4 p-4 bg-blue-50 rounded-lg">
                    <p className="text-sm text-blue-800">No college recommendations data available yet.</p>
                </div>
            </div>
        )
    }

    return (
        <div className="space-y-6">
            {recommendationData && recommendationData.recommendations.length > 0 ? (
                <Card className="h-full border shadow-md m-4">
                    <ScrollArea className="h-[540px]" type="always">
                        {chunkArray(recommendationData.recommendations, 6).map((group, groupIndex) => (
                            <div key={groupIndex} className="space-y-2">
                                <h4 className="text-sm font-semibold text-gray-700 mb-3 m-4">
                                    Group {groupIndex + 1} ({group.length} colleges)
                                </h4>
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-1 gap-3 m-4">
                                    {group.map((item: any, index: any) => (
                                        <Card key={index} className="border-l-4 border-l-blue-500 hover:shadow-md transition-shadow">
                                            <CardContent className="p-4">
                                                <div className="flex items-center gap-2">
                                                    <School className="h-4 w-4 text-blue-600 flex-shrink-0" />
                                                    <h5 className="text-sm font-semibold text-gray-900 leading-tight">
                                                        {item.university.name}
                                                    </h5>
                                                </div>
                                            </CardContent>
                                        </Card>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </ScrollArea>
                </Card>
            ) : (
                <div className="text-center p-8 bg-gray-50 shadow-md rounded-lg">
                    <School className="h-12 w-12 text-primary mx-auto mb-4" />
                    <p className="text-gray-600 mb-2">No Recommendation Colleges data available</p>
                </div>
            )}
        </div>
    )
}
