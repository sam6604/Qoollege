export default function WIP() {
  return <div>WIP</div>;
}

//
// "use client"

// import { useState, useEffect } from "react"
// import { useRouter, useSearchParams } from "next/navigation"
// import {
//     Search,
//     GraduationCap,
//     Bot,
//     PenTool,
//     Loader2,
// } from "lucide-react"
// import { Input } from "@/components/ui/input"
// import { Button } from "@/components/ui/button"
// import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
// import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
// import { useQuery, useQueryClient } from "@tanstack/react-query"
// import { fetchWithAuth } from "@/lib/api"
// import { User } from "@/types/user"
// import { useDebounce } from "@/hooks/use-debounce"
// import OverviewTab from "./tabs/overview-tab"
// import OllieTab from "./tabs/ollie-tab"
// import EssayGenieTab from "./tabs/essay-genie-tab"

// export default function UsersDashboard() {
//     const router = useRouter()
//     const searchParams = useSearchParams()
//     const queryClient = useQueryClient()

//     // Initialize state from URL parameters
//     const [selectedUser, setSelectedUser] = useState<User | undefined>(undefined)
//     const [searchInput, setSearchInput] = useState(searchParams.get('search') || "")
//     const [currentPage, setCurrentPage] = useState(parseInt(searchParams.get('page') || '1'))
//     const [pageSize, setPageSize] = useState(parseInt(searchParams.get('pageSize') || '50'))

//     // Debounce search input with 500ms delay
//     const debouncedSearchTerm = useDebounce(searchInput, 500)

//     // Function to update URL parameters
//     const updateUrlParams = (params: { search?: string; page?: number; pageSize?: number }) => {
//         const newSearchParams = new URLSearchParams(searchParams.toString())

//         if (params.search !== undefined) {
//             if (params.search.trim()) {
//                 newSearchParams.set('search', params.search)
//             } else {
//                 newSearchParams.delete('search')
//             }
//         }

//         if (params.page !== undefined) {
//             if (params.page > 1) {
//                 newSearchParams.set('page', params.page.toString())
//             } else {
//                 newSearchParams.delete('page')
//             }
//         }

//         if (params.pageSize !== undefined) {
//             if (params.pageSize !== 50) {
//                 newSearchParams.set('pageSize', params.pageSize.toString())
//             } else {
//                 newSearchParams.delete('pageSize')
//             }
//         }

//         const newUrl = `${window.location.pathname}?${newSearchParams.toString()}`
//         router.replace(newUrl, { scroll: false })
//     }

//     // Only include search term in query if it's at least 2 characters
//     const effectiveSearchTerm = debouncedSearchTerm.trim().length >= 2 ? debouncedSearchTerm : ""

//     const {
//         data: usersResponse,
//         isLoading,
//         error,
//     } = useQuery({
//         queryKey: ["users", effectiveSearchTerm, currentPage, pageSize],
//         queryFn: async () => {
//             const skip = (currentPage - 1) * pageSize
//             let url = `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/users/grid?limit=${pageSize}&skip=${skip}`

//             if (effectiveSearchTerm) {
//                 url += `&name=${encodeURIComponent(effectiveSearchTerm.trim())}`
//             }

//             const response = await fetchWithAuth(url)

//             if (!response.ok) {
//                 throw new Error("Failed to fetch Users")
//             }

//             const responseData = await response.json()
//             return responseData
//         },
//     })

//     const usersData = usersResponse?.data

//     useEffect(() => {
//         if (usersData && usersData.length > 0 && !selectedUser) {
//             setSelectedUser(usersData[0])
//         }
//     }, [usersData, selectedUser])

//     // Update URL when debounced search term changes
//     useEffect(() => {
//         const currentUrlSearch = searchParams.get('search') || ''
//         if (debouncedSearchTerm !== currentUrlSearch) {
//             const newSearchParams = new URLSearchParams(searchParams.toString())

//             if (debouncedSearchTerm.trim()) {
//                 newSearchParams.set('search', debouncedSearchTerm)
//             } else {
//                 newSearchParams.delete('search')
//             }
//             newSearchParams.set('page', '1')

//             const newUrl = `${window.location.pathname}?${newSearchParams.toString()}`
//             router.replace(newUrl, { scroll: false })
//         }
//     // eslint-disable-next-line react-hooks/exhaustive-deps
//     }, [debouncedSearchTerm])

//     // Sync state with URL parameters when URL changes (except for search which is handled above)
//     useEffect(() => {
//         const urlSearch = searchParams.get('search') || ""
//         const urlPage = parseInt(searchParams.get('page') || '1')
//         const urlPageSize = parseInt(searchParams.get('pageSize') || '50')

//         if (urlSearch !== searchInput) setSearchInput(urlSearch)
//         if (urlPage !== currentPage) setCurrentPage(urlPage)
//         if (urlPageSize !== pageSize) setPageSize(urlPageSize)
//     // eslint-disable-next-line react-hooks/exhaustive-deps
//     }, [searchParams])

