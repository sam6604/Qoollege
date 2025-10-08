export default function WIP() {
  return <div>WIP</div>;
}

// import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
// import { ScrollArea } from "@/components/ui/scroll-area";
// import { Button } from "@/components/ui/button";
// import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
// import { Badge } from "@/components/ui/badge";
// import { Separator } from "@/components/ui/separator";
// import { fetchWithAuth } from "@/lib/api";
// import { User } from "@/types/user";
// import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
// import {
//   PenTool,
//   School,
//   BookOpen,
//   FileText,
//   TrendingUp,
//   Target,
//   Loader2,
//   ChevronDown,
//   ChevronRight,
//   CheckCircle2,
//   Clock,
//   AlertCircle,
//   Eye,
//   Download,
//   Trash2,
//   AlertTriangle
// } from "lucide-react";
// import toast from "react-hot-toast";
// import { useState } from "react";
// import { format } from "date-fns";
// import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";

// interface UCQ {
//   id: string;
//   question: string;
//   answer: string | null;
//   is_answered: boolean;
//   created_at: string;
//   updated_at: string | null;
// }

// interface Draft {
//   id: string;
//   content: string;
//   created_at: string;
//   word_count: number;
// }

// interface PIQData {
//   piq_id: string;
//   submission_id: string;
//   question: string;
//   word_limit: number;
//   status: string;
//   generation_status: string | null;
//   ucqs: UCQ[];
//   drafts: Draft[];
//   stats: {
//     total_ucqs: number;
//     answered_ucqs: number;
//     total_drafts: number;
//   };
// }

// interface UniversityProgramData {
//   university_id: string;
//   university_name: string;
//   program_id: string;
//   program_name: string;
//   piqs: PIQData[];
// }

// export default function EssayGenieTab({ userDetails }: { userDetails: User }) {
//     const [expandedUniversities, setExpandedUniversities] = useState<Set<string>>(new Set());
//     const [expandedPIQs, setExpandedPIQs] = useState<Set<string>>(new Set());
//     const [viewingDraft, setViewingDraft] = useState<Draft | null>(null);
//     const [deletingPIQ, setDeletingPIQ] = useState<string | null>(null);
//     const queryClient = useQueryClient();

//     const { data: essayGenieData, isLoading } = useQuery({
//         queryKey: ["essayGenieDetailedData", userDetails.id],
//         queryFn: async () => {
//             const response = await fetchWithAuth(`${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/essay-genie/detailed?user_id=${userDetails.id}`);

//             if (!response.ok) {
//                 throw new Error("Essay Genie data fetch failed");
//             }

//             const result = await response.json();
//             return result as UniversityProgramData[];
//         },
//     })

//     const deletePIQMutation = useMutation({
//         mutationFn: async (piqId: string) => {
//             const response = await fetchWithAuth(
//                 `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/essay-genie/piq/${piqId}`,
//                 {
//                     method: 'DELETE',
//                 }
//             );

//             if (!response.ok) {
//                 throw new Error("Failed to delete PIQ");
//             }

//             return response.json();
//         },
//         onSuccess: (data) => {
//             // Invalidate and refetch the essay genie data
//             queryClient.invalidateQueries({ queryKey: ["essayGenieDetailedData", userDetails.id] });
//             toast.success(`PIQ deleted successfully. Removed ${data.deleted_counts.submissions} submissions, ${data.deleted_counts.ucqs} UCQs, and ${data.deleted_counts.drafts} drafts.`);
//         },
//         onError: (error) => {
//             toast.error("Failed to delete PIQ: " + error.message);
//         },
//     });

//     const handleDeletePIQ = async (piqId: string) => {
//         setDeletingPIQ(piqId);
//         try {
//             await deletePIQMutation.mutateAsync(piqId);
//         } finally {
//             setDeletingPIQ(null);
//         }
//     };

//     if (isLoading) {
//         return (
//             <div className="h-full flex items-center justify-center">
//                 <div className="text-center">
//                     <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto mb-2" />
//                     <p className="text-sm text-gray-600">Loading essay data...</p>
//                 </div>
//             </div>
//         )
//     }

