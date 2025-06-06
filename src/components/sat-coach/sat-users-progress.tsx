'use client'

import { Target, Calendar, Trophy, Users, Clock } from "lucide-react"
import { Card, CardContent, CardTitle, CardHeader } from "../ui/card"
import { Progress } from "../ui/progress"
import { Badge } from "../ui/badge"
import { ScrollArea } from "../ui/scroll-area"
import { useQuery } from "@tanstack/react-query"
import { tryCatch } from "@/lib/try-catch"
import { fetchWithAuth } from "@/lib/api"
import { UserProgress } from "@/types/sat-coach"

export default function SATUsersProgressDashboard() {
    const { data: userProgress, isLoading: isLoadingProgress } = useQuery<UserProgress>({
        queryKey: ['userProgress'],
        queryFn: async () => {
            const { data, error } = await tryCatch(
                fetchWithAuth(
                    `${process.env.NEXT_PUBLIC_API_URL}/api/v1/sat-attempt/stats/detailed`,
                    {
                        method: "GET",
                    }
                )
            );

            if (error) {
                throw new Error(error.message || "Failed to fetch user progress");
            }

            const result = await data.json()
            return result
        },
    })

    console.log(userProgress, "User Progress")
    return (
        <Card className="mb-8 shadow-lg space-y-6">
            <ScrollArea className="h-[435px]">
                <CardContent className="space-y-6 p-6 px-3">
                    <Card>
                        <CardHeader className="pb-3">
                            <CardTitle className="flex items-center gap-2 text-lg">
                                <Target className="w-5 h-5 text-blue-600" />
                                Overall Performance
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div>
                                <div className="flex justify-between items-center mb-2">
                                    <span className="text-sm font-medium">Accuracy</span>
                                    <span className="text-lg font-bold">{userProgress?.overall_accuracy || 0}%</span>
                                </div>
                                <Progress value={65} className="h-2" />
                                <p className="text-xs text-gray-500 mt-1">{userProgress?.total_correct || 0} correct out of {userProgress?.total_attempted || 0} answered</p>
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="pb-3">
                            <CardTitle className="flex items-center gap-2 text-lg">
                                <Calendar className="w-5 h-5 text-green-600" />
                                This Week
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div>
                                <div className="flex justify-between items-center mb-2">
                                    <span className="text-sm font-medium">Weekly Accuracy</span>
                                    <span className="text-lg font-bold">{userProgress?.weekly_accuracy || 0}%</span>
                                </div>
                                <Progress value={80} className="h-2" />
                                <p className="text-xs text-gray-500 mt-1">{userProgress?.weekly_correct || 0} correct out of {userProgress?.weekly_attempted || 0} this week</p>
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="pb-3">
                            <CardTitle className="text-lg">Category Performance</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="space-y-3">
                                <div>
                                    <div className="flex justify-between items-center mb-1">
                                        <span className="text-sm font-medium">Math</span>
                                        <span className="text-sm font-bold">55%</span>
                                    </div>
                                    <Progress value={55} className="h-2" />
                                    <p className="text-xs text-gray-500">11/20 correct</p>
                                </div>

                                <div>
                                    <div className="flex justify-between items-center mb-1">
                                        <span className="text-sm font-medium">Reading</span>
                                        <span className="text-sm font-bold">58%</span>
                                    </div>
                                    <Progress value={58} className="h-2" />
                                    <p className="text-xs text-gray-500">7/12 correct</p>
                                </div>

                                <div>
                                    <div className="flex justify-between items-center mb-1">
                                        <span className="text-sm font-medium">Writing</span>
                                        <span className="text-sm font-bold">63%</span>
                                    </div>
                                    <Progress value={63} className="h-2" />
                                    <p className="text-xs text-gray-500">19/30 correct</p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="pb-3">
                            <CardTitle className="flex items-center gap-2 text-lg">
                                <Trophy className="w-5 h-5 text-yellow-600" />
                                Rankings
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-3">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <Users className="w-4 h-4 text-gray-500" />
                                    <span className="text-sm">Among Friends</span>
                                </div>
                                <Badge variant="secondary">#3</Badge>
                            </div>
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <Trophy className="w-4 h-4 text-gray-500" />
                                    <span className="text-sm">Overall Rank</span>
                                </div>
                                <Badge variant="outline">#127</Badge>
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="pb-3">
                            <CardTitle className="flex items-center gap-2 text-lg">
                                <Target className="w-5 h-5 text-blue-600" />
                                Study Streak
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="text-center">
                                <div className="text-3xl font-bold text-blue-600">{userProgress?.current_streak}</div>
                                <p className="text-sm text-gray-500">Current Streak</p>
                            </div>
                            <div className="text-center">
                                <div className="text-2xl font-bold text-gray-700">{userProgress?.longest_streak}</div>
                                <p className="text-sm text-gray-500">Longest Streak</p>
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="pb-3">
                            <CardTitle className="flex items-center gap-2 text-lg">
                                <Calendar className="w-5 h-5 text-blue-600" />
                                Daily Progress
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div>
                                <div className="flex justify-between items-center mb-2">
                                    <span className="text-sm font-medium">{"Today's Goal"}</span>
                                    <span className="text-sm font-bold">8/10</span>
                                </div>
                                <Progress value={80} className="h-2" />
                            </div>
                            <div className="flex justify-between text-center">
                                <div>
                                    <div className="text-xl font-bold text-blue-600">4</div>
                                    <p className="text-xs text-gray-500">Sessions This Week</p>
                                </div>
                                <div>
                                    <div className="text-xl font-bold text-blue-600">18m</div>
                                    <p className="text-xs text-gray-500">Avg Session</p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Study Time Analysis */}
                    <Card>
                        <CardHeader className="pb-3">
                            <CardTitle className="flex items-center gap-2 text-lg">
                                <Clock className="w-5 h-5 text-blue-600" />
                                Study Time Analysis
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="text-center">
                                <div className="text-2xl font-bold text-blue-600">20h 47m</div>
                                <p className="text-sm text-gray-500">Total Study Time</p>
                            </div>
                            <div className="space-y-2">
                                <h4 className="text-sm font-medium">Best Performance Time</h4>
                                <div className="space-y-1 text-sm">
                                    <div className="flex justify-between">
                                        <span>Morning</span>
                                        <span className="font-medium text-green-600">80%</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span>Afternoon</span>
                                        <span className="font-medium">75%</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span>Evening</span>
                                        <span className="font-medium">71%</span>
                                    </div>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </CardContent>
            </ScrollArea>
        </Card>
    )
}