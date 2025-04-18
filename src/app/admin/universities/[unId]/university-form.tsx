"use client"

import { useState } from "react"
import { Tabs, TabsContent } from "@radix-ui/react-tabs"
import toast from "react-hot-toast"
import { PreferencesTabs } from "@/components/preferences/preferences-tabs"
import { Card, CardContent } from "@/components/ui/card"
import { fetchWithAuth } from "@/lib/api"
import { tryCatch } from "@/lib/try-catch"
import type { College } from "@/types/admin-universtiy"
import AcademicsTab from "./tabs/academics-tab"
import AdmissionsTab from "./tabs/admissions-tab"
import CampusLifeTab from "./tabs/campus-life-tab"
import DetailsTab from "./tabs/details-tab"
import ProgramsTab from "./tabs/programs-tab"

const isEqual = (obj1: any, obj2: any): boolean => {
    if (obj1 === obj2) return true

    if (typeof obj1 !== "object" || typeof obj2 !== "object" || obj1 === null || obj2 === null) {
        return obj1 === obj2
    }

    const keys1 = Object.keys(obj1)
    const keys2 = Object.keys(obj2)

    if (keys1.length !== keys2.length) return false

    return keys1.every((key) => isEqual(obj1[key], obj2[key]))
}

interface UniversityFormProps {
    initialCollege: College
    onCollegeChange?: (updatedCollege: College) => void
}

