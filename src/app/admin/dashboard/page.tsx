"use client"

import { useEffect, useState } from "react"
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts"
import { CalendarIcon, Filter, UserRound } from "lucide-react"
import { format } from "date-fns"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Calendar } from "@/components/ui/calendar"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Checkbox } from "@/components/ui/checkbox"
import { fetchWithAuth } from "@/lib/api"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
// import USAMap from "./components/usa-map"


interface StatusOption {
    value: string
    label: string
    checked: boolean
}

async function getDailyAverages() {
    try {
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
        console.log("Daily Averages", result);
    } catch (error) {
        console.error("getDailyAverages error:", error);
    }
}

async function getPublishRate() {
    try {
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
        console.log("Publish Rate", result);
    } catch (error) {
        console.error("getPublishRate error:", error);
    }
}

interface ValidatorDailyPublishRateProps<TData, TValue> {
    userOptions: StatusOption[]
    userFilterOpen: boolean
    setUserFilterOpen: (open: boolean) => void
    handleUserFilterChange: (value: string, checked: boolean) => void
    clearUserFilters: () => void
}

type SummaryType = {
    total_scraped: number;
    total_assigned: number;
    requested_for_approval: number;
    published_universities: number;
};


export default function DashboardPage<TData, TValue>({
    userOptions,
    userFilterOpen,
    setUserFilterOpen,
    handleUserFilterChange,
    clearUserFilters
}: ValidatorDailyPublishRateProps<TData, TValue>) {
    const [date, setDate] = useState<Date | undefined>(new Date())
    const [summary, setSummary] = useState<SummaryType>({
        total_scraped: 0,
        total_assigned: 0,
        requested_for_approval: 0,
        published_universities: 0,
    })
    console.log(summary, "summary")

    useEffect(() => {
        async function getSummary() {
            try {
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
                console.log("Summary", result)
                setSummary(result)
                return result
            } catch (error) {
                console.error("getSummary error:", error);
            }
        }

        async function getUserAssignmentTable() {
            try {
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
                console.log("User Assignment Table", result)
            } catch (error) {
                console.error("getUserAssignmentTable error:", error);
            }
        }

        async function getAssignmentHeatMap() {
            try {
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
                console.log("Assignment HeatMap", result);
            } catch (error) {
                console.error("getAssignmentHeatMap error:", error);
            }
        }

        async function getStateMetrics() {
            try {
                const response = await fetchWithAuth(
                    `${process.env.NEXT_PUBLIC_API_URL}/api/v1/university/dashboard/assignment-heatmap`,
                    { method: "GET" }
                );

                if (!response.ok) {
                    const errorData = await response.text();
                    console.error("Error loading state metrics:", errorData);
                    throw new Error("Failed to load state metrics");
                }

                const result = await response.json();
                console.log("State Metrics", result);
            } catch (error) {
                console.error("getStateMetrics error:", error);
            }
        }

        async function getDailyRunRate() {
            try {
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
                console.log("Daily RunRate", result);
            } catch (error) {
                console.error("getDailyRunRate error:", error);
            }
        }

        async function getValidatorDailyPublishRate() {

            try {
                const response = await fetchWithAuth(
                    `${process.env.NEXT_PUBLIC_API_URL}/api/v1/university/dashboard/validator-daily-publish-rate`,
                    { method: "GET" }
                );

                if (!response.ok) {
                    const errorData = await response.text();
                    console.error("Error loading validator daily publish rate:", errorData);
                    throw new Error("Failed to load validator daily publish rate");
                }

                const result = await response.json();
                console.log("Validator Daily Publish Rate", result);
            } catch (error) {
                console.error("getValidatorDailyPublishRate error:", error);
            }
        }

        getSummary();
        getUserAssignmentTable()
        getAssignmentHeatMap()
        getStateMetrics()
        getDailyRunRate()
        getValidatorDailyPublishRate()

    }, [])
    // async function loadAllDashboardData() {
    //     const [
    //       summary,
    //       userAssignmentTable,
    //       assignmentHeatMap,
    //       stateMetrics,
    //       dailyRunRate,
    //       validatorDailyPublishRate,
    //       dailyAverages,
    //       publishRate,
    //     ] = await Promise.all([
    //       getSummary(),
    //       getUserAssignmentTable(),
    //       getAssignmentHeatMap(),
    //       getStateMetrics(),
    //       getDailyRunRate(),
    //       getValidatorDailyPublishRate(),
    //       getDailyAverages(),
    //       getPublishRate(),
    //     ]);

    //     console.log({
    //       summary,
    //       userAssignmentTable,
    //       assignmentHeatMap,
    //       stateMetrics,
    //       dailyRunRate,
    //       validatorDailyPublishRate,
    //       dailyAverages,
    //       publishRate,
    //     });
    //   }

    //   loadAllDashboardData()

    // Sample data for the dashboard

    const kpiData = {
        totalScraped: 5842,
        totalAssigned: 4320,
        requestedForApproval: 3156,
        publishedUniversities: 2789,
    }

    const assignmentData = [
        { validator: "Alice", assigned: 120, inReview: 30, published: 80 },
        { validator: "Bob", assigned: 95, inReview: 10, published: 60 },
        { validator: "Charlie", assigned: 150, inReview: 45, published: 95 },
        { validator: "Diana", assigned: 85, inReview: 25, published: 50 },
        { validator: "Evan", assigned: 110, inReview: 35, published: 70 },
    ]

    const stateData = [
        { state: "CA", total: 1200, published: 850, ratio: 0.71 },
        { state: "NY", total: 950, published: 600, ratio: 0.63 },
        { state: "TX", total: 800, published: 500, ratio: 0.63 },
        { state: "FL", total: 650, published: 400, ratio: 0.62 },
        { state: "IL", total: 550, published: 320, ratio: 0.58 },
        { state: "PA", total: 500, published: 280, ratio: 0.56 },
        { state: "OH", total: 450, published: 240, ratio: 0.53 },
        { state: "MI", total: 400, published: 210, ratio: 0.53 },
        { state: "GA", total: 380, published: 190, ratio: 0.5 },
        { state: "NC", total: 350, published: 170, ratio: 0.49 },
    ]

    const dailyRunRateData = [
        { date: "2023-04-01", scraped: 120, published: 80 },
        { date: "2023-04-02", scraped: 135, published: 90 },
        { date: "2023-04-03", scraped: 110, published: 75 },
        { date: "2023-04-04", scraped: 145, published: 95 },
        { date: "2023-04-05", scraped: 125, published: 85 },
        { date: "2023-04-06", scraped: 130, published: 88 },
        { date: "2023-04-07", scraped: 140, published: 92 },
        { date: "2023-04-08", scraped: 150, published: 98 },
        { date: "2023-04-09", scraped: 135, published: 90 },
        { date: "2023-04-10", scraped: 120, published: 82 },
        { date: "2023-04-11", scraped: 130, published: 88 },
        { date: "2023-04-12", scraped: 145, published: 95 },
        { date: "2023-04-13", scraped: 155, published: 100 },
        { date: "2023-04-14", scraped: 140, published: 92 },
    ]

    const validatorRunRateData = {
        Alice: [
            { date: "2023-04-08", published: 12 },
            { date: "2023-04-09", published: 15 },
            { date: "2023-04-10", published: 10 },
            { date: "2023-04-11", published: 14 },
            { date: "2023-04-12", published: 16 },
            { date: "2023-04-13", published: 13 },
            { date: "2023-04-14", published: 15 },
        ],
        Bob: [
            { date: "2023-04-08", published: 8 },
            { date: "2023-04-09", published: 10 },
            { date: "2023-04-10", published: 9 },
            { date: "2023-04-11", published: 11 },
            { date: "2023-04-12", published: 10 },
            { date: "2023-04-13", published: 12 },
            { date: "2023-04-14", published: 11 },
        ],
        Charlie: [
            { date: "2023-04-08", published: 18 },
            { date: "2023-04-09", published: 16 },
            { date: "2023-04-10", published: 17 },
            { date: "2023-04-11", published: 15 },
            { date: "2023-04-12", published: 19 },
            { date: "2023-04-13", published: 20 },
            { date: "2023-04-14", published: 18 },
        ],
    }

    // Calculate averages and ratios
    const last7DaysScraped = dailyRunRateData.slice(-7).reduce((sum, day) => sum + day.scraped, 0)
    const last7DaysPublished = dailyRunRateData.slice(-7).reduce((sum, day) => sum + day.published, 0)
    const newUniversityDailyAvg = Math.round(last7DaysScraped / 7)
    const publishedUniversityDailyAvg = Math.round(last7DaysPublished / 7)
    const publishRate = Math.round((publishedUniversityDailyAvg / newUniversityDailyAvg) * 100)

    return (
        <div className="flex min-h-screen flex-col">
            <div className="flex-1 space-y-4 p-8 pt-6">
                <div className="flex items-center justify-between space-y-2">
                    <h2 className="text-3xl font-bold tracking-tight">University Validation Dashboard</h2>
                    <div className="flex items-center space-x-2">
                        <Popover>
                            <PopoverTrigger asChild>
                                <Button variant="outline" className="w-[280px] justify-start text-left font-normal">
                                    <CalendarIcon className="mr-2 h-4 w-4" />
                                    {date ? format(date, "PPP") : <span>Pick a date</span>}
                                </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto p-0">
                                <Calendar mode="single" selected={date} onSelect={setDate} initialFocus />
                            </PopoverContent>
                        </Popover>
                        <Select defaultValue="all">
                            <SelectTrigger className="w-[180px]">
                                <SelectValue placeholder="Select state" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All States</SelectItem>
                                <SelectItem value="ca">California</SelectItem>
                                <SelectItem value="ny">New York</SelectItem>
                                <SelectItem value="tx">Texas</SelectItem>
                                <SelectItem value="fl">Florida</SelectItem>
                            </SelectContent>
                        </Select>
                        <Popover>
                            <PopoverTrigger asChild>
                                <Button variant="outline" className="w-[180px]">
                                    <Filter className="mr-2 h-4 w-4" />
                                    Validators
                                </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-[200px] p-0">
                                <div className="p-2">
                                    {assignmentData.map((validator) => (
                                        <div key={validator.validator} className="flex items-center space-x-2 py-1">
                                            <Checkbox id={`validator-${validator.validator}`} defaultChecked />
                                            <label
                                                htmlFor={`validator-${validator.validator}`}
                                                className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                                            >
                                                {validator.validator}
                                            </label>
                                        </div>
                                    ))}
                                </div>
                            </PopoverContent>
                        </Popover>
                    </div>
                </div>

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

                {/* 2. Assignment Tracker */}
                <div className="grid gap-4 md:grid-cols-2">
                    <Card className="col-span-1">
                        <CardHeader>
                            <CardTitle>User Assignment Table</CardTitle>
                            <CardDescription>Track who's owning what and how back-logged they are</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Validator</TableHead>
                                        <TableHead className="text-right">Assigned</TableHead>
                                        <TableHead className="text-right">In Review</TableHead>
                                        <TableHead className="text-right">Published</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {assignmentData.map((item) => (
                                        <TableRow key={item.validator}>
                                            <TableCell className="font-medium">{item.validator}</TableCell>
                                            <TableCell className="text-right">{item.assigned}</TableCell>
                                            <TableCell className="text-right">{item.inReview}</TableCell>
                                            <TableCell className="text-right">{item.published}</TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </CardContent>
                    </Card>
                    <Card className="col-span-1">
                        <CardHeader>
                            <CardTitle>Assignment Heatmap</CardTitle>
                            <CardDescription>Assigned per User per Day</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <div className="h-[300px]">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart
                                        data={assignmentData}
                                        layout="vertical"
                                        margin={{ top: 20, right: 30, left: 40, bottom: 5 }}
                                    >
                                        <CartesianGrid strokeDasharray="3 3" />
                                        <XAxis type="number" />
                                        <YAxis dataKey="validator" type="category" />
                                        <Tooltip />
                                        <Bar dataKey="assigned" fill="#8884d8" name="Assigned" />
                                        <Bar dataKey="published" fill="#82ca9d" name="Published" />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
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
                                    <BarChart data={stateData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                                        <CartesianGrid strokeDasharray="3 3" />
                                        <XAxis dataKey="state" />
                                        <YAxis />
                                        <Tooltip />
                                        <Bar dataKey="total" fill="#8884d8" name="Total Scraped" />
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
                                    <LineChart data={dailyRunRateData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                                        <CartesianGrid strokeDasharray="3 3" />
                                        <XAxis
                                            dataKey="date"
                                            tickFormatter={(value) =>
                                                new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric" })
                                            }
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
                            <Tabs>
                                <TabsList className="mb-4">
                                    {Object.keys(validatorRunRateData).map((validator) => (
                                        <TabsTrigger key={validator} value={validator}>
                                            {validator}
                                        </TabsTrigger>
                                    ))}
                                    {/* <Popover open={userFilterOpen} onOpenChange={setUserFilterOpen}>
                                        <PopoverTrigger asChild>
                                            <Button variant="outline" size="sm" className="h-8 gap-1">
                                                <UserRound className="h-3.5 w-3.5" />
                                                Users
                                                {userOptions.filter(opt => opt.checked).length > 0 && (
                                                    <span className="ml-1 rounded-full bg-primary w-5 h-5 text-[10px] flex items-center justify-center text-primary-foreground">
                                                        {userOptions.filter(opt => opt.checked).length}
                                                    </span>
                                                )}
                                            </Button>
                                        </PopoverTrigger>
                                        <PopoverContent className="w-56 p-0" align="start">
                                            <div className="max-h-[200px] overflow-auto">
                                                <RadioGroup
                                                    value={userOptions.find(option => option.checked)?.value || ""}
                                                    onValueChange={(value) => {
                                                        userOptions.forEach(option =>
                                                            handleUserFilterChange(option.value, option.value === value)
                                                        );
                                                    }}
                                                    className="max-h-[200px] overflow-auto p-2 space-y-2"
                                                >
                                                    {userOptions.map((option) => (
                                                        <div key={option.value} className="flex items-center space-x-2">
                                                            <RadioGroupItem value={option.value} id={`assignee-${option.value}`} />
                                                            <label htmlFor={`assignee-${option.value}`} className="text-sm cursor-pointer">
                                                                {option.label}
                                                            </label>
                                                        </div>
                                                    ))}
                                                </RadioGroup>
                                            </div>
                                            {userOptions.filter(opt => opt.checked).length > 0 && (
                                                <div className="p-2 border-t">
                                                    <Button variant="ghost" size="sm" className="w-full text-xs h-8" onClick={clearUserFilters}>
                                                        Clear filters
                                                    </Button>
                                                </div>
                                            )}
                                        </PopoverContent>
                                    </Popover> */}
                                </TabsList>
                                {Object.entries(validatorRunRateData).map(([validator, data]) => (
                                    <TabsContent key={validator} value={validator}>
                                        <div className="h-[250px]">
                                            <ResponsiveContainer width="100%" height="100%">
                                                <LineChart data={data} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                                                    <CartesianGrid strokeDasharray="3 3" />
                                                    <XAxis
                                                        dataKey="date"
                                                        tickFormatter={(value) =>
                                                            new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric" })
                                                        }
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
                                                    <Line type="monotone" dataKey="published" stroke="#82ca9d" name="Published" />
                                                </LineChart>
                                            </ResponsiveContainer>
                                        </div>
                                    </TabsContent>
                                ))}
                            </Tabs>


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
                            <div className="text-2xl font-bold">{newUniversityDailyAvg}</div>
                            <p className="text-xs text-muted-foreground">Average new universities scraped per day (last 7 days)</p>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Published University Daily Avg</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{publishedUniversityDailyAvg}</div>
                            <p className="text-xs text-muted-foreground">Average universities published per day (last 7 days)</p>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Publish Rate</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{publishRate}%</div>
                            <p className="text-xs text-muted-foreground">(Avg published per day) / (Avg scraped per day) × 100%</p>
                            <div className="mt-4">
                                {/* <Badge variant={publishRate >= 70 ? "success" : publishRate >= 50 ? "warning" : "destructive"}>
                  {publishRate >= 70 ? "Healthy" : publishRate >= 50 ? "Moderate" : "Needs Attention"}
                </Badge> */}
                            </div>
                        </CardContent>
                    </Card>
                </div>
            </div>
        </div>
    )
}