//     const handleUserDeleted = () => {
//         // Invalidate and refetch the users query to update the list
//         queryClient.invalidateQueries({ queryKey: ["users"] })

//         // Clear the selected user if it was the deleted user
//         setSelectedUser(undefined)
//     }

//     return (
//         <div className="h-[calc(100vh-5rem)] w-full flex flex-col overflow-hidden mt-4">
//             {/* Main content container */}
//             <div className="flex-1 flex overflow-hidden py-4 gap-4 min-h-0">
//                 {/* Left side - Student list (320px width) */}
//                 <div className="w-80 flex flex-col bg-white rounded-lg border shadow-sm min-h-0">
//                     {/* Header - fixed at top */}
//                     <div className="flex-shrink-0 p-4 border-b bg-gray-50 rounded-t-lg">
//                         <div className="flex items-center justify-between mb-3">
//                             <h3 className="text-sm font-semibold text-gray-700">Students</h3>
//                             <span className="text-xs text-gray-500">
//                                 {usersResponse?.total_count || 0} total
//                             </span>
//                         </div>

//                         {/* Search */}
//                         <div className="relative mb-3">
//                             <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
//                             <Input
//                                 placeholder="Search name or email (min 2 chars)..."
//                                 value={searchInput}
//                                 onChange={(e) => {
//                                     const newSearchInput = e.target.value.toLowerCase()
//                                     setSearchInput(newSearchInput)
//                                     if (newSearchInput.length > 0 && searchInput.length === 0) {
//                                         setCurrentPage(1)
//                                     }
//                                 }}
//                                 className="pl-10 h-8 text-xs"
//                             />
//                         </div>

//                         {/* Search status */}
//                         {searchInput.length > 0 && searchInput.length < 2 && (
//                             <p className="text-xs text-amber-600 mb-2">
//                                 Enter at least 2 characters to search
//                             </p>
//                         )}
//                         {searchInput !== debouncedSearchTerm && searchInput.length >= 2 && (
//                             <p className="text-xs text-gray-500 mb-2 flex items-center gap-1">
//                                 <Loader2 className="h-3 w-3 animate-spin" />
//                                 Searching...
//                             </p>
//                         )}

//                         {/* Stats legend */}
//                         <div className="text-xs text-gray-400 mb-3">
//                             <div className="flex items-center gap-3 justify-center">
//                                 <div className="flex items-center gap-1">
//                                     <GraduationCap className="h-3 w-3 text-blue-500" />
//                                     <span>Reco</span>
//                                 </div>
//                                 <div className="flex items-center gap-1">
//                                     <Bot className="h-3 w-3 text-green-500" />
//                                     <span>Ollie</span>
//                                 </div>
//                                 <div className="flex items-center gap-1">
//                                     <PenTool className="h-3 w-3 text-purple-500" />
//                                     <span>Essay</span>
//                                 </div>
//                             </div>
//                         </div>

//                         {/* Pagination */}
//                         <div className="flex items-center justify-between text-xs">
//                             <div className="flex items-center gap-1">
//                                 <Button
//                                     variant="outline"
//                                     size="sm"
//                                     className="h-6 w-6 p-0"
//                                     onClick={() => {
//                                         const newPage = Math.max(1, currentPage - 1)
//                                         setCurrentPage(newPage)
//                                         updateUrlParams({ page: newPage })
//                                     }}
//                                     disabled={currentPage === 1}
//                                 >
//                                     ‹
//                                 </Button>
//                                 <span className="font-mono text-xs px-2">
//                                     {currentPage}/{usersResponse?.total_pages || 1}
//                                 </span>
//                                 <Button
//                                     variant="outline"
//                                     size="sm"
//                                     className="h-6 w-6 p-0"
//                                     onClick={() => {
//                                         const newPage = Math.min(usersResponse?.total_pages || 1, currentPage + 1)
//                                         setCurrentPage(newPage)
//                                         updateUrlParams({ page: newPage })
//                                     }}
//                                     disabled={currentPage >= (usersResponse?.total_pages || 1)}
//                                 >
//                                     ›
//                                 </Button>
//                             </div>

//                             <Select value={pageSize.toString()} onValueChange={(value) => {
//                                 const newPageSize = Number(value)
//                                 setPageSize(newPageSize)
//                                 setCurrentPage(1)
//                                 updateUrlParams({ pageSize: newPageSize, page: 1 })
//                             }}>
//                                 <SelectTrigger className="h-6 w-16 text-xs">
//                                     <SelectValue />
//                                 </SelectTrigger>
//                                 <SelectContent>
//                                     <SelectItem value="25">25</SelectItem>
//                                     <SelectItem value="50">50</SelectItem>
//                                     <SelectItem value="100">100</SelectItem>
//                                 </SelectContent>
//                             </Select>
//                         </div>
//                     </div>

