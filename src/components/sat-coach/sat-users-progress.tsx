'use client'

import { Target, Calendar, Clock, BookOpen, TrendingUp, BarChart } from "lucide-react"
import { Card, CardContent, CardTitle, CardHeader } from "../ui/card"
import { Progress } from "../ui/progress"
import { ScrollArea } from "../ui/scroll-area"
import { useQuery } from "@tanstack/react-query"
import { tryCatch } from "@/lib/try-catch"
import { fetchWithAuth } from "@/lib/api"
import { UserProgress } from "@/types/sat-coach"

interface SATUsersProgressProps {
    selectedGrade: string
}

function FirstTimeUserMessage() {
    return (
        <Card className="mb-8 shadow-lg">
            <CardContent className="py-12 px-8">
                <div className="flex flex-col items-center text-center space-y-6">
                    <div className="relative">
                        <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center">
                            <BookOpen className="w-8 h-8 text-blue-600" />
                        </div>
                        <div className="absolute -top-1 -right-1 w-6 h-6 bg-green-500 rounded-full flex items-center justify-center">
                            <TrendingUp className="w-3 h-3 text-white" />
                        </div>
                    </div>

                    <div className="space-y-3">
                        <h3 className="text-xl font-semibold text-gray-800">Welcome to SAT Coach!</h3>
                        <p className="text-gray-600 max-w-sm leading-relaxed">
                            Start answering questions to see your progress, track your performance, and unlock detailed insights about
                            your SAT preparation journey.
                        </p>
                    </div>

                    <div className="bg-blue-50 p-4 rounded-lg border border-blue-200 max-w-md">
                        <div className="flex items-center justify-center gap-2 mb-2">
                            <Target className="w-4 h-4 text-blue-600" />
                            <span className="text-sm font-medium text-blue-800">What you'll see here:</span>
                        </div>
                        <ul className="text-xs text-blue-700 space-y-1">
                            <li>• Overall accuracy and performance metrics</li>
                            <li>• Weekly progress tracking</li>
                            <li>• Category-wise performance breakdown</li>
                            <li>• Study streaks and rankings</li>
                            <li>• Detailed analytics and insights</li>
                        </ul>
                    </div>

                    <div className="text-sm text-gray-500">Answer your first question to get started! 🚀</div>
                </div>
            </CardContent>
        </Card>
    )
}

export default function SATUsersProgressDashboard({ selectedGrade }: SATUsersProgressProps) {
    const { data: userProgress, isLoading: isLoadingProgress } = useQuery<UserProgress>({
        queryKey: ['userProgress'],
        queryFn: async () => {
            const { data, error } = await tryCatch(
                fetchWithAuth(
                    `${process.env.NEXT_PUBLIC_API_URL}/api/v1/sat-attempt/stats/detailed?grade=${selectedGrade}`,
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

    const isFirstTimeUser = !isLoadingProgress && (!userProgress || userProgress.total_attempted === 0)

    // Show welcome message for first-time users
    if (isFirstTimeUser) {
        return <FirstTimeUserMessage />
    }

    if (isLoadingProgress) {
        return (
            <Card className="mb-8 shadow-lg">
                <CardContent className="py-12 px-8">
                    <div className="flex flex-col items-center text-center space-y-4">
                        <div className="w-8 h-8 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin"></div>
                        <p className="text-gray-500">Loading your progress...</p>
                    </div>
                </CardContent>
            </Card>
        )
    }

    const DIFFICULTY_LEVELS = ["Easy", "Medium", "Hard"];
    const difficultyData = DIFFICULTY_LEVELS.map(level => {
        const found = userProgress?.difficulty_breakdown.find(
            (item) => item.difficulty.toLowerCase() === level.toLowerCase()
        );
        return {
            difficulty: level,
            percentage: found?.percentage ?? 0,
            correct: found?.correct ?? 0,
            total: found?.total ?? 0,
        };
    });

    const TIME_PERIODS = ["Morning", "Afternoon", "Evening"];
    const timeOfDayData = TIME_PERIODS.map(period => {
        const found = userProgress?.time_of_day_performance.find(
            (item) => item.period.toLowerCase() === period.toLowerCase()
        );
        return {
            period,
            accuracy: found?.accuracy ?? 0,
        };
    });

    return (
        <Card className="mb-8 shadow-lg space-y-6">
            <ScrollArea className="h-[450px]">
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
                                    <span className="text-lg font-bold">{userProgress?.overall_accuracy?.toFixed(1) || 0}%</span>
                                </div>
                                <Progress value={userProgress?.overall_accuracy} className="h-2" />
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
                                    <span className="text-lg font-bold">{userProgress?.weekly_accuracy?.toFixed(1) || 0}%</span>
                                </div>
                                <Progress value={userProgress?.weekly_accuracy} className="h-2" />
                                <p className="text-xs text-gray-500 mt-1">{userProgress?.weekly_correct || 0} correct out of {userProgress?.weekly_attempted || 0} this week</p>
                            </div>
                        </CardContent>
                    </Card>

                    {/* <Card>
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
                    </Card> */}

                    {/* <Card>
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
                    </Card> */}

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

                    {/* <Card>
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
                    </Card> */}

                    {/* Study Time Analysis */}
                    <Card>
                        <CardHeader className="pb-3">
                            <CardTitle className="flex items-center gap-2 text-lg">
                                <BarChart className="w-5 h-5 text-blue-600" />
                                Difficulty Breakdown
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            {/* <div className="text-center">
                                <div className="text-2xl font-bold text-blue-600">20h 47m</div>
                                <p className="text-sm text-gray-500">Total Study Time</p>
                            </div> */}
                            <div className="space-y-2">
                                {/* <h4 className="text-sm font-medium">Best Performance Time</h4> */}
                                <div className="space-y-1 text-sm">
                                    {difficultyData.map((item) => (
                                        <div key={item.difficulty}>
                                            <div className="flex justify-between items-center mb-2">
                                                <span className="text-sm font-medium">{item.difficulty}</span>
                                                <span className="text-lg font-bold">{item.percentage?.toFixed(1) || 0}%</span>
                                            </div>
                                            <Progress value={item.percentage} className="h-2" />
                                            <p className="text-xs text-gray-500 mt-1">{item.correct} correct out of {item.total}</p>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="pb-3">
                            <CardTitle className="flex items-center gap-2 text-lg">
                                <Clock className="w-5 h-5 text-blue-600" />
                                Study Time Analysis
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            {/* <div className="text-center">
                                <div className="text-2xl font-bold text-blue-600">20h 47m</div>
                                <p className="text-sm text-gray-500">Total Study Time</p>
                            </div> */}
                            <div className="space-y-2">
                                <h4 className="text-sm font-medium">Best Performance Time</h4>
                                <div className="space-y-1 text-sm">
                                    {timeOfDayData.map((item) => (
                                        <div key={item.period} className="flex justify-between">
                                            <span>{item.period}</span>
                                            <span className="font-medium text-green-600">{item.accuracy.toFixed(1)}%</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </CardContent>
            </ScrollArea>
        </Card>
    )
}