//     const toggleUniversity = (universityKey: string) => {
//         const newExpanded = new Set(expandedUniversities);
//         if (newExpanded.has(universityKey)) {
//             newExpanded.delete(universityKey);
//         } else {
//             newExpanded.add(universityKey);
//         }
//         setExpandedUniversities(newExpanded);
//     };

//     const togglePIQ = (piqId: string) => {
//         const newExpanded = new Set(expandedPIQs);
//         if (newExpanded.has(piqId)) {
//             newExpanded.delete(piqId);
//         } else {
//             newExpanded.add(piqId);
//         }
//         setExpandedPIQs(newExpanded);
//     };

//     const getStatusBadge = (status: string) => {
//         const statusConfig = {
//             not_started: { color: "bg-gray-100 text-gray-700", icon: Clock, text: "Not Started" },
//             ucqs_generated: { color: "bg-blue-100 text-blue-700", icon: FileText, text: "UCQs Generated" },
//             in_progress: { color: "bg-yellow-100 text-yellow-700", icon: AlertCircle, text: "In Progress" },
//             ready_for_draft: { color: "bg-purple-100 text-purple-700", icon: Target, text: "Ready for Draft" },
//             completed: { color: "bg-green-100 text-green-700", icon: CheckCircle2, text: "Completed" }
//         };

//         const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.not_started;
//         const Icon = config.icon;

//         return (
//             <Badge className={`${config.color} border-0`}>
//                 <Icon className="h-3 w-3 mr-1" />
//                 {config.text}
//             </Badge>
//         );
//     };

//     if (!essayGenieData || essayGenieData.length === 0) {
//         return (
//             <div className="h-full flex items-center justify-center">
//                 <div className="text-center">
//                     <PenTool className="h-8 w-8 text-gray-400 mx-auto mb-2" />
//                     <p className="text-sm text-gray-600">No essay data available</p>
//                 </div>
//             </div>
//         )
//     }

//     return (
//         <Card className="h-full border shadow-sm flex flex-col">
//             {/* Header */}
//             <div className="flex items-center justify-between p-3 border-b bg-gray-50 rounded-t-lg">
//                 <div className="flex items-center gap-2">
//                     <PenTool className="h-4 w-4 text-gray-600" />
//                     <h3 className="text-sm font-medium text-gray-700">Essay Genie Progress</h3>
//                     <span className="text-xs text-gray-500 bg-gray-200 px-2 py-0.5 rounded-full">
//                         {essayGenieData.length} universities
//                     </span>
//                 </div>
//             </div>

//             {/* Content */}
//             <div className="flex-1 overflow-hidden">
//                 <ScrollArea className="h-full" type="always">
//                     <div className="p-3 space-y-3">
//                         {essayGenieData.map((universityData) => {
//                             const universityKey = `${universityData.university_id}_${universityData.program_id}`;
//                             const isExpanded = expandedUniversities.has(universityKey);
//                             const totalPIQs = universityData.piqs.length;
//                             const completedPIQs = universityData.piqs.filter(piq => piq.status === 'completed').length;

//                             return (
//                                 <Card key={universityKey} className="border border-gray-200">
//                                     <Collapsible open={isExpanded} onOpenChange={() => toggleUniversity(universityKey)}>
//                                         <CollapsibleTrigger asChild>
//                                             <CardHeader className="cursor-pointer hover:bg-gray-50 p-4">
//                                                 <div className="flex items-center justify-between">
//                                                     <div className="flex items-center gap-2">
//                                                         {isExpanded ?
//                                                             <ChevronDown className="h-4 w-4 text-gray-500" /> :
//                                                             <ChevronRight className="h-4 w-4 text-gray-500" />
//                                                         }
//                                                         <School className="h-4 w-4 text-orange-600" />
//                                                         <div>
//                                                             <h3 className="text-sm font-semibold text-gray-900">
//                                                                 {universityData.university_name}
//                                                             </h3>
//                                                             <p className="text-xs text-gray-600">
//                                                                 {universityData.program_name}
//                                                             </p>
//                                                         </div>
//                                                     </div>
//                                                     <div className="flex items-center gap-2">
//                                                         <div className="text-xs text-gray-600">
//                                                             {completedPIQs}/{totalPIQs} PIQs completed
//                                                         </div>
//                                                         {completedPIQs === totalPIQs && totalPIQs > 0 ?
//                                                             <CheckCircle2 className="h-4 w-4 text-green-600" /> :
//                                                             <Clock className="h-4 w-4 text-gray-400" />
//                                                         }
//                                                     </div>
//                                                 </div>
//                                             </CardHeader>
//                                         </CollapsibleTrigger>

