"use client"

import { useState, useEffect } from "react"
import {
    Search,
    Mail,
    GraduationCap,
    Bot,
    PenTool,
    Target,
    Clock,
    TrendingUp,
    Calendar,
    FileText,
    School,
    BookOpen,
    Loader2,
    Users,
    Phone,
    Hash,
} from "lucide-react"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useQuery } from "@tanstack/react-query"
import { tryCatch } from "@/lib/try-catch"
import { fetchWithAuth } from "@/lib/api"
import { User } from "@/types/user"
import { useDebounce } from "@/hooks/use-debounce"
import RecommendedCollegesTab from "./tabs/recommended-colleges-tab"
import OllieTab from "./tabs/ollie-tab"
import EssayGenieTab from "./tabs/essay-genie-tab"
import SATCoach from "@/app/(dashboard)/sat-coach/page"
import SATCoachTab from "./tabs/sat-coach-tab"
import DetailsTab from "./tabs/details-tab"


export default function UsersDashboard() {
    const [selectedUser, setSelectedUser] = useState<User | undefined>(undefined)
    const [searchTerm, setSearchTerm] = useState("")

    const {
        data: usersResponse,
        isLoading,
        error,
    } = useQuery({
        queryKey: ["users", searchTerm],
        queryFn: async () => {
            let url = `${process.env.NEXT_PUBLIC_API_URL}/api/v1/users/grid?role=STUDENT&limit=50`

            if (searchTerm && searchTerm.trim()) {
                url += `&name=${encodeURIComponent(searchTerm.trim())}`
            }

            const response = await fetchWithAuth(url)

            if (!response.ok) {
                throw new Error("Failed to fetch Users")
            }

            const responseData = await response.json()
            return responseData
        },
    })

    const usersData = usersResponse?.data

    useEffect(() => {
        if (usersData && usersData.length > 0 && !selectedUser) {
            setSelectedUser(usersData[0])
        }
    }, [usersData, selectedUser])

    return (
        <div className="min-h-screen p-6">
            <div className="mx-auto max-w-7xl">
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-[600px]">
                    {/* Left Panel - User List */}
                    <Card className="lg:col-span-1 h-[600px] shadow-md">
                        <CardHeader className="pb-4">
                            <div className="relative">
                                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                                <Input
                                    placeholder="Search users..."
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value.toLowerCase())}
                                    className="pl-10"
                                />
                            </div>
                        </CardHeader>
                        <CardContent className="p-0">
                            <ScrollArea className="h-[500px]">
                                <div className="space-y-2 p-4 pt-0">
                                    {isLoading ? (
                                        <div className="flex justify-center items-center h-64">
                                            <Loader2 className="h-8 w-8 animate-spin text-primary" />
                                            <span className="ml-2">Loading Users...</span>
                                        </div>
                                    ) : error ? (
                                        <div className="flex justify-center items-center h-64">
                                            <span className="ml-2">Error loading users.</span>
                                        </div>
                                    ) : usersData?.length === 0 ? (
                                        <div className="flex justify-center items-center h-64">
                                            <span className="ml-2">No users found.</span>
                                        </div>
                                    ) : (
                                        usersData?.map((user: any) => (
                                            <div
                                                key={user.id}
                                                onClick={() => setSelectedUser(user)}
                                                className={`p-2 rounded-lg cursor-pointer transition-all duration-200 hover:bg-gray-50 ${selectedUser && selectedUser.id === user.id
                                                    ? "bg-blue-50 border-2 border-blue-200"
                                                    : "border-2 border-transparent"
                                                    }`}
                                            >
                                                <div className="flex items-center space-x-3">
                                                    <Avatar className="h-10 w-10">
                                                        <AvatarImage
                                                            src={`/placeholder.svg?height=40&width=40`}
                                                            alt={`${user.first_name} ${user.last_name}`}
                                                        />
                                                        <AvatarFallback>
                                                            {user.first_name?.toUpperCase()[0] || ''}
                                                            {user.last_name?.toUpperCase()[0] || ''}
                                                        </AvatarFallback>
                                                    </Avatar>
                                                    <div className="flex-1 min-w-0">
                                                        <p className="text-sm font-medium text-gray-900 truncate ">
                                                            {user.first_name} {user.last_name}
                                                        </p>
                                                        <p className="text-xs text-gray-500 truncate">{user.email}</p>
                                                    </div>
                                                </div>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </ScrollArea>
                        </CardContent>
                    </Card>


                    <div className="lg:col-span-2 space-y-6">
                        {/* User Details Card */}

                        {/* Tabs Section - Separate from User Details */}

                        <Tabs defaultValue="details" className="w-full pb-4 h-[600px]">
                            <ScrollArea className="w-full">
                                <TabsList className="flex  w-full justify-evenly mb-6 h-10 ">
                                    <TabsTrigger value="details" className="text-xs w-full md:text-md">
                                        Details
                                    </TabsTrigger>
                                    <TabsTrigger value="recommended-colleges" className="text-xs w-full md:text-md">
                                        Recommended Colleges
                                    </TabsTrigger>
                                    <TabsTrigger value="ollie" className="text-xs w-full md:text-md">
                                        Ollie
                                    </TabsTrigger>
                                    <TabsTrigger value="sat-coach" className="text-xs w-full md:text-md">
                                        SAT Coach
                                    </TabsTrigger>
                                    <TabsTrigger value="essay-genie" className="text-xs w-full md:text-md">
                                        Essay Genie
                                    </TabsTrigger>
                                </TabsList>
                                <ScrollBar orientation="horizontal" />
                            </ScrollArea>

                            <TabsContent value="details" className="mt-0">
                                {selectedUser && <DetailsTab userDetails={selectedUser} />}
                            </TabsContent>

                            <TabsContent value="recommended-colleges" className="mt-0">
                                {selectedUser && <RecommendedCollegesTab userDetails={selectedUser} />}
                            </TabsContent>

                            <TabsContent value="ollie" className="mt-0">
                                {selectedUser && <OllieTab userDetails={selectedUser} />}
                            </TabsContent>

                            <TabsContent value="sat-coach" className="mt-0">
                                {selectedUser && <SATCoachTab userDetails={selectedUser} />}
                            </TabsContent>

                            <TabsContent value="essay-genie" className="mt-0">
                                {selectedUser && <EssayGenieTab userDetails={selectedUser} />}
                            </TabsContent>
                        </Tabs>
                    </div>
                </div>
            </div>
        </div >
    )
}
