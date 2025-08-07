"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  University,
  UniversityFieldSource,
  UniversityDetailsSchema,
} from "@/types/admin-universtiy";
import { ExternalLink } from "lucide-react";
import SourcesPopover from "@/components/admin/universities/sources-popover";
import { getSources } from "../university-form";
import Image from "next/image";
import { useEffect, useState } from "react";
import React from "react";
import { cn, ensureUrlProtocol } from "@/lib/utils";
import {
  Select,
  SelectValue,
  SelectTrigger,
  SelectItem,
  SelectContent,
} from "@/components/ui/select";
import CreatableSelect from "react-select/creatable";
import { useQuery } from "@tanstack/react-query";
import { fetchWithAuth } from "@/lib/api";
interface DetailsTabProps {
  university: University;
  universitySourceData: UniversityFieldSource[];
  updateUniversityData: (
    section: keyof University,
    value: string | number | null
  ) => void;
  onSave: () => Promise<void>;
  hasChanges: boolean;
  isSaving: boolean;
}

interface Group {
  id: number;
  name: string;
}

export default function DetailsTab({
  university,
  updateUniversityData,
  universitySourceData,
  onSave,
  hasChanges,
  isSaving,
}: DetailsTabProps) {
  const boundGetSources = (field: string) =>
    getSources(field, universitySourceData);
  const [errors, setErrors] = React.useState<
    Partial<Record<keyof University, string>>
  >({});

  // Add state to track failed image loads
  const [failedImages, setFailedImages] = useState<Set<string>>(new Set());
  const [isCreatingGroup, setIsCreatingGroup] = useState(false);
  const [groups, setGroups] = useState<Group[]>([])

  const { data: groupsData, isLoading: isGroupsLoading } = useQuery({
    queryKey: ["groupsData"],
    queryFn: async () => {
      try {
        const response = await fetchWithAuth(
          `${process.env.NEXT_PUBLIC_API_URL}/api/v1/university/university-groups`
        );
        if (!response.ok) {
          throw new Error("Failed to fetch states");
        }
        const data = await response.json();

        return data.map((name: string, index: number) => ({
          id: index + 1,
          name,
        }));

      } catch (error) {
        console.error("Error fetching states:", error);
        throw new Error("Failed to fetch states");
      }
    }
  })

  useEffect(() => {
    if (groupsData) {
      setGroups(groupsData);
    }
  }, [groupsData]);

  const formatPhoneNumber = (phone: string) => {
    let numericValue = phone.replace(/\D/g, "");
    numericValue = numericValue.slice(0, 10);
    return numericValue.length === 10
      ? numericValue.replace(
        /(\d{3})(\d{3})(\d{4})/,
        (match, p1, p2, p3) => `(${p1}) ${p2}-${p3}`
      )
      : numericValue;
  };

  useEffect(() => {
    const formattedDetails = {
      name: university.name,
      contact_phone: university.contact_phone,
      contact_email: university.contact_email,
    };

    const validatedData = UniversityDetailsSchema.safeParse(formattedDetails);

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

  // Reset failed images when URLs change
  useEffect(() => {
    setFailedImages(new Set());
  }, [university.logo_url, university.banner_image_url]);

  const websiteUrl = ensureUrlProtocol(university.website || "");
  const bannerImageUrl = ensureUrlProtocol(university.banner_image_url || "");
  const logoUrl = ensureUrlProtocol(university.logo_url || "");

  // Helper function to check if image URL is valid and not failed
  const isValidImageUrl = (url: string | null): boolean => {
    if (!url || url.trim() === "" || url === "http://" || url === "https://")
      return false;
    return !failedImages.has(url);
  };

  const handleImageError = (url: string) => {
    setFailedImages((prev) => new Set(prev).add(url));
  };

  const handleCreateGroup = (inputValue: string) => {
    // Handle creating a new university group
    const newGroup = { id: Date.now(), name: inputValue };  // Example, adjust as needed
    setGroups((prev) => [...prev, newGroup]);  // Assuming `groups` is a mutable list, adjust based on your data structure
    updateUniversityData("university_group", newGroup.name);  // Set the new group
  };

  return (
    <div className="space-y-6 w-full">
      <div className="flex w-full gap-5">
        <Card className="w-[50%]">
          <CardContent className="pt-4">
            <div className="space-y-3">
              <h3 className="text-md font-medium">Basic Information</h3>

              <div className="grid gap-4">
                <div className="grid gap-2">
                  <Label className="text-xs" htmlFor="university-name">
                    College Name
                  </Label>
                  <Input
                    id="name"
                    className={`text-sm h-8`}
                    value={university.name || ""}
                    onChange={(e) => {
                      updateUniversityData("name", e.target.value);
                      setErrors((prev) => ({ ...prev, name: undefined }));
                    }}
                    placeholder="Enter college name"
                  />
                  <div className="flex justify-between items-center">
                    <span className="text-xs text-red-500">
                      {errors.name || ""}
                    </span>
                    <div>
                      <SourcesPopover
                        field="Program Title"
                        sources={boundGetSources("name")}
                      />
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
                  <Label className="text-xs" htmlFor="website">
                    Website
                  </Label>
                  <div className="flex items-center gap-2">
                    <Input
                      id="website"
                      className={`text-sm h-8 flex-1`}
                      value={university.website || ""}
                      onChange={(e) => {
                        updateUniversityData("website", e.target.value);
                        setErrors((prev) => ({ ...prev, website: undefined }));
                      }}
                      placeholder="Enter college website"
                    />
                    {websiteUrl && (
                      <a
                        href={websiteUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <Button className="h-8">
                          Open <ExternalLink />
                        </Button>
                      </a>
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

              <div className="flex items-center justify-between gap-4">
                <div className="grid w-full gap-2">
                  <Label className="text-xs" htmlFor="email">
                    Email
                  </Label>
                  <Input
                    id="email"
                    className={`text-xs h-8`}
                    value={university.contact_email || ""}
                    onChange={(e) => {
                      updateUniversityData("contact_email", e.target.value);
                      setErrors((prev) => ({
                        ...prev,
                        contact_email: undefined,
                      }));
                    }}
                    placeholder="Enter contact email"
                    type="email"
                  />
                  <div className="flex justify-between items-center">
                    <span className="text-xs text-red-500">
                      {errors.contact_email || ""}
                    </span>
                    <div>
                      <SourcesPopover
                        field="Email"
                        sources={boundGetSources("contact.email")}
                      />
                    </div>
                  </div>
                </div>

                <div className="grid w-full gap-2">
                  <Label className="text-xs" htmlFor="phone">
                    Phone Number
                  </Label>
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
                        const formattedValue = formatPhoneNumber(
                          e.target.value
                        );
                        updateUniversityData("contact_phone", formattedValue);
                        setErrors((prev) => ({
                          ...prev,
                          contact_phone: undefined,
                        }));
                      }}
                      placeholder="(123) 456-7890"
                    />
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-xs text-red-500">
                      {errors.contact_phone || ""}
                    </span>
                    <div>
                      <SourcesPopover
                        field="Phone"
                        sources={boundGetSources("contact.phone")}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>

          <CardContent className="pt-4">
            <div className="space-y-3">
              <h3 className="text-md font-medium">
                School & Campus Information
              </h3>

              <div className="flex items-center justify-between gap-4">
                <div className="grid w-full gap-2">
                  <Label className="text-xs" htmlFor="school_size">
                    School Size
                  </Label>
                  <Input
                    id="school_size"
                    className={`text-xs h-8`}
                    value={university.school_size || ""}
                    onChange={(e) => {
                      updateUniversityData("school_size", e.target.value);
                      setErrors((prev) => ({
                        ...prev,
                        school_size: undefined,
                      }));
                    }}
                    placeholder="Enter school size"
                    type="text"
                  />
                  <div className="flex justify-between items-center">
                    <span className="text-xs text-red-500">
                      {errors.school_size || ""}
                    </span>
                    <div>
                      <SourcesPopover
                        field="school_size"
                        sources={boundGetSources("school_size")}
                      />
                    </div>
                  </div>
                </div>

                <div className="grid w-full gap-2">
                  <Label className="text-xs" htmlFor="campus_setting">
                    Campus Setting
                  </Label>
                  <Select
                    value={String(university.campus_setting || "")}
                    onValueChange={(value) =>
                      updateUniversityData("campus_setting", value)
                    }
                  >
                    <SelectTrigger className="text-xs h-8" id="campus_setting">
                      <SelectValue placeholder="Select campus setting" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Urban">Urban</SelectItem>
                      <SelectItem value="Suburban">Suburban</SelectItem>
                      <SelectItem value="Rural">Rural</SelectItem>
                    </SelectContent>
                  </Select>
                  <div className="flex justify-between items-center">
                    <span className="text-xs text-red-500">
                      {errors.campus_setting || ""}
                    </span>
                    <div>
                      <SourcesPopover
                        field="campus_setting"
                        sources={boundGetSources("campus_setting")}
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid w-full gap-2">
                <Label className="text-xs" htmlFor="university_group">
                  University Group
                </Label>
                <CreatableSelect
                  id="university_group"
                  isClearable
                  isDisabled={isCreatingGroup}  // Control this flag to disable while creating a new group
                  placeholder={
                    isCreatingGroup
                      ? "Creating new group..."
                      : "Select or create a university group..."
                  }
                  options={groups.map((group) => ({
                    value: group.id,
                    label: group.name,
                    ...group, // Pass the entire group object
                  }))}
                  onChange={(newValue: any) => {
                    // Handle the selected group
                    const selectedGroup = newValue ? newValue.name : null; // Pass only the 'value' (the ID)
                    updateUniversityData("university_group", selectedGroup); // Pass the selected group ID
                  }}
                  onCreateOption={handleCreateGroup}  // Function to handle new group creation
                  value={
                    university.university_group
                      ? { value: university.university_group, label: university.university_group }
                      : null
                  }
                  unstyled
                  classNames={{
                    control: ({ isFocused }) =>
                      cn(
                        "flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm transition-colors",
                        "placeholder:text-muted-foreground focus-visible:outline-none",
                        "disabled:cursor-not-allowed disabled:opacity-50",
                        isFocused && "ring-1 ring-ring",
                        errors.university_group && "border-destructive ring-destructive"
                      ),
                    placeholder: () => "text-muted-foreground",
                    input: () => "text-sm",
                    menu: () =>
                      "mt-2 rounded-md border bg-popover text-popover-foreground shadow-md py-1",
                    menuList: () => "text-sm",
                    option: ({ isFocused, isSelected }) =>
                      cn(
                        "relative flex cursor-default select-none items-center rounded-sm px-2 py-1.5 outline-none transition-colors",
                        isSelected && "bg-primary text-primary-foreground",
                        isFocused &&
                        !isSelected &&
                        "bg-accent text-accent-foreground",
                        !isFocused &&
                        !isSelected &&
                        "text-popover-foreground hover:bg-accent hover:text-accent-foreground"
                      ),
                    singleValue: () => "text-foreground",
                    valueContainer: () => "gap-1 flex flex-wrap items-center",
                    clearIndicator: () =>
                      "p-1 text-muted-foreground hover:text-foreground",
                    dropdownIndicator: () =>
                      "p-1 text-muted-foreground hover:text-foreground",
                    indicatorSeparator: () => "bg-input mx-2 my-2 w-[1px]",
                    noOptionsMessage: () =>
                      "text-muted-foreground p-2 text-sm",
                    loadingIndicator: () => "text-muted-foreground",
                    loadingMessage: () => "text-muted-foreground p-2 text-sm",
                  }}
                  components={{
                    LoadingIndicator: () => (
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-gray-900"></div>
                    ),
                  }}
                />
                {errors.university_group && (
                  <p className="text-sm text-destructive mt-1">
                    {errors.university_group}
                  </p>
                )}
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
                  <Label className="text-xs" htmlFor="logo">
                    Logo URL
                  </Label>
                  <Input
                    id="logo"
                    className="text-sm h-8 w-full"
                    value={university.logo_url || ""}
                    onChange={(e) => {
                      updateUniversityData("logo_url", e.target.value);
                    }}
                    placeholder="Enter logo URL"
                  />
                </div>
                {isValidImageUrl(logoUrl) ? (
                  <Image
                    width={100}
                    height={50}
                    src={logoUrl!}
                    alt="College Logo"
                    className="object-contain"
                    onError={() => handleImageError(logoUrl!)}
                  />
                ) : (
                  <div className="w-[100px] h-[50px] flex items-center justify-center text-xs text-gray-500 border border-gray-200 rounded">
                    {university.logo_url ? "Invalid URL" : "No logo"}
                  </div>
                )}
              </div>
              <div className="flex justify-end">
                <SourcesPopover
                  field="Media"
                  sources={boundGetSources("university.logo_url")}
                />
              </div>

              <div className="grid gap-3">
                <div className="grid gap-2">
                  <Label className="text-xs" htmlFor="banner">
                    Banner Image URL
                  </Label>
                  <Input
                    id="banner"
                    className="text-sm h-8"
                    value={university.banner_image_url || ""}
                    onChange={(e) => {
                      updateUniversityData("banner_image_url", e.target.value);
                    }}
                    placeholder="Enter banner image URL"
                  />
                </div>
                <div className="flex justify-end">
                  <SourcesPopover
                    field="Media"
                    sources={boundGetSources("university.banner_image_url")}
                  />
                </div>
              </div>

              {university.banner_image_url &&
                isValidImageUrl(university.banner_image_url) ? (
                <Image
                  src={university.banner_image_url as string}
                  alt="College Banner"
                  className="mt-4 w-full object-contain"
                  width={400}
                  height={200}
                  onError={() =>
                    handleImageError(university.banner_image_url as string)
                  }
                />
              ) : university.banner_image_url ? (
                <div className="mt-4 w-full h-[200px] flex items-center justify-center text-sm text-gray-500 border border-gray-200 rounded">
                  Invalid banner image URL
                </div>
              ) : null}
            </div>
          </CardContent>
        </Card>
      </div>
      <div className="flex justify-end">
        <Button
          onClick={onSave}
          disabled={
            !hasChanges ||
            isSaving ||
            !!errors.name ||
            !!errors.contact_email ||
            !!errors.contact_phone
          }
        >
          {/* || !university.contact_email || !university.contact_phone */}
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