//                                         <CollapsibleContent>
//                                             <CardContent className="pt-0 px-4 pb-4">
//                                                 <div className="space-y-3">
//                                                     {universityData.piqs.map((piq) => {
//                                                         const isPIQExpanded = expandedPIQs.has(piq.piq_id);

//                                                         return (
//                                                             <div key={piq.piq_id} className="border border-gray-100 rounded-lg">
//                                                                 <Collapsible open={isPIQExpanded} onOpenChange={() => togglePIQ(piq.piq_id)}>
//                                                                     <CollapsibleTrigger asChild>
//                                                                         <div className="cursor-pointer hover:bg-gray-50 p-3">
//                                                                             <div className="flex items-start justify-between">
//                                                                                 <div className="flex items-start gap-2 flex-1">
//                                                                                     {isPIQExpanded ?
//                                                                                         <ChevronDown className="h-3 w-3 text-gray-500 mt-0.5" /> :
//                                                                                         <ChevronRight className="h-3 w-3 text-gray-500 mt-0.5" />
//                                                                                     }
//                                                                                     <div className="flex-1">
//                                                                                         <p className="text-sm text-gray-900 line-clamp-2">
//                                                                                             {piq.question}
//                                                                                         </p>
//                                                                                         {piq.word_limit && (
//                                                                                             <p className="text-xs text-gray-500 mt-1">
//                                                                                                 Word limit: {piq.word_limit}
//                                                                                             </p>
//                                                                                         )}
//                                                                                     </div>
//                                                                                 </div>
//                                                                                 <div className="flex items-center gap-2 ml-2">
//                                                                                     {getStatusBadge(piq.status)}
//                                                                                     <AlertDialog>
//                                                                                         <AlertDialogTrigger asChild>
//                                                                                             <Button
//                                                                                                 variant="ghost"
//                                                                                                 size="sm"
//                                                                                                 className="h-6 w-6 p-0 text-red-600 hover:text-red-700 hover:bg-red-50"
//                                                                                                 onClick={(e) => e.stopPropagation()}
//                                                                                                 disabled={deletingPIQ === piq.piq_id}
//                                                                                             >
//                                                                                                 {deletingPIQ === piq.piq_id ? (
//                                                                                                     <Loader2 className="h-3 w-3 animate-spin" />
//                                                                                                 ) : (
//                                                                                                     <Trash2 className="h-3 w-3" />
//                                                                                                 )}
//                                                                                             </Button>
//                                                                                         </AlertDialogTrigger>
//                                                                                         <AlertDialogContent onClick={(e) => e.stopPropagation()}>
//                                                                                             <AlertDialogHeader>
//                                                                                                 <AlertDialogTitle className="flex items-center gap-2">
//                                                                                                     <AlertTriangle className="h-5 w-5 text-red-500" />
//                                                                                                     Delete PIQ Question
//                                                                                                 </AlertDialogTitle>
//                                                                                                 <AlertDialogDescription asChild>
//                                                                                                     <div>
//                                                                                                         <p>Are you sure you want to delete this PIQ question?</p>
//                                                                                                         <br />
//                                                                                                         <p><strong>This will permanently delete:</strong></p>
//                                                                                                         <ul className="list-disc list-inside mt-2 space-y-1">
//                                                                                                             <li>The PIQ question: "{piq.question.substring(0, 100)}..."</li>
//                                                                                                             <li>All {piq.stats.total_ucqs} associated UCQ questions and answers</li>
//                                                                                                             <li>All {piq.stats.total_drafts} generated essay drafts</li>
//                                                                                                             <li>The submission record for this user</li>
//                                                                                                         </ul>
//                                                                                                         <br />
//                                                                                                         <p className="text-red-600 font-semibold">This action cannot be undone.</p>
//                                                                                                     </div>
//                                                                                                 </AlertDialogDescription>
//                                                                                             </AlertDialogHeader>
//                                                                                             <AlertDialogFooter>
//                                                                                                 <AlertDialogCancel onClick={(e) => e.stopPropagation()}>Cancel</AlertDialogCancel>
//                                                                                                 <AlertDialogAction
//                                                                                                     onClick={(e) => {
//                                                                                                         e.stopPropagation();
//                                                                                                         handleDeletePIQ(piq.piq_id);
//                                                                                                     }}
//                                                                                                     className="bg-red-600 hover:bg-red-700"
//                                                                                                     disabled={deletingPIQ === piq.piq_id}
//                                                                                                 >
//                                                                                                     {deletingPIQ === piq.piq_id ? (
//                                                                                                         <>
//                                                                                                             <Loader2 className="h-4 w-4 animate-spin mr-2" />
//                                                                                                             Deleting...
//                                                                                                         </>
//                                                                                                     ) : (
//                                                                                                         "Delete PIQ"
//                                                                                                     )}
//                                                                                                 </AlertDialogAction>
//                                                                                             </AlertDialogFooter>
//                                                                                         </AlertDialogContent>
//                                                                                     </AlertDialog>
//                                                                                 </div>
//                                                                             </div>
//                                                                         </div>
//                                                                     </CollapsibleTrigger>

