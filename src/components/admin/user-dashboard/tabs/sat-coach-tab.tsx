export default function WIP() {
  return <div>WIP</div>;
}

// import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
// import { ScrollArea } from "@/components/ui/scroll-area";
// import { fetchWithAuth } from "@/lib/api";
// import { User } from "@/types/user";
// import { useQuery } from "@tanstack/react-query";
// import { Target, Calendar, TrendingUp, Clock, Bot, Loader2 } from "lucide-react";
// import toast from "react-hot-toast";

// export default function SATCoachTab({ userDetails }: { userDetails: User }) {
//     const { data: SATCoachData, isLoading } = useQuery({
//         queryKey: ["SATCoachData", userDetails.id],
//         queryFn: async () => {
//             const response = await fetchWithAuth(`${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/sat-attempt/stats/detailed?user_id=${userDetails.id}`);

//             if (!response.ok) {
//                 throw new Error("SAT Coach data fetch failed");
//             }

//             const result = await response.json();
//             return result;
//         },
//     })

//     if (isLoading) {
//         return (
//             <div className="text-center p-8 bg-gray-50 shadow-md rounded-lg">
//                 <Target className="h-12 w-12 text-primary mx-auto mb-4" />
//                 <div className="flex items-center gap-2 mb-4 justify-center">
//                     <Loader2 className="h-8 w-8 animate-spin text-primary" />
//                     <p className="text-gray-600">
//                         SAT Coach data for {userDetails.first_name} will be displayed here.
//                     </p>
//                 </div>
//                 <div className="mt-4 p-4 bg-blue-50 rounded-lg">
//                     <p className="text-sm text-blue-800">No SAT Coach data available yet.</p>
//                 </div>
//             </div>
//         )
//     }

//     if (!SATCoachData) {
//         return (
//             <>
//                 <div className="text-center p-8 bg-gray-50 shadow-md rounded-lg">
//                     <Target className="h-12 w-12 text-primary mx-auto mb-4" />
//                     <p className="text-gray-600 mb-2">No SAT Coach data available</p>
//                 </div>
//             </>
//         )
//     }

//     return (
//         <>
//             <div className="space-y-6 border shadow-md rounded-md">
//                 <ScrollArea className="h-[540px]" type="always">
//                     <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-4">
//                         {/* Overall Performance Card */}
//                         <Card className="border-l-4 border-l-purple-500">
//                             <CardHeader className="pb-3">
//                                 <div className="flex items-center gap-2">
//                                     <Target className="h-4 w-4 text-purple-600" />
//                                     <CardTitle className="text-sm font-medium">Overall Performance</CardTitle>
//                                 </div>
//                             </CardHeader>
//                             <CardContent>
//                                 <div className="space-y-3">
//                                     <div className="flex justify-between items-center">
//                                         <span className="text-sm text-gray-600">Accuracy:</span>
//                                         <span className="font-semibold text-lg">
//                                             {SATCoachData?.overall_accuracy.toFixed(2) || 0}%
//                                         </span>
//                                     </div>
//                                     <div className="flex justify-between items-center">
//                                         <span className="text-sm text-gray-600">Total Attempted:</span>
//                                         <span className="font-semibold">
//                                             {SATCoachData?.total_attempted || 0}
//                                         </span>
//                                     </div>
//                                     <div className="flex justify-between items-center">
//                                         <span className="text-sm text-gray-600">Total Correct:</span>
//                                         <span className="font-semibold">{SATCoachData?.total_correct || 0}</span>
//                                     </div>
//                                     <div className="flex justify-between items-center">
//                                         <span className="text-sm text-gray-600">Current Streak:</span>
//                                         <span className="font-semibold text-green-600 text-lg">
//                                             {SATCoachData?.current_streak || 0}
//                                         </span>
//                                     </div>
//                                 </div>
//                             </CardContent>
//                         </Card>