//                     {/* Student list - scrollable */}
//                     <div className="flex-1 overflow-auto min-h-0">
//                         <div className="p-2 space-y-1">
//                             {isLoading ? (
//                                 <div className="flex justify-center items-center h-64">
//                                     <Loader2 className="h-8 w-8 animate-spin text-primary" />
//                                     <span className="ml-2 text-sm">Loading...</span>
//                                 </div>
//                             ) : error ? (
//                                 <div className="flex justify-center items-center h-64">
//                                     <span className="text-sm text-red-500">Error loading users</span>
//                                 </div>
//                             ) : usersData?.length === 0 ? (
//                                 <div className="flex justify-center items-center h-64">
//                                     <span className="text-sm text-gray-500">No users found</span>
//                                 </div>
//                             ) : (
//                                 usersData?.map((user: any) => {
//                                     const submittedDate = user.submitted_at ? new Date(user.submitted_at) : null;
//                                     const formattedDate = submittedDate ?
//                                         `${submittedDate.getDate().toString().padStart(2, '0')}/${(submittedDate.getMonth() + 1).toString().padStart(2, '0')}/${submittedDate.getFullYear().toString().slice(-2)}`
//                                         : 'N/A';

//                                     return (
//                                         <div
//                                             key={user.id}
//                                             onClick={() => setSelectedUser(user)}
//                                             className={`p-3 rounded-md cursor-pointer transition-all duration-200 hover:bg-gray-50 border ${
//                                                 selectedUser && selectedUser.id === user.id
//                                                     ? "bg-blue-50 border-blue-200 shadow-sm"
//                                                     : "border-transparent hover:border-gray-200"
//                                             }`}
//                                         >
//                                             <div className="space-y-1">
//                                                 <div className="flex items-start justify-between">
//                                                     <div className="flex-1 min-w-0">
//                                                         <p className="text-xs font-medium text-gray-900 truncate">
//                                                             {user.first_name} {user.last_name}
//                                                         </p>
//                                                         <p className="text-xs text-gray-500 truncate">
//                                                             {user.email}
//                                                         </p>
//                                                     </div>
//                                                     <span className="text-xs text-gray-400 ml-2 flex-shrink-0">
//                                                         {formattedDate}
//                                                     </span>
//                                                 </div>
//                                                 <div className="flex items-center gap-3">
//                                                     <div className="flex items-center gap-1">
//                                                         <GraduationCap className="h-3 w-3 text-blue-500" />
//                                                         <span className="text-xs text-gray-600">
//                                                             {user.recommendations_count || 0}
//                                                         </span>
//                                                     </div>
//                                                     <div className="flex items-center gap-1">
//                                                         <Bot className="h-3 w-3 text-green-500" />
//                                                         <span className="text-xs text-gray-600">
//                                                             {user.ollie_conversations_count || 0}
//                                                         </span>
//                                                     </div>
//                                                     <div className="flex items-center gap-1">
//                                                         <PenTool className="h-3 w-3 text-purple-500" />
//                                                         <span className="text-xs text-gray-600">
//                                                             {user.essay_submissions_count || 0}
//                                                         </span>
//                                                     </div>
//                                                 </div>
//                                             </div>
//                                         </div>
//                                     )
//                                 })
//                             )}
//                         </div>
//                     </div>
//                 </div>

//                 {/* Right side - Tab content (75% width) */}
//                 <div className="flex-1 flex flex-col min-w-0 min-h-0">
//                     <Tabs defaultValue="overview" className="flex flex-col h-full">
//                         {/* Tab navigation - fixed at top */}
//                         <TabsList className="grid w-full grid-cols-3 mb-4 flex-shrink-0">
//                             <TabsTrigger value="overview" className="text-xs">
//                                 Overview & Recommendations
//                             </TabsTrigger>
//                             <TabsTrigger value="ollie" className="text-xs">
//                                 Ollie
//                             </TabsTrigger>
//                             <TabsTrigger value="essay-genie" className="text-xs">
//                                 Essay Genie
//                             </TabsTrigger>
//                         </TabsList>

//                         {/* Tab content - scrollable area */}
//                         <div className="flex-1 overflow-hidden min-h-0">
//                             <TabsContent value="overview" className="h-full m-0 data-[state=active]:flex data-[state=active]:flex-col">
//                                 <div className="flex-1 overflow-auto min-h-0">
//                                     {selectedUser && <OverviewTab userDetails={selectedUser} onUserDeleted={handleUserDeleted} />}
//                                 </div>
//                             </TabsContent>

//                             <TabsContent value="ollie" className="h-full m-0 data-[state=active]:flex data-[state=active]:flex-col">
//                                 <div className="flex-1 overflow-auto min-h-0">
//                                     {selectedUser && <OllieTab userDetails={selectedUser} />}
//                                 </div>
//                             </TabsContent>

//                             <TabsContent value="essay-genie" className="h-full m-0 data-[state=active]:flex data-[state=active]:flex-col">
//                                 <div className="flex-1 overflow-auto min-h-0">
//                                     {selectedUser && <EssayGenieTab userDetails={selectedUser} />}
//                                 </div>
//                             </TabsContent>
//                         </div>
//                     </Tabs>
//                 </div>
//             </div>
//         </div>
//     )
// }