//                                                                     <CollapsibleContent>
//                                                                         <div className="px-3 pb-3">
//                                                                             <Separator className="mb-3" />

//                                                                             {/* PIQ Stats */}
//                                                                             <div className="grid grid-cols-3 gap-2 mb-3">
//                                                                                 <div className="text-center p-2 bg-blue-50 rounded border border-blue-100">
//                                                                                     <div className="text-sm font-bold text-blue-600">
//                                                                                         {piq.stats.total_ucqs}
//                                                                                     </div>
//                                                                                     <div className="text-xs text-gray-500">UCQs</div>
//                                                                                 </div>
//                                                                                 <div className="text-center p-2 bg-green-50 rounded border border-green-100">
//                                                                                     <div className="text-sm font-bold text-green-600">
//                                                                                         {piq.stats.answered_ucqs}
//                                                                                     </div>
//                                                                                     <div className="text-xs text-gray-500">Answered</div>
//                                                                                 </div>
//                                                                                 <div className="text-center p-2 bg-purple-50 rounded border border-purple-100">
//                                                                                     <div className="text-sm font-bold text-purple-600">
//                                                                                         {piq.stats.total_drafts}
//                                                                                     </div>
//                                                                                     <div className="text-xs text-gray-500">Drafts</div>
//                                                                                 </div>
//                                                                             </div>

//                                                                             {/* UCQs */}
//                                                                             {piq.ucqs.length > 0 && (
//                                                                                 <div className="mb-3">
//                                                                                     <h4 className="text-xs font-semibold text-gray-700 mb-2">User Context Questions</h4>
//                                                                                     <div className="space-y-2">
//                                                                                         {piq.ucqs.map((ucq, index) => (
//                                                                                             <div key={ucq.id} className="bg-gray-50 rounded p-2">
//                                                                                                 <div className="flex items-start justify-between mb-1">
//                                                                                                     <p className="text-xs text-gray-700 flex-1">
//                                                                                                         {index + 1}. {ucq.question}
//                                                                                                     </p>
//                                                                                                     {ucq.is_answered ?
//                                                                                                         <CheckCircle2 className="h-3 w-3 text-green-600 ml-2 flex-shrink-0" /> :
//                                                                                                         <Clock className="h-3 w-3 text-gray-400 ml-2 flex-shrink-0" />
//                                                                                                     }
//                                                                                                 </div>
//                                                                                                 {ucq.answer && (
//                                                                                                     <div className="mt-1 p-2 bg-white rounded border">
//                                                                                                         <p className="text-xs text-gray-600 line-clamp-3">
//                                                                                                             {ucq.answer}
//                                                                                                         </p>
//                                                                                                     </div>
//                                                                                                 )}
//                                                                                                 {ucq.updated_at && (
//                                                                                                     <p className="text-xs text-gray-400 mt-1">
//                                                                                                         Updated: {format(new Date(ucq.updated_at), "MMM d, yyyy 'at' h:mm a")}
//                                                                                                     </p>
//                                                                                                 )}
//                                                                                             </div>
//                                                                                         ))}
//                                                                                     </div>
//                                                                                 </div>
//                                                                             )}

