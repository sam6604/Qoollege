"use client"

import { useEffect, useState } from "react"
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { fetchWithAuth } from "@/lib/api"
import { User } from "@/types/user"
import { ScrollArea } from "@/components/ui/scroll-area"
import DashboardSkeleton from "@/components/admin/dashboard/dashboard-skeleton"
import toast from "react-hot-toast"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { DailyAverages, DailyRunRate, PublishRate, StateMetrics, SummaryType, UserAssignment } from "@/types/admin-dashboard"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { format } from "date-fns"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { CalendarIcon } from "lucide-react"
import { Badge } from "@/components/ui/badge"

export default function DashboardPage() {
    const [loading, setLoading] = useState(true)

    const [summary, setSummary] = useState<SummaryType>({
        total_scraped: 0,
        total_assigned: 0,
        requested_for_approval: 0,
        published_universities: 0,
    })

    const [dailyRunRate, setDailyRunRate] = useState<DailyRunRate[]>([])
    const [stateMetrics, setStateMetrics] = useState<StateMetrics[]>([])
    const [dailyAverages, setDailyAverages] = useState<DailyAverages>({
        new_university_daily_avg: 0,
        published_university_daily_avg: 0
    })
    const [publishRate, setPublishRate] = useState<PublishRate>({
        publish_rate: 0,
        status: ""
    })
    const [userAssignment, setUserAssignment] = useState<UserAssignment[]>([])
    const [assignmentHeatMap, setAssignmentHeatMap] = useState([])
    const [users, setUsers] = useState<User[]>([])

    const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
    const [validatorRunRateData, setValidatorRunRateData] = useState<Record<string, any[]>>({});


    const leaderboardData = {
        "2025-06-04": [
            { name: "Alex", score: 1480, rank: 1 },
            { name: "Jamie", score: 1450, rank: 2 },
            { name: "Taylor", score: 1420, rank: 3 },
            { name: "Jordan", score: 1390, rank: 4 },
            { name: "Casey", score: 1370, rank: 5 },
            { name: "Riley", score: 1350, rank: 6 },
            { name: "Morgan", score: 1330, rank: 7 },
            { name: "Quinn", score: 1310, rank: 8 },
            { name: "Avery", score: 1290, rank: 9 },
            { name: "Drew", score: 1270, rank: 10 },
        ],
        "2025-06-03": [
            { name: "Jamie", score: 1460, rank: 1 },
            { name: "Alex", score: 1440, rank: 2 },
            { name: "Casey", score: 1430, rank: 3 },
            { name: "Taylor", score: 1410, rank: 4 },
            { name: "Jordan", score: 1380, rank: 5 },
            { name: "Quinn", score: 1360, rank: 6 },
            { name: "Riley", score: 1340, rank: 7 },
            { name: "Morgan", score: 1320, rank: 8 },
            { name: "Drew", score: 1300, rank: 9 },
            { name: "Avery", score: 1280, rank: 10 },
        ],
        "2025-06-02": [
            { name: "Casey", score: 1470, rank: 1 },
            { name: "Jamie", score: 1440, rank: 2 },
            { name: "Taylor", score: 1430, rank: 3 },
            { name: "Alex", score: 1420, rank: 4 },
            { name: "Quinn", score: 1400, rank: 5 },
            { name: "Jordan", score: 1370, rank: 6 },
            { name: "Riley", score: 1330, rank: 7 },
            { name: "Drew", score: 1320, rank: 8 },
            { name: "Morgan", score: 1310, rank: 9 },
            { name: "Avery", score: 1270, rank: 10 },
        ],
        "2025-06-01": [
            { name: "Taylor", score: 1450, rank: 1 },
            { name: "Casey", score: 1440, rank: 2 },
            { name: "Jamie", score: 1430, rank: 3 },
            { name: "Quinn", score: 1410, rank: 4 },
            { name: "Alex", score: 1390, rank: 5 },
            { name: "Jordan", score: 1360, rank: 6 },
            { name: "Drew", score: 1340, rank: 7 },
            { name: "Riley", score: 1320, rank: 8 },
            { name: "Morgan", score: 1300, rank: 9 },
            { name: "Avery", score: 1260, rank: 10 },
        ],
    }

    const CustomTooltip = ({ active, payload }: any) => {
        if (active && payload && payload.length) {
            return (
                <div className="bg-white p-3 border rounded-md shadow-md">
                    <p className="font-medium">{`${payload[0].payload.name}`}</p>
                    <p className="text-sm text-gray-600">{`Score: ${payload[0].value}`}</p>
                    <p className="text-sm text-gray-600">{`Rank: #${payload[0].payload.rank}`}</p>
                </div>
            )
        }
        return null
    }

    const today = new Date()
    const todayFormatted = format(today, "yyyy-MM-dd")

    const availableDates = Object.keys(leaderboardData).sort().reverse()
    const defaultDate = availableDates.includes(todayFormatted) ? todayFormatted : availableDates[0]

    const [date, setDate] = useState<Date | undefined>(new Date(defaultDate))

    const getDataForDate = (selectedDate: Date | undefined) => {
        if (!selectedDate) return []
        const dateKey = format(selectedDate, "yyyy-MM-dd")
        return leaderboardData[dateKey as keyof typeof leaderboardData] || []
    }

    const currentData = getDataForDate(date).sort((a, b) => b.score - a.score)

    // Check if we have data for the selected date
    const hasDataForDate = date ? Object.keys(leaderboardData).includes(format(date, "yyyy-MM-dd")) : false

    // Get available dates as Date objects for the calendar
    const availableDatesAsObjects = availableDates.map((dateStr) => new Date(dateStr))

    const formatHeatmapData = (rawData: any) => {
        return rawData.map((entry: any) => {
            const totalAssigned = entry.daily.reduce((a: any, b: any) => a + b, 0);
            return {
                validator: entry.validator,
                assigned: totalAssigned,
                published: Math.floor(totalAssigned * 0.6) // dummy value or real if available
            };
        })
            .filter((entry: any) =>
                (entry.assigned && entry.assigned > 0) ||
                (entry.published && entry.published > 0)
            );
    };

    const formatValidatorDailyRunRate = (rawData: any[]) => {
        return rawData
            .map((entry: any) => {
                // Map each daily count to a date + published object
                const dailyData = entry.daily.map((count: number, index: number) => ({
                    date: new Date(Date.now() - (14 - index) * 86400000).toISOString(),
                    published: count,
                }));

                return {
                    validator: entry.validator,
                    data: dailyData,
                };
            })
            .filter(Boolean); // remove nulls
    };



    useEffect(() => {
        async function getUsers() {
            try {
                const response = await fetchWithAuth(
                    `${process.env.NEXT_PUBLIC_API_URL}/api/v1/users/grid?role=STAFF&skip=0&limit=100`,
                    {
                        method: "GET",
                    },
                )

                if (!response.ok) {
                    const errorData = await response.text()
                    console.error("Error loading users:", errorData)
                    throw new Error("Failed to fetch users")
                }

                const result = await response.json()
                setUsers(result.data)
            } catch (error) {
                toast.error(error || "Something went wrong")
                console.error("getUsers Error", error)
            }
        }

        async function getSummary() {
            try {
                setLoading(true)
                const response = await fetchWithAuth(
                    `${process.env.NEXT_PUBLIC_API_URL}/api/v1/university/dashboard/summary`,
                    {
                        method: "GET",
                    }
                );

                if (!response.ok) {
                    const errorData = await response.text()
                    console.error("Error loading Summary:", errorData)
                }

                const result = await response.json()
                setSummary(result)
            } catch (error) {
                console.error("getSummary error:", error);
                toast.error(error || "Something went wrong");
            } finally {
                setLoading(false)
            }
        }

        async function getUserAssignmentTable() {
            try {
                setLoading(true)
                const response = await fetchWithAuth(
                    `${process.env.NEXT_PUBLIC_API_URL}/api/v1/university/dashboard/user-assignment-table`,
                    {
                        method: "GET",
                    }
                );

                if (!response.ok) {
                    const errorData = await response.text()
                    console.error("Error loading user assignment table data:", errorData)
                    throw new Error("Failed to load user assignment table data")
                }

                const result = await response.json()
                setUserAssignment(result)
            } catch (error) {
                console.error("getUserAssignmentTable error:", error);
                toast.error(error || "Something went wrong");
            } finally {
                setLoading(false)
            }
        }

        async function getAssignmentHeatMap() {
            try {
                setLoading(true)
                const response = await fetchWithAuth(
                    `${process.env.NEXT_PUBLIC_API_URL}/api/v1/university/dashboard/assignment-heatmap`,
                    { method: "GET" }
                );

                if (!response.ok) {
                    const errorData = await response.text();
                    console.error("Error loading assignment heatmap:", errorData);
                    throw new Error("Failed to load assignment heatmap");
                }

                const result = await response.json();
                const formatted = formatHeatmapData(result)
                setAssignmentHeatMap(formatted)
            } catch (error) {
                console.error("getAssignmentHeatMap error:", error);
                toast.error(error || "Something went wrong");
            } finally {
                setLoading(false)
            }
        }

        async function getStateMetrics() {
            try {
                setLoading(true)
                const response = await fetchWithAuth(
                    `${process.env.NEXT_PUBLIC_API_URL}/api/v1/university/dashboard/state-metrics`,
                    { method: "GET" }
                );

                if (!response.ok) {
                    const errorData = await response.text();
                    console.error("Error loading state metrics:", errorData);
                    throw new Error("Failed to load state metrics");
                }

                const result = await response.json();
                setStateMetrics(result)
            } catch (error) {
                console.error("getStateMetrics error:", error);
                toast.error(error || "Something went wrong");
            } finally {
                setLoading(false)
            }
        }

        async function getDailyRunRate() {
            try {
                setLoading(true)
                const response = await fetchWithAuth(
                    `${process.env.NEXT_PUBLIC_API_URL}/api/v1/university/dashboard/daily-run-rate`,
                    { method: "GET" }
                );

                if (!response.ok) {
                    const errorData = await response.text();
                    console.error("Error loading daily run rate:", errorData);
                    throw new Error("Failed to load daily run rate");
                }

                const result = await response.json();
                setDailyRunRate(result)
            } catch (error) {
                console.error("getDailyRunRate error:", error);
                toast.error(error || "Something went wrong");
            } finally {
                setLoading(false)
            }
        }

        async function getDailyAverages() {
            try {
                setLoading(true)
                const response = await fetchWithAuth(
                    `${process.env.NEXT_PUBLIC_API_URL}/api/v1/university/dashboard/daily-averages`,
                    { method: "GET" }
                );

                if (!response.ok) {
                    const errorData = await response.text();
                    console.error("Error loading daily averages:", errorData);
                    throw new Error("Failed to load daily averages");
                }

                const result = await response.json();
                setDailyAverages(result)
            } catch (error) {
                console.error("getDailyAverages error:", error);
                toast.error(error || "Something went wrong");
            } finally {
                setLoading(false)
            }
        }

        async function getPublishRate() {
            try {
                setLoading(true)
                const response = await fetchWithAuth(
                    `${process.env.NEXT_PUBLIC_API_URL}/api/v1/university/dashboard/publish-rate`,
                    { method: "GET" }
                );

                if (!response.ok) {
                    const errorData = await response.text();
                    console.error("Error loading publish rate:", errorData);
                    throw new Error("Failed to load publish rate");
                }

                const result = await response.json();
                setPublishRate(result)
            } catch (error) {
                console.error("getPublishRate error:", error);
                toast.error(error || "Something went wrong");
            } finally {
                setLoading(false)
            }
        }

        getUsers()
        getSummary();
        getUserAssignmentTable()
        getAssignmentHeatMap()
        getStateMetrics()
        getDailyRunRate()
        getDailyAverages()
        getPublishRate()
    }, [])

    async function getValidatorDailyPublishRate(userId: string) {
        try {
            setLoading(true)
            const response = await fetchWithAuth(
                `${process.env.NEXT_PUBLIC_API_URL}/api/v1/university/dashboard/validator-daily-publish-rate?user_id=${userId}`,
                { method: "GET" }
            );

            if (!response.ok) {
                const errorData = await response.text();
                console.error("Error loading validator daily publish rate:", errorData);
                throw new Error("Failed to load validator daily publish rate");
            }

            const result = await response.json();
            const transformed = formatValidatorDailyRunRate(result);

            const dataMap: Record<string, any[]> = {};
            transformed.forEach((item: any) => {
                dataMap[item.validator] = item.data;
            });

            setValidatorRunRateData((prev: any) => ({
                ...prev,
                [userId]: dataMap,
            }));
        } catch (error) {
            console.error("getValidatorDailyPublishRate error:", error);
            toast.error(error || "Something went wrong");
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        if (users.length > 0 && !selectedUserId) {
            const firstUserId = users[0].id as string;
            setSelectedUserId(firstUserId);
            getValidatorDailyPublishRate(firstUserId); // trigger fetch too
        }
    }, [users, selectedUserId]);

    if (loading) {
        return <DashboardSkeleton />
    }

    return (
        <div className="flex min-h-screen flex-col">
            <div className="flex-1 space-y-4 p-8 pt-6">
                {/* 1. High-Level KPIs */}
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Total Universities Scraped</CardTitle>
                            <svg
                                xmlns="http://www.w3.org/2000/svg"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth="2"
                                className="h-4 w-4 text-muted-foreground"
                            >
                                <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
                            </svg>
                        </CardHeader>
                        <CardContent>
                            {/* <div className="text-2xl font-bold">{kpiData.totalScraped.toLocaleString()}</div> */}
                            <div className="text-2xl font-bold">{summary.total_scraped.toLocaleString()}</div>
                            <p className="text-xs text-muted-foreground">All records ever imported</p>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Total Assigned</CardTitle>
                            <svg
                                xmlns="http://www.w3.org/2000/svg"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth="2"
                                className="h-4 w-4 text-muted-foreground"
                            >
                                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                                <circle cx="9" cy="7" r="4" />
                                <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
                            </svg>
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{summary.total_assigned.toLocaleString()}</div>
                            <p className="text-xs text-muted-foreground">Records handed off to validators</p>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Requested for Approval</CardTitle>
                            <svg
                                xmlns="http://www.w3.org/2000/svg"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth="2"
                                className="h-4 w-4 text-muted-foreground"
                            >
                                <rect width="20" height="14" x="2" y="5" rx="2" />
                                <path d="M2 10h20" />
                            </svg>
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{summary.requested_for_approval.toLocaleString()}</div>
                            <p className="text-xs text-muted-foreground">Records ready for final review</p>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Published Universities</CardTitle>
                            <svg
                                xmlns="http://www.w3.org/2000/svg"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth="2"
                                className="h-4 w-4 text-muted-foreground"
                            >
                                <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
                            </svg>
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{summary.published_universities.toLocaleString()}</div>
                            <p className="text-xs text-muted-foreground">Records live in the system</p>
                        </CardContent>
                    </Card>
                </div>

                {/* 5. Averages & Ratios */}
                <div className="grid gap-4 md:grid-cols-3">
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">New University Daily Avg</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{dailyAverages.new_university_daily_avg}</div>
                            <p className="text-xs text-muted-foreground">Average new universities scraped per day (last 7 days)</p>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Published University Daily Avg</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{dailyAverages.published_university_daily_avg}</div>
                            <p className="text-xs text-muted-foreground">Average universities published per day (last 7 days)</p>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Publish Rate</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{publishRate.publish_rate}%</div>
                            <p className="text-xs text-muted-foreground">(Avg published per day) / (Avg scraped per day) × 100%</p>
                        </CardContent>
                    </Card>
                </div>

                {/* 2. Assignment Tracker */}
                <div className="grid gap-4 md:grid-cols-2">
                    <Card className="col-span-1">
                        <CardHeader>
                            <CardTitle>User Assignment Table</CardTitle>
                            <CardDescription>Track who's owning what and how back-logged they are</CardDescription>
                        </CardHeader>
                        <CardContent>
                            {userAssignment.length === 0 ? (
                                <div className="text-center text-muted-foreground">No data available</div>
                            ) : (
                                <>
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead className="w-[180px]">Validator</TableHead>
                                                <TableHead className="text-right">Assigned</TableHead>
                                                <TableHead className="text-right">Published</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                    </Table>

                                    <ScrollArea className="h-64">
                                        <Table>
                                            <TableBody>
                                                {userAssignment.map((item, index) => {
                                                    if (!item.assigned && !item.published) return null;

                                                    return (
                                                        <TableRow key={`${item.validator}-${index}`}>
                                                            <TableCell className="font-medium w-[180px]">{item.validator}</TableCell>
                                                            <TableCell className="text-right">{item.assigned}</TableCell>
                                                            <TableCell className="text-right">{item.published}</TableCell>
                                                        </TableRow>
                                                    );
                                                })}
                                            </TableBody>
                                        </Table>
                                    </ScrollArea>
                                </>
                            )}
                        </CardContent>

                    </Card>
                    <Card className="col-span-1">
                        <CardHeader>
                            <CardTitle>Assignment Heatmap</CardTitle>
                            <CardDescription>Assigned per User per Day</CardDescription>
                        </CardHeader>
                        <CardContent>
                            {assignmentHeatMap.length === 0 ? (
                                <div className="text-center text-muted-foreground">No data available</div>
                            ) : (
                                <div className="h-[300px]">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <BarChart
                                            data={assignmentHeatMap}
                                            layout="vertical"
                                            margin={{ top: 20, right: 20, left: 0, bottom: 5 }}
                                        >
                                            <CartesianGrid strokeDasharray="3 3" />
                                            <XAxis type="number" />
                                            <YAxis width={110} dataKey="validator" type="category" tick={{ fontSize: 12, fill: '#333' }} />
                                            <Tooltip />
                                            <Bar dataKey="assigned" fill="#8884d8" name="Assigned" />
                                            <Bar dataKey="published" fill="#82ca9d" name="Published" />
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </div>

                {/* 3. State-Level Breakdown */}
                <div className="grid gap-4 md:grid-cols-2">
                    {/* <Card className="col-span-1">
                        <CardHeader>
                        <CardTitle>State-Level Breakdown</CardTitle>
                        <CardDescription>Color-shaded by total scraped vs. published ratio</CardDescription>
                        </CardHeader>
                        <CardContent>
                        <div className="h-[300px] flex items-center justify-center">
                            <USAMap stateData={stateData} />
                        </div>
                        </CardContent>
                    </Card> */}
                    <Card className="col-span-1">
                        <CardHeader>
                            <CardTitle>State Metrics</CardTitle>
                            <CardDescription>Total scraped vs. published by state</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <div className="h-[300px]">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={stateMetrics} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                                        <CartesianGrid strokeDasharray="3 3" />
                                        <XAxis dataKey="state" />
                                        <YAxis />
                                        <Tooltip />
                                        <Bar dataKey="total_scraped" fill="#8884d8" name="Total Scraped" />
                                        <Bar dataKey="published" fill="#82ca9d" name="Published" />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </CardContent>
                    </Card>
                    <Card className="col-span-1">
                        <CardHeader>
                            <CardTitle>Daily Run-Rate (Overall)</CardTitle>
                            <CardDescription>Daily new scrapes vs. daily publishes over the last 30 days</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <div className="h-[300px]">
                                <ResponsiveContainer width="100%" height="100%">
                                    <LineChart data={dailyRunRate} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                                        <CartesianGrid strokeDasharray="3 3" />
                                        <XAxis
                                            dataKey="date"
                                            tickFormatter={(value) =>
                                                new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric" })
                                            }
                                            angle={-45} textAnchor="end" height={60} tick={{ fontSize: 12 }}
                                        />
                                        <YAxis />
                                        <Tooltip
                                            labelFormatter={(value) =>
                                                new Date(value).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })
                                            }
                                        />
                                        <Line type="monotone" dataKey="scraped" stroke="#8884d8" name="Scraped" />
                                        <Line type="monotone" dataKey="published" stroke="#82ca9d" name="Published" />
                                    </LineChart>
                                </ResponsiveContainer>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* 4. Daily Run-Rate */}
                <div className="grid gap-4 md:grid-cols-2">
                    <Card className="col-span-1">
                        <CardHeader>
                            <CardTitle>Validator Daily Publish Rate</CardTitle>
                            <CardDescription>Individual validator performance over time</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <Select
                                value={selectedUserId ?? ''}
                                onValueChange={(userId) => {
                                    setSelectedUserId(userId)
                                    getValidatorDailyPublishRate(userId)
                                }}>
                                <SelectTrigger className="w-full mb-4">
                                    <SelectValue placeholder="Select staff member" />
                                </SelectTrigger>
                                <SelectContent>
                                    <ScrollArea className="h-48">
                                        {users
                                            .map((user: any) =>
                                                <SelectItem key={user.id} value={user.id}>
                                                    {user.first_name || "Unnamed"}
                                                </SelectItem>
                                            )}
                                    </ScrollArea>
                                </SelectContent>
                            </Select>

                            {selectedUserId && validatorRunRateData[selectedUserId] && (
                                Object.entries(validatorRunRateData[selectedUserId]).map(([validatorName, chartData]) => (
                                    <div key={validatorName} className="h-[250px] mb-6">
                                        <ResponsiveContainer width="100%" height="100%">
                                            <LineChart data={chartData}>
                                                <CartesianGrid strokeDasharray="3 3" />
                                                <XAxis
                                                    dataKey="date"
                                                    tickFormatter={(value) =>
                                                        new Date(value).toLocaleDateString("en-US", {
                                                            month: "short",
                                                            day: "numeric",
                                                        })
                                                    }
                                                    angle={-45}
                                                    textAnchor="end"
                                                    height={60}
                                                    tick={{ fontSize: 12 }}
                                                />
                                                <YAxis />
                                                <Tooltip
                                                    labelFormatter={(value) =>
                                                        new Date(value).toLocaleDateString("en-US", {
                                                            year: "numeric",
                                                            month: "long",
                                                            day: "numeric",
                                                        })
                                                    }
                                                />
                                                <Line
                                                    type="monotone"
                                                    dataKey="published"
                                                    stroke="#82ca9d"
                                                    name="Published"
                                                />
                                            </LineChart>
                                        </ResponsiveContainer>
                                    </div>
                                ))
                            )}
                        </CardContent>
                    </Card>
                    <Card className="col-span-1">
                        <CardHeader className="flex flex-row items-center justify-between">
                            <div className="flex flex-col">
                                <CardTitle className="text-xl font-bold">SAT Leaderboard</CardTitle>
                                <CardDescription>Top SAT Coach scores by date</CardDescription>
                            </div>
                            <div className="flex items-center space-x-2">
                                <Popover>
                                    <PopoverTrigger asChild>
                                        <Button
                                            variant="outline"
                                            className={cn("w-[240px] justify-start text-left font-normal", !date && "text-muted-foreground")}
                                        >
                                            <CalendarIcon className="mr-2 h-4 w-4" />
                                            {date ? format(date, "PPP") : <span>Pick a date</span>}
                                        </Button>
                                    </PopoverTrigger>
                                    <PopoverContent className="w-auto p-0">
                                        <Calendar mode="single" selected={date} onSelect={setDate} initialFocus />
                                    </PopoverContent>
                                </Popover>
                                {!hasDataForDate && date && (
                                    <Badge variant="outline" className="bg-yellow-50 text-yellow-800 border-yellow-300">
                                        No data available for selected date
                                    </Badge>
                                )}
                            </div>
                        </CardHeader>
                        <CardContent>
                            {currentData.length > 0 ? (
                                <div className="h-[500px] w-full">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <BarChart data={currentData} margin={{ top: 20, right: 30, left: 20, bottom: 60 }}>
                                            <CartesianGrid strokeDasharray="3 3" vertical={false} />
                                            <XAxis dataKey="name" angle={-45} textAnchor="end" height={60} tick={{ fontSize: 12 }} />
                                            <YAxis
                                                domain={[1200, 1600]}
                                                label={{
                                                    value: "SAT Score",
                                                    angle: -90,
                                                    position: "insideLeft",
                                                    style: { textAnchor: "middle" },
                                                }}
                                            />
                                            <Tooltip content={<CustomTooltip />} />
                                            <Legend />
                                            <Bar dataKey="score" name="SAT Score" fill="#3b82f6" radius={[4, 4, 0, 0]} barSize={30} />
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                            ) : (
                                <div className="flex justify-center items-center h-[500px]">
                                    <p className="text-gray-500">No leaderboard data available for the selected date.</p>
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </div>
            </div>
        </div>
    )
}