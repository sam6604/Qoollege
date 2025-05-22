"use client";

import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { University, UniversityFieldSource, UniversityDetailsSchema } from "@/types/admin-universtiy"
import { ExternalLink } from "lucide-react"
import SourcesPopover from "@/components/admin/universities/sources-popover"
import { getSources } from "../university-form"
import Image from "next/image";
import { useEffect } from "react";
import React from "react";

interface DetailsTabProps {
    university: University
    universitySourceData: UniversityFieldSource[]
    updateUniversityData: (
        section: keyof University,
        value: string | number | null
    ) => void
    onSave: () => Promise<void>
    hasChanges: boolean
    isSaving: boolean
}

export default function DetailsTab({
    university,
    updateUniversityData,
    universitySourceData,
    onSave,
    hasChanges,
    isSaving,
}: DetailsTabProps) {
    const boundGetSources = (field: string) => getSources(field, universitySourceData);
    const [errors, setErrors] = React.useState<Partial<Record<keyof University, string>>>({});

    const formatPhoneNumber = (phone: string) => {
        let numericValue = phone.replace(/\D/g, "")
        numericValue = numericValue.slice(0, 10)
        return numericValue.length === 10
            ? numericValue.replace(/(\d{3})(\d{3})(\d{4})/, (match, p1, p2, p3) => `(${p1}) ${p2}-${p3}`)
            : numericValue
    }

    useEffect(() => {
        const formattedDetails = {
            name: university.name,
            contact_phone: university.contact_phone,
            contact_email: university.contact_email
        }

        const validatedData = UniversityDetailsSchema.safeParse(formattedDetails)

        if (!validatedData.success) {
            const newErrors: Partial<Record<keyof University, string>> = {};
            validatedData.error.issues.forEach((issue) => {
                const field = issue.path[0] as keyof University;
                newErrors[field] = issue.message;
            });
            setErrors(newErrors);
        } else {
            setErrors({});
        }
    }, [university.name, university.contact_phone, university.contact_email]);

    return (
        <div className="space-y-6 w-full">
            <div className="flex w-full gap-5">
                <Card className="w-[50%]">
                    <CardContent className="pt-4">
                        <div className="space-y-3">
                            <h3 className="text-md font-medium">Basic Information</h3>

                            <div className="grid gap-4">
                                <div className="grid gap-2">
                                    <Label className="text-xs" htmlFor="university-name">University Name</Label>
                                    <Input
                                        id="name"
                                        className={`text-sm h-8`}
                                        value={university.name || ""}
                                        onChange={(e) => {
                                            updateUniversityData("name", e.target.value)
                                            setErrors(prev => ({ ...prev, name: undefined }));
                                        }}
                                        placeholder="Enter university name"
                                    />
                                    <div className="flex justify-between items-center">
                                        <span className="text-xs text-red-500">{errors.name || ""}</span>
                                        <div>
                                            <SourcesPopover field="Program Title" sources={boundGetSources("name")} />
                                        </div>
                                    </div>
                                </div>

                                                {/* <div className="grid gap-2">
                                    <Label className="text-xs" htmlFor="description">Description</Label>
                                    <Textarea
                                        id="description"
                                        className="text-xs"
                                        value={university.description || ""}
                                        onChange={v => updateUniversityData("description", v.target.value)}
                                        placeholder="Enter university description"
                                        rows={4}
                                    />
                                </div> */}

                                <div className="grid gap-2">
                                    <Label className="text-xs" htmlFor="website">Website</Label>
                                    <div className="flex items-center gap-2">
                                        <Input
                                            id="website"
                                            className={`text-sm h-8 flex-1`}
                                            value={university.website || ""}
                                            onChange={(e) => {
                                                updateUniversityData("website", e.target.value)
                                                setErrors(prev => ({ ...prev, website: undefined }));
                                            }}
                                            placeholder="Enter university website"
                                        />
                                        {university.website && university.website !== "null" ? (
                                            <a
                                                href={ensureUrlProtocol(university.website)}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                            >
                                                <Button className="h-8">Open <ExternalLink /></Button>
                                            </a>
                                        ) : (
                                            <Button disabled className="h-8">Open <ExternalLink /></Button>
                                        )}
                                    </div>
                                    <div className="flex justify-end">
                                        <SourcesPopover
                                            field="Website"
                                            sources={boundGetSources("website")}
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>
                    </CardContent>
                    <CardContent className="pt-4">
                        <div className="space-y-3">
                            <h3 className="text-md font-medium">Contact Information</h3>

                            <div className="grid gap-4">
                                <div className="grid gap-2">
                                    <Label className="text-xs" htmlFor="email">Email</Label>
                                    <Input
                                        id="email"
                                        className={`text-xs h-8`}
                                        value={university.contact_email || ""}
                                        onChange={(e) => {
                                            updateUniversityData("contact_email", e.target.value)
                                            setErrors(prev => ({ ...prev, contact_email: undefined }));
                                        }}
                                        placeholder="Enter contact email"
                                        type="email"
                                    />
                                    <div className="flex justify-between items-center">
                                        <span className="text-xs text-red-500">{errors.contact_email || ""}</span>
                                        <div>
                                            <SourcesPopover field="Email" sources={boundGetSources("contact.email")} />
                                        </div>
                                    </div>
                                </div>

                                <div className="grid gap-2">
                                    <Label className="text-xs" htmlFor="phone">Phone Number</Label>
                                    <div className="flex">
                                        <span className="inline-flex items-center px-3 text-sm text-gray-900 bg-white border border-r-0 border-gray-300 rounded-l-md">
                                            +1
                                        </span>
                                        <Input
                                            type="tel"
                                            id="phone"
                                            name="phone"
                                            className={`text-sm h-8 rounded-l-none`}
                                            value={university.contact_phone || ""}
                                            onChange={(e) => {
                                                const formattedValue = formatPhoneNumber(e.target.value);
                                                updateUniversityData("contact_phone", formattedValue);
                                                setErrors(prev => ({ ...prev, contact_phone: undefined }));
                                            }}
                                            placeholder="(123) 456-7890"
                                        />
                                    </div>
                                    <div className="flex justify-between items-center">
                                        <span className="text-xs text-red-500">{errors.contact_phone || ""}</span>
                                        <div>
                                            <SourcesPopover field="Phone" sources={boundGetSources("contact.phone")} />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                {/* <Card className="w-[27%]">
                </Card> */}

                <Card className="w-[50%]">
                    <CardContent className="pt-4">
                        <h3 className="text-md font-medium">Media</h3>
                        <div className="space-y-3">
                            <div className="flex items-center space-x-4">
                                <div className="flex-1">
                                    <Label className="text-xs" htmlFor="logo">Logo URL</Label>
                                    <Input
                                        id="logo"
                                        className="text-sm h-8 w-full"
                                        value={university.logo_url || ""}
                                        onChange={(e) => {
                                            updateUniversityData("logo_url", e.target.value)
                                        }}
                                        placeholder="Enter logo URL"
                                    />
                                </div>
                                {university.logo_url ? (
                                    <Image
                                        width={100}
                                        height={50}
                                        src={ensureUrlProtocol(university.logo_url.toString())}
                                        alt="University Logo"
                                        className="object-contain"
                                        onError={(e) => {
                                            e.currentTarget.src = ""; // Clear image
                                            e.currentTarget.alt = "Invalid URL";
                                            e.currentTarget.className = "text-sm mt-2"; // Apply error style
                                        }}
                                    />
                                ) : (
                                    <div className="text-sm text-gray-500">No logo available</div>
                                )}
                            </div>
                            <div className="flex justify-end">
                                <SourcesPopover field="Media" sources={boundGetSources("university.logo_url")} />
                            </div>

                            <div className="grid gap-3">
                                <div className="grid gap-2">
                                    <Label className="text-xs" htmlFor="banner">Banner Image URL</Label>
                                    <Input
                                        id="banner"
                                        className="text-sm h-8"
                                        value={university.banner_image_url ? ensureUrlProtocol(university.banner_image_url.toString()) : ""}
                                        onChange={(e) => {
                                            updateUniversityData("banner_image_url", e.target.value)
                                        }}
                                        placeholder="Enter banner image URL"
                                    />
                                </div>
                                <div className="flex justify-end">
                                    <SourcesPopover field="Media" sources={boundGetSources("university.banner_image_url")} />
                                </div>
                            </div>

                            {university.banner_image_url && (
                                <Image
                                    src={university.banner_image_url.toString()}
                                    alt="University Banner"
                                    className="mt-4 w-full object-contain"
                                    width={100}
                                    height={50}
                                    onError={(e) => {
                                        e.currentTarget.src = ""; // Clear image
                                        e.currentTarget.alt = "Invalid URL";
                                    }}
                                />
                            )}
                        </div>
                    </CardContent>
                </Card>
            </div>
            <div className="flex justify-end">
                <Button onClick={onSave} disabled={!hasChanges || isSaving || !!errors.name || !!errors.contact_email || !!errors.contact_phone || !university.name || !university.contact_email || !university.contact_phone}>
                    {isSaving ? "Saving..." : "Save & Continue"}
                </Button>
            </div>
        </div>
    );
}

// Reusable input group component
function InputGroup({
    label,
    id,
    value,
    onChange,
    type = "text",
}: {
    label: string;
    id: string;
    value: string | number | null | undefined;
    onChange: (val: string) => void;
    type?: string;
}) {
    return (
        <div className="grid gap-2">
            <Label className="text-xs" htmlFor={id}>
                {label}
            </Label>
            <Input
                id={id}
                className="text-xs h-8"
                type={type}
                value={value?.toString() || ""}
                onChange={(e) => onChange(e.target.value)}
                placeholder={`Enter ${label.toLowerCase()}`}
            />
        </div>
    );
}

function ensureUrlProtocol(url: string) {
    if (url.match(/^https?:\/\//i)) {
        return url;
    }
    return `https://${url}`;
}

