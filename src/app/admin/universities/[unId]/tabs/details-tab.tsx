"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import type { College } from "@/types/admin-universtiy"

interface DetailsTabProps {
    college: College
    updateCollege: <K extends keyof College>(
        section: K,
        field: keyof College[K],
        value: College[K][keyof College[K]]
    ) => void,
    updateCollegeData: <K extends keyof College>(
        section: K,
        value: College[K][keyof College[K]]
    ) => void
    onSave: () => Promise<void>
    hasChanges: boolean
    isSaving: boolean
}

export default function DetailsTab({
    college,
    updateCollege,
    updateCollegeData,
    onSave,
    hasChanges,
    isSaving,
}: DetailsTabProps) {
    const [newDetails, setNewDetails] = useState<College>(college)


    const handleInputChange = (field: keyof College, value: any) => {
        setNewDetails(prev => ({ ...prev, [field]: value }))
    }
    console.log("College", college)



    return (
        <div className="space-y-6 w-full">
            <div className="flex w-full gap-5">
                <Card className="w-[46%]">
                    <CardContent className="pt-4">
                        <div className="space-y-3">
                            <h3 className="text-md font-medium">Basic Information</h3>

                            <div className="grid gap-4">
                                <div className="grid gap-2">
                                    <Label className="text-xs" htmlFor="university-name">University Name</Label>
                                    <Input
                                        id="name"
                                        className="text-sm h-8"
                                        value={college.name || ""}
                                        onChange={(e) => {
                                            updateCollegeData("name", e.target.value)
                                        }}
                                        placeholder="Enter university name"
                                    />
                                </div>

                                <div className="grid gap-2">
                                    <Label className="text-xs" htmlFor="description">Description</Label>
                                    <Textarea
                                        id="description"
                                        className="text-xs"
                                        value={newDetails.description || ""}
                                        onChange={v => updateCollegeData("description", v.target.value)}
                                        placeholder="Enter university description"
                                        rows={4}
                                    />
                                </div>

                                <div className="grid gap-2">
                                <Label className="text-xs" htmlFor="university-name">Website</Label>
                                    <Input
                                        id="website"
                                        className="text-sm h-8"
                                        value={college.website || ""}
                                        onChange={(e) => {
                                            updateCollegeData("website", e.target.value)
                                        }}
                                        placeholder="Enter university name"
                                    />
                                </div>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                <Card className="w-[27%]">
                    <CardContent className="pt-4">
                        <div className="space-y-3">
                            <h3 className="text-md font-medium">Contact Information</h3>

                            <div className="grid gap-4">
                                <div className="grid gap-2">
                                    <Label className="text-xs" htmlFor="email">Email</Label>
                                    <Input
                                        id="email"
                                        className="text-xs h-8"
                                        value={college.contact.email}
                                        onChange={(e) => {
                                            const newValue = e.target.value
                                            updateCollege("contact", "email", newValue)
                                        }}
                                        placeholder="Enter contact email"
                                        type="email"
                                    />
                                </div>

                                <div className="grid gap-2">
                                    <Label className="text-xs" htmlFor="phone">Phone</Label>
                                    <Input
                                        id="phone"
                                        className="text-sm h-8"
                                        value={college.contact.phone}
                                        onChange={(e) => {
                                            const newValue = e.target.value
                                            updateCollege("contact", "phone", newValue)
                                        }}
                                        placeholder="Enter contact phone"
                                        type="tel"
                                    />
                                </div>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                <Card className="w-[27%]">
                    <CardContent className="pt-4">
                        <div className="space-y-3">
                            <h3 className="text-md font-medium">Media</h3>

                            <div className="grid gap-3">
                                <div className="grid gap-2">
                                    <Label className="text-xs" htmlFor="logo">Logo URL</Label>
                                    <Input
                                        id="logo"
                                        className="text-sm h-8"
                                        value={college.media.logo_url || ""}
                                        onChange={(e) => {
                                            const newValue = e.target.value
                                            updateCollege("media", "logo_url", newValue)
                                        }}
                                        placeholder="Enter logo URL"
                                    />
                                </div>

                                <div className="grid gap-2">
                                    <Label className="text-xs" htmlFor="banner">Banner Image URL</Label>
                                    <Input
                                        id="banner"
                                        className="text-sm h-8"
                                        value={college.media.banner_image_url || ""}
                                        onChange={(e) => {
                                            const newValue = e.target.value
                                            updateCollege("media", "banner_image_url", newValue)
                                        }}
                                        placeholder="Enter banner image URL"
                                    />
                                </div>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </div>

            <div className="flex justify-end">
                <Button
                    onClick={onSave}
                    disabled={!hasChanges || isSaving}
                >
                    {isSaving ? "Saving..." : "Save & Continue"}
                </Button>
            </div>
        </div>
    )
}


// Reusable input group component
function InputGroup({ label, id, value, onChange, type = "text" }: {
    label: string,
    id: string,
    value: string | number | null | undefined,
    onChange: (val: string) => void,
    type?: string
}) {
    return (
        <div className="grid gap-2">
            <Label className="text-xs" htmlFor={id}>{label}</Label>
            <Input
                id={id}
                className="text-xs h-8"
                type={type}
                value={value?.toString() || ""}
                onChange={(e) => onChange(e.target.value)}
                placeholder={`Enter ${label.toLowerCase()}`}
            />
        </div>
    )
}