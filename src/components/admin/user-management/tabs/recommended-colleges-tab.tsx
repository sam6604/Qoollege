"use client";

import { GraduationCap, Loader2, School } from "lucide-react";
import { User } from "@/types/user";
import { UserForAdmin } from "@/types/user";
import { useQuery } from "@tanstack/react-query";
import type { RecommendationResponse } from "@/types/recommendation";
import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { getLatestRecommendations } from "@/lib/actions/recommendations/get-latest-recommendations";
import { getAllRecommendationsForUser } from "@/lib/actions/admin/recommendations";

export default function RecommendedCollegesTab({ userDetails }: { userDetails: UserForAdmin }) {
    // Use the admin action to get all recommendations and show the latest successful one
    const { data: allRecommendationsData, isLoading } = useQuery({
        queryKey: ["latestRecommendation", userDetails.id],
        queryFn: async () => {
            const result = await getAllRecommendationsForUser(userDetails.id) as any;
            if (result?.error) {
                throw new Error(result.error.message || "Failed to fetch recommendations");
            }
            
            // Get the latest successful recommendation
            const recommendations = result?.data?.recommendations || [];
            const successfulRec = recommendations.find((rec: any) => 
                rec.status_details?.is_success && rec.universities?.length > 0
            );
            
            return successfulRec;
        },
        enabled: !!userDetails.id,
    });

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
                        College recommendation data and preferences for {userDetails?.firstName} will be displayed here.
                    </p>
                </div>
                <div className="mt-4 p-4 bg-blue-50 rounded-lg">
                    <p className="text-sm text-blue-800">No college recommendations data available yet.</p>
                </div>
            </div>
        );
    }

    return (
        <Card className="h-full border shadow-sm">
            {allRecommendationsData && allRecommendationsData.universities && allRecommendationsData.universities.length > 0 ? (
                <ScrollArea className="h-full" type="always">
                    <div className="p-2">
                        {chunkArray(allRecommendationsData.universities, 8).map((group: any, groupIndex: number) => (
                            <div key={groupIndex} className="mb-3">
                                <h4 className="text-xs font-semibold text-gray-600 mb-2 px-1">
                                    Group {groupIndex + 1} ({group.length} colleges)
                                </h4>
                                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
                                    {group.map((item: any, index: number) => (
                                        <div key={index} className="border border-gray-200 rounded p-2 hover:bg-gray-50 transition-colors">
                                            <div className="flex items-start gap-1.5">
                                                <School className="h-3 w-3 text-blue-600 shrink-0 mt-0.5" />
                                                <div className="min-w-0 flex-1">
                                                    <h5 className="text-xs font-medium text-gray-900 truncate" title={item.university.name}>
                                                        {item.university.name}
                                                    </h5>
                                                    <p className="text-xs text-gray-500">
                                                        {item.classification} • {Math.round(item.user_score)}%
                                                    </p>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>
                </ScrollArea>
            ) : (
                <div className="h-full flex items-center justify-center">
                    <div className="text-center">
                        <School className="h-8 w-8 text-gray-400 mx-auto mb-2" />
                        <p className="text-sm text-gray-600">No recommendations available</p>
                    </div>
                </div>
            )}
        </Card>
    );
}