export default function UniversityForm({ initialCollege, onCollegeChange }: UniversityFormProps) {
    const [activeTab, setActiveTab] = useState("details")
    const [isSaving, setIsSaving] = useState(false)
    const [college, setCollege] = useState<College>({
        id: initialCollege.id || 0,
        version: initialCollege.version || "0.0.1",
        unid: initialCollege.unid || "",
        s_card_id: initialCollege.s_card_id || 0,
        name: initialCollege.name || "",
        description: initialCollege.description || "",
        website: initialCollege.website || "",
        contact: initialCollege.contact || {
            phone: "",
            email: "",
        },
        media: initialCollege.media || {
            logo_url: null,
            banner_image_url: null,
        },
        location: initialCollege.location || {
            city: "",
            state: "",
            region: "",
            division: "",
            address: "",
            latitude: 0,
            longitude: 0,
        },
        academics: initialCollege.academics || {
            ownership: "",
            tuition: {
                in_state: 0,
                out_of_state: 0,
            },
            application_methods: {
                common_app_url: "",
                institution_url: "",
            },
            deadline: {
                early_action: null,
                regular: null,
                transfer: null,
            },
            admission_rate: null,
            graduation_rate: null,
        },
        admissions: initialCollege.admissions || {
            optional: false,
            SAT: {
                min: null,
                max: null,
                avg: null,
                perc25: null,
                perc50: null,
                perc75: null,
            },
            ACT: {
                min: null,
                max: null,
                avg: null,
                perc25: null,
                perc50: null,
                perc75: null,
            },
            CGPA: {
                min: null,
                max: null,
                avg: null,
                perc25: null,
                perc50: null,
                perc75: null,
            },
            weighted_CGPA: {
                min: null,
                max: null,
                avg: null,
                perc25: null,
                perc50: null,
                perc75: null,
            },
        },
        programs: initialCollege.programs || [],
        athletics: initialCollege.athletics || [],
        extracurriculars: initialCollege.extracurriculars || [],
    })

    // Track the original state to detect changes
    const [originalCollege, setOriginalCollege] = useState<College>(college)

    // Function to check if current college data differs from original
    const hasChanges = (section?: keyof College): boolean => {
        if (section) {
            return !isEqual(college[section], originalCollege[section])
        }
        return !isEqual(college, originalCollege)
    }

    // Function to update college data
    // const updateCollegeData = <K extends keyof College>(
    //     section: K,
    //     value: College[K][keyof College[K]],
    // ) => {
    //     setCollege((prev) => {
    //         const updated = {...prev, [section]: value}
    //         onCollegeChange?.(updated) // Call the onCollegeChange prop if provided
    //         return updated
    //     })
    // }

    // const updateCollege = <K extends keyof College>(
    //     section: K,
    //     field: keyof College[K],
    //     value: College[K][keyof College[K]],
    // ) => {
    //     setCollege((prev) => ({

    //         ...prev,
    //         [section]: {
    //             ...(prev[section] as object),
    //             [field]: value,
    //         },
    //     }))
    // }

    // const updateCollegeArrayData = <K extends keyof College>(
    //     section: K,
    //     value: College[K][keyof College[K]],
    // ) => {
    //     setCollege((prev) => ({
    //         ...prev,
    //         [section]: value,
    //     }))
    // }

    // Update the saveCurrentTab function to update originalCollege after successful save

    const updateCollegeData = <K extends keyof College>(
        section: K,
        value: College[K][keyof College[K]],
    ) => {
        setCollege((prev) => {
            const updated = { ...prev, [section]: value }
            onCollegeChange?.(updated) // notify parent
            return updated
        })
    }

    const updateCollege = <K extends keyof College>(
        section: K,
        field: keyof College[K],
        value: College[K][keyof College[K]],
    ) => {
        setCollege((prev) => {
            const updated = {
                ...prev,
                [section]: {
                    ...(prev[section] as object),
                    [field]: value,
                },
            }
            onCollegeChange?.(updated) // notify parent
            return updated
        })
    }

    const updateCollegeArrayData = <K extends keyof College>(
        section: K,
        value: College[K][keyof College[K]],
    ) => {
        setCollege((prev) => {
            const updated = { ...prev, [section]: value }
            onCollegeChange?.(updated) // notify parent
            return updated
        })
    }

    const saveCurrentTab = async () => {
        try {
            setIsSaving(true)

            // Send the data to the server
            const { data, error } = await tryCatch(
                fetchWithAuth(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/universities/update`, {
                    method: "POST",
                    body: JSON.stringify(college),
                })
            )

            if (error || !data) {
                throw new Error("Failed to save university data")
            }

            // Update the original college to match current state after successful save
            setOriginalCollege({ ...college })

            toast.success("University data saved successfully!")

            // Find the current tab index and move to the next tab
            const currentTabIndex = tabs.findIndex((tab) => tab.value === activeTab)
            if (currentTabIndex < tabs.length - 1) {
                // Move to the next tab if not on the last tab
                setActiveTab(tabs[currentTabIndex + 1].value)
            }
        } catch (error) {
            console.error("Error saving university data:", error)
            toast.error(error instanceof Error ? error.message : "Failed to save university data")
        } finally {
            setIsSaving(false)
        }
    }

    // Update the TabsContent sections to pass hasChanges to each tab
    const tabs = [
        { value: "details", title: "University Details" },
        { value: "academics", title: "Academics" },
        { value: "admissions", title: "Admissions" },
        { value: "programs", title: "Programs" },
        { value: "campus-life", title: "Campus Life" },
    ]

    // Calculate progress percentage based on current tab
    const currentTabIndex = tabs.findIndex((tab) => tab.value === activeTab)
    const progressPercentage = ((currentTabIndex + 1) / tabs.length) * 100

    return (
        <div className="w-full">
            <Card className="border-0 shadow-sm">
                <CardContent className="pt-6">
                    {/* Progress Bar */}
                    {/* <ProgressBar percentage={progressPercentage} /> */}

                    <PreferencesTabs tabs={tabs} activeTab={activeTab} onTabChange={setActiveTab} />

                    <div className="mt-6">
                        <Tabs value={activeTab}>
                            <TabsContent value="details" className="space-y-4 pt-2">
                                <DetailsTab
                                    college={college}
                                    updateCollege={updateCollege}
                                    updateCollegeData={updateCollegeData}
                                    onSave={saveCurrentTab}
                                    hasChanges={hasChanges("name") || hasChanges("description") || hasChanges("website") || hasChanges("contact") || hasChanges("media")}
                                    isSaving={isSaving}
                                />
                            </TabsContent>

                            <TabsContent value="academics" className="space-y-4 pt-2">
                                <AcademicsTab
                                    college={college}
                                    updateCollege={updateCollege}
                                    onSave={saveCurrentTab}
                                    hasChanges={hasChanges("academics")}
                                    isSaving={isSaving}
                                />
                            </TabsContent>

                            <TabsContent value="admissions" className="space-y-4 pt-2">
                                <AdmissionsTab
                                    college={college}
                                    updateCollege={updateCollege}
                                    onSave={saveCurrentTab}
                                    hasChanges={hasChanges("admissions")}
                                    isSaving={isSaving}
                                />
                            </TabsContent>

                            <TabsContent value="programs" className="space-y-4 pt-2">
                                <ProgramsTab
                                    college={college}
                                    updateCollegeArrayData={updateCollegeArrayData}
                                    onSave={saveCurrentTab}
                                    hasChanges={hasChanges("programs")}
                                    isSaving={isSaving}
                                />
                            </TabsContent>

                            <TabsContent value="campus-life" className="space-y-4 pt-2">
                                <CampusLifeTab
                                    college={college}
                                    updateCollegeArrayData={updateCollegeArrayData}
                                    onSave={saveCurrentTab}
                                    hasChanges={hasChanges("athletics") || hasChanges("extracurriculars")}
                                    isSaving={isSaving}
                                />
                            </TabsContent>
                        </Tabs>
                    </div>
                </CardContent>
            </Card>
        </div>
    )
}