//                                                                             {/* Drafts */}
//                                                                             {piq.drafts.length > 0 && (
//                                                                                 <div>
//                                                                                     <h4 className="text-xs font-semibold text-gray-700 mb-2">Generated Drafts</h4>
//                                                                                     <div className="grid gap-2">
//                                                                                         {piq.drafts.map((draft, index) => (
//                                                                                             <div key={draft.id} className="bg-purple-50 rounded p-2 border border-purple-100">
//                                                                                                 <div className="flex items-center justify-between mb-1">
//                                                                                                     <div className="flex items-center gap-2">
//                                                                                                         <span className="text-xs font-medium text-purple-700">
//                                                                                                             Draft {index + 1}
//                                                                                                         </span>
//                                                                                                         <span className="text-xs text-gray-500">
//                                                                                                             {draft.word_count} words
//                                                                                                         </span>
//                                                                                                     </div>
//                                                                                                     <Button
//                                                                                                         variant="ghost"
//                                                                                                         size="sm"
//                                                                                                         className="h-6 px-2 text-xs"
//                                                                                                         onClick={() => setViewingDraft(draft)}
//                                                                                                     >
//                                                                                                         <Eye className="h-3 w-3 mr-1" />
//                                                                                                         View
//                                                                                                     </Button>
//                                                                                                 </div>
//                                                                                                 <p className="text-xs text-gray-600 line-clamp-2">
//                                                                                                     {draft.content.substring(0, 150)}...
//                                                                                                 </p>
//                                                                                                 <p className="text-xs text-gray-400 mt-1">
//                                                                                                     Created: {format(new Date(draft.created_at), "MMM d, yyyy 'at' h:mm a")}
//                                                                                                 </p>
//                                                                                             </div>
//                                                                                         ))}
//                                                                                     </div>
//                                                                                 </div>
//                                                                             )}
//                                                                         </div>
//                                                                     </CollapsibleContent>
//                                                                 </Collapsible>
//                                                             </div>
//                                                         );
//                                                     })}
//                                                 </div>
//                                             </CardContent>
//                                         </CollapsibleContent>
//                                     </Collapsible>
//                                 </Card>
//                             );
//                         })}
//                     </div>
//                 </ScrollArea>
//             </div>

//             {/* Draft Modal */}
//             {viewingDraft && (
//                 <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
//                     <div className="bg-white rounded-lg p-6 max-w-4xl max-h-[80vh] overflow-auto m-4">
//                         <div className="flex items-center justify-between mb-4">
//                             <h3 className="text-lg font-semibold">Essay Draft</h3>
//                             <div className="flex items-center gap-2">
//                                 <span className="text-sm text-gray-500">
//                                     {viewingDraft.word_count} words
//                                 </span>
//                                 <Button
//                                     variant="ghost"
//                                     size="sm"
//                                     onClick={() => setViewingDraft(null)}
//                                 >
//                                     Close
//                                 </Button>
//                             </div>
//                         </div>
//                         <div className="prose prose-sm max-w-none">
//                             <pre className="whitespace-pre-wrap text-sm text-gray-700 leading-relaxed">
//                                 {viewingDraft.content}
//                             </pre>
//                         </div>
//                         <div className="mt-4 pt-4 border-t text-xs text-gray-400">
//                             Created: {format(new Date(viewingDraft.created_at), "MMMM d, yyyy 'at' h:mm a")}
//                         </div>
//                     </div>
//                 </div>
//             )}
//         </Card>
//     )
// }