//                         {/* Weekly Performance Card */}
//                         <Card className="border-l-4 border-l-blue-500">
//                             <CardHeader className="pb-3">
//                                 <div className="flex items-center gap-2">
//                                     <Calendar className="h-4 w-4 text-blue-600" />
//                                     <CardTitle className="text-sm font-medium">Weekly Performance</CardTitle>
//                                 </div>
//                             </CardHeader>
//                             <CardContent>
//                                 <div className="space-y-3">
//                                     <div className="flex justify-between items-center">
//                                         <span className="text-sm text-gray-600">Weekly Accuracy:</span>
//                                         <span className="font-semibold text-lg">
//                                             {SATCoachData?.weekly_accuracy.toFixed(2) || 0}%
//                                         </span>
//                                     </div>
//                                     <div className="flex justify-between items-center">
//                                         <span className="text-sm text-gray-600">Weekly Attempted:</span>
//                                         <span className="font-semibold">
//                                             {SATCoachData?.weekly_attempted || 0}
//                                         </span>
//                                     </div>
//                                     <div className="flex justify-between items-center">
//                                         <span className="text-sm text-gray-600">Weekly Correct:</span>
//                                         <span className="font-semibold">
//                                             {SATCoachData?.weekly_correct || 0}
//                                         </span>
//                                     </div>
//                                     <div className="flex justify-between items-center">
//                                         <span className="text-sm text-gray-600">Avg Time/Question:</span>
//                                         <span className="font-semibold text-lg">
//                                             {SATCoachData?.avg_time_per_question || 0}s
//                                         </span>
//                                     </div>
//                                 </div>
//                             </CardContent>
//                         </Card>
//                     </div>

//                     <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-4">
//                         {/* Difficulty Breakdown Card */}
//                         <Card className="border-l-4 border-l-orange-500">
//                             <CardHeader className="pb-3">
//                                 <div className="flex items-center gap-2">
//                                     <TrendingUp className="h-4 w-4 text-orange-600" />
//                                     <CardTitle className="text-sm font-medium">Difficulty Breakdown</CardTitle>
//                                 </div>
//                             </CardHeader>
//                             <CardContent>
//                                 <div className="space-y-3">
//                                     {
//                                         SATCoachData?.difficulty_breakdown?.length === 0 ? (
//                                             <p className="text-gray-600 text-sm">No Difficulty breakdown data available</p>
//                                         ) : (
//                                             SATCoachData?.difficulty_breakdown?.map((item: any, index: any) => (
//                                                 <div key={index} className="p-4 bg-orange-50 rounded-lg border">
//                                                     {/* <div className="grid grid-cols-4 gap-4 text-sm"> */}
//                                                     <div className="flex justify-between items-center">
//                                                         <span className="font-medium capitalize">{item.difficulty}</span>
//                                                         {/* </div> */}
//                                                         <div className="text-center">
//                                                             <div className="font-semibold text-md">{item.correct}</div>
//                                                             <div className="text-gray-600 text-sm">Correct</div>
//                                                         </div>
//                                                         <div className="text-center">
//                                                             <div className="font-semibold text-md">{item.total}</div>
//                                                             <div className="text-gray-600 text-sm">Total</div>
//                                                         </div>
//                                                         <div className="text-center">
//                                                             <div className="font-semibold text-md">{item.percentage.toFixed(1)}%</div>
//                                                             <div className="text-gray-600 text-sm">Accuracy</div>
//                                                         </div>
//                                                     </div>
//                                                 </div>
//                                             ))
//                                         )

//                                     }
//                                 </div>
//                             </CardContent>
//                         </Card>

//                         {/* Time of Day Performance Card */}
//                         <Card className="border-l-4 border-l-green-500">
//                             <CardHeader className="pb-3">
//                                 <div className="flex items-center gap-2">
//                                     <Clock className="h-4 w-4 text-green-600" />
//                                     <CardTitle className="text-sm font-medium">Time of Day Performance</CardTitle>
//                                 </div>
//                             </CardHeader>
//                             <CardContent>
//                                 <div className="space-y-3">
//                                     {
//                                         SATCoachData?.time_of_day_performance?.length === 0 ? (
//                                             <p className="text-gray-600 text-sm ">No Time of Day Performace data available</p>
//                                         ) : (
//                                             SATCoachData?.time_of_day_performance?.map((period: any, index: any) => (
//                                                 <div key={index} className="p-4 bg-green-50 rounded-lg border">
//                                                     <div className="flex justify-between items-center">
//                                                         <div className="text-center">
//                                                             <h4 className="font-medium">{period.period}</h4>
//                                                         </div>
//                                                         <div className="text-center">
//                                                             <div className="font-semibold text-md">{period.accuracy.toFixed(2)}%</div>
//                                                             <div className="text-gray-600 text-sm">Accuracy</div>
//                                                         </div>
//                                                     </div>
//                                                 </div>
//                                             ))
//                                         )
//                                     }
//                                 </div>
//                             </CardContent>
//                         </Card>
//                     </div>
//                 </ScrollArea>
//             </div>
//         </>
//     )
// }
