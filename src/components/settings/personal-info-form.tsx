"use client";

import React from "react";
import { PersonalInfoSchema, PersonalInfo } from "@/types/settings";
import { useState, useEffect } from "react";
import { Info } from "lucide-react";
import { format, getYear, differenceInYears } from "date-fns";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import { Skeleton } from "@/components/ui/skeleton";
import { DatePicker } from "../ui/date-picker";
import toast from "react-hot-toast";
import { fetchWithAuth } from "@/lib/api";
import Loader from "../ui/loader";
import { useQueryClient } from "@tanstack/react-query";

interface PersonalInfoFormProps {
  initialData?: PersonalInfo;
  onSubmit: (data: PersonalInfo) => void;
}

export function PersonalInfoForm({
  initialData,
  onSubmit,
}: PersonalInfoFormProps) {
  const [data, setData] = useState<PersonalInfo>({
    first_name: initialData?.first_name || "",
    last_name: initialData?.last_name || "",
    phone_number: initialData?.phone_number || "",
    date_of_birth: initialData?.date_of_birth || "",
    gender: initialData?.gender || "",
    about: initialData?.about || "",
    profilePicture: initialData?.profilePicture || "",
    parent_email: initialData?.parent_email || "",
  });

  const queryClient = useQueryClient();

  const [errors, setErrors] = useState<
    Partial<Record<keyof PersonalInfo, string>>
  >({});
  const [checkData, setCheckData] = useState<PersonalInfo>(data);
  const [isLoading, setIsLoading] = useState(true);
  const [showParentEmail, setShowParentEmail] = useState(false);
  // Add a state to track if the user has manually changed their DOB to 18+
  const [userIs18Plus, setUserIs18Plus] = useState(false);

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

  const calculateAge = (birthDate: string): number => {
    const today = new Date();
    const birth = new Date(birthDate);
    return differenceInYears(today, birth);
  };

  useEffect(() => {
    const fetchUserData = async () => {
      try {
        const formattedData: PersonalInfo = {
          first_name: initialData?.first_name || "",
          last_name: initialData?.last_name || "",
          phone_number: formatPhoneNumber(initialData?.phone_number || ""),
          date_of_birth: initialData?.date_of_birth || "",
          gender: initialData?.gender || "",
          about: initialData?.about || "",
          profilePicture: initialData?.profilePicture || "",
          parent_email: initialData?.parent_email || "",
        };

        setData(formattedData);
        setCheckData(formattedData);

        // Check initial age
        if (initialData?.date_of_birth) {
          const age = calculateAge(initialData.date_of_birth);
          setUserIs18Plus(age >= 18);
        }
      } catch (error) {
        console.error("Error fetching user data:", error);
        toast.error("An unexpected error occurred.");
      } finally {
        setIsLoading(false);
      }
    };

    fetchUserData();
  }, [initialData]);

  const [isModified, setIsModified] = useState(false);
  useEffect(() => {
    setIsModified(JSON.stringify(data) !== JSON.stringify(checkData));
  }, [data, checkData]);

  useEffect(() => {
    // If user has manually set their age to 18+, don't show parent email
    if (userIs18Plus) {
      setShowParentEmail(false);
      return;
    }

    // Show parent email field if it already exists in the data and user is not 18+
    if (
      initialData?.parent_email &&
      initialData.parent_email.trim() !== "" &&
      !userIs18Plus
    ) {
      setShowParentEmail(true);
    }

    // If date of birth exists, check age to determine if parent email should be shown
    if (data.date_of_birth && !userIs18Plus) {
      const age = calculateAge(data.date_of_birth);
      if (age < 18) {
        setShowParentEmail(true);
      }
    }
  }, [initialData?.parent_email, data.date_of_birth, userIs18Plus]);

  const validateForm = () => {
    // Check if parent email is required but not provided
    if (
      showParentEmail &&
      (!data.parent_email || data.parent_email.trim() === "")
    ) {
      setErrors((prev) => ({
        ...prev,
        parent_email: "Parent email is required for users under 18",
      }));
      return false;
    }

    const result = PersonalInfoSchema.safeParse(data);

    if (!result.success) {
      const newErrors: Partial<Record<keyof PersonalInfo, string>> = {};
      result.error.errors.forEach((err) => {
        const fieldName = err.path[0] as keyof PersonalInfo;
        newErrors[fieldName] = err.message;
      });
      setErrors(newErrors);
      return false;
    }

    setErrors({});
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      toast.error("Please fill all required fields.");
      return;
    }

    const requestData = {
      first_name: data.first_name || "",
      last_name: data.last_name || "",
      date_of_birth: data.date_of_birth || "",
      gender: data.gender || "",
      phone_number: data.phone_number.replace(/\D/g, "") || "",
      about: data.about || "",
      parent_email: showParentEmail ? data.parent_email || "" : null,
    };

    try {
      setIsLoading(true);

      const response = await fetchWithAuth(
        `${process.env.NEXT_PUBLIC_API_URL}/api/v1/users/me`,
        {
          method: "PATCH",
          body: JSON.stringify(requestData),
        }
      );

      let responseBody;
      try {
        responseBody = await response.json(); // Read response **once**
        console.log("Response Body:", responseBody);
      } catch (error) {
        console.error("Failed to parse response JSON.");
        responseBody = null;
      }

      if (!response.ok) {
        console.error("Server returned an error:", responseBody);
        toast.error(
          responseBody?.message || "Failed to update user information."
        );
        return;
      }

      toast.success("User information updated successfully!");
      // Invalidate the query to refetch preferences
      queryClient.invalidateQueries({ queryKey: ["recommendations"] });
      queryClient.invalidateQueries({ queryKey: ["recommendations-poll"] });

      setIsLoading(false);
      setIsModified(false);
      onSubmit(data);
    } catch (error) {
      console.error("Error updating user information:", error);
      toast.error("An unexpected error occurred. Please try again.");
    }
  };

  const renderSkeletonOrContent = (content: React.ReactNode) => {
    return isLoading ? <Skeleton className="h-10 w-full" /> : content;
  };
  return (
    <>
      {isLoading ? (
        <div className="flex justify-center items-center">
          <Loader className="w-16 h-16" />
        </div>
      ) : (
        <>
          <form onSubmit={handleSubmit} className="max-w-5xl">
            <div className="space-y-12">
              <div className="pb-8">
                <h2 className="text-lg font-medium mb-2">Personal Info</h2>

                <div className="mt-10 space-y-12">
                  {/* Name Section */}
                  <div className="grid grid-cols-1 gap-x-8 gap-y-10 md:grid-cols-3">
                    <div>
                      <h3 className="text-sm font-medium">
                        First and Last Name
                      </h3>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Edit your first or last name here
                      </p>
                    </div>

                    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 md:col-span-2">
                      <div>
                        <Label htmlFor="firstName">
                          First Name <span className="text-destructive">*</span>
                        </Label>
                        {renderSkeletonOrContent(
                          <Input
                            id="first_name"
                            value={data.first_name}
                            onChange={(e) => {
                              const value = e.target.value;
                              if (
                                /^[\p{L}'-]*$/u.test(value) &&
                                value.length <= 64
                              ) {
                                setData({ ...data, first_name: value });
                              }
                            }}
                            placeholder="Enter your first name"
                            className="mt-2"
                          />
                        )}
                        {errors.first_name && (
                          <p className="text-destructive text-sm mt-1">
                            {errors.first_name}
                          </p>
                        )}
                      </div>

                      <div>
                        <Label htmlFor="lastName">
                          Last Name <span className="text-destructive">*</span>
                        </Label>
                        {renderSkeletonOrContent(
                          <Input
                            id="lastName"
                            value={data.last_name}
                            onChange={(e) => {
                              const value = e.target.value;
                              if (
                                /^[\p{L}'-]*$/u.test(value) &&
                                value.length <= 64
                              ) {
                                setData({ ...data, last_name: value });
                              }
                            }}
                            placeholder="Enter your last name"
                            className="mt-2"
                          />
                        )}
                        {errors.last_name && (
                          <p className="text-destructive text-sm mt-1">
                            {errors.last_name}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Phone Number Section */}
                  <div className="grid grid-cols-1 gap-x-8 gap-y-3 md:grid-cols-3">
                    <div>
                      <h3 className="text-sm font-medium">
                        Phone Number <span className="text-destructive">*</span>
                      </h3>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Edit or enter phone no
                      </p>
                    </div>

                    <div className="md:col-span-2">
                      <div>
                        <div className="flex">
                          <span className="inline-flex items-center px-3 text-sm text-foreground bg-muted border border-r-0 border-input rounded-l-md">
                            +1
                          </span>
                          {renderSkeletonOrContent(
                            <Input
                              id="phoneNumber"
                              type="tel"
                              value={data.phone_number}
                              onChange={(e) => {
                                const formattedValue = formatPhoneNumber(
                                  e.target.value
                                );
                                setData({
                                  ...data,
                                  phone_number: formattedValue,
                                });
                              }}
                              placeholder="(123) 456-7890"
                              className="rounded-l-none"
                            />
                          )}
                        </div>

                        {errors.phone_number && (
                          <p className="text-destructive text-sm mt-1">
                            {errors.phone_number}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Date of Birth Section */}
                  <div className="grid grid-cols-1 gap-x-8 gap-y-3 md:grid-cols-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-medium">
                          Date of Birth{" "}
                          <span className="text-destructive">*</span>
                        </h3>
                        <HoverCard>
                          <HoverCardTrigger>
                            <Info className="h-4 w-4 text-muted-foreground" />
                          </HoverCardTrigger>
                          <HoverCardContent className="w-80">
                            <div className="space-y-2">
                              <h4 className="text-sm font-semibold">
                                Why do we need your DOB?
                              </h4>
                              <p className="text-sm text-muted-foreground">
                                We need this information to confirm your age and
                                determine whether we need parental or
                                guardianship consent
                              </p>
                            </div>
                          </HoverCardContent>
                        </HoverCard>
                      </div>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Edit your DOB here
                      </p>
                    </div>

                    <div className="md:col-span-2">
                      {renderSkeletonOrContent(
                        <DatePicker
                          className="rounded-md"
                          selectedDate={
                            data.date_of_birth.length === 0
                              ? null
                              : new Date(data.date_of_birth)
                          }
                          setDateFn={(date) => {
                            if (!date) return;

                            const formattedDate = format(date, "yyyy-MM-dd");

                            // Check if user is under 18
                            const age = calculateAge(formattedDate);

                            if (age < 18) {
                              // If under 18, show parent email field
                              setUserIs18Plus(false);
                              setShowParentEmail(true);
                              setData({
                                ...data,
                                date_of_birth: formattedDate,
                              });
                            } else {
                              // If 18+, clear parent email and hide the field
                              setUserIs18Plus(true);
                              setShowParentEmail(false);
                              setData({
                                ...data,
                                date_of_birth: formattedDate,
                                parent_email: "", // Clear parent email
                              });
                            }
                          }}
                          startYear={getYear(new Date()) - 100}
                          endYear={getYear(new Date()) - 13}
                        />
                      )}
                      {errors.date_of_birth && (
                        <p className="text-destructive text-sm">
                          {errors.date_of_birth}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Gender Section */}
                  <div className="grid grid-cols-1 gap-x-8 gap-y-3 md:grid-cols-3">
                    <div>
                      <h3 className="text-sm font-medium">
                        Gender <span className="text-destructive">*</span>
                      </h3>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Edit your gender here
                      </p>
                    </div>

                    <div className="md:col-span-2">
                      {renderSkeletonOrContent(
                        <Select
                          value={data.gender}
                          onValueChange={(value) =>
                            setData({ ...data, gender: value })
                          }
                        >
                          <SelectTrigger className="mt-2">
                            <SelectValue placeholder="Select" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="male">Male</SelectItem>
                            <SelectItem value="female">Female</SelectItem>
                            <SelectItem value="other">Other</SelectItem>
                          </SelectContent>
                        </Select>
                      )}
                      {errors.gender && (
                        <p className="text-destructive text-sm">
                          {errors.gender}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Parent Email Section */}
                  {showParentEmail && (
                    <div className="grid grid-cols-1 gap-x-8 gap-y-3 md:grid-cols-3">
                      <div>
                        <h3 className="text-sm font-medium">
                          Parent's Email{" "}
                          <span className="text-destructive">*</span>
                        </h3>
                        <p className="mt-1 text-sm text-muted-foreground">
                          Required for users under 18
                        </p>
                      </div>

                      <div className="md:col-span-2">
                        {renderSkeletonOrContent(
                          <Input
                            id="parentEmail"
                            type="email"
                            value={data.parent_email || ""}
                            onChange={(e) => {
                              // Allowed characters in email
                              const allowedEmailCharacters =
                                /^[a-zA-Z0-9@._+-]*$/;
                              const value = e.target.value;

                              // Max email length
                              const maxEmailLength = 100;

                              // Reject invalid input
                              if (
                                !allowedEmailCharacters.test(value) ||
                                value.length > maxEmailLength
                              ) {
                                return;
                              }

                              setData({ ...data, parent_email: value });
                            }}
                            placeholder="Enter parent's email address"
                            className="mt-2"
                          />
                        )}
                        {errors.parent_email && (
                          <p className="text-destructive text-sm mt-1">
                            {errors.parent_email}
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  {/* About Section */}
                  <div className="grid grid-cols-1 gap-x-8 gap-y-3 md:grid-cols-3">
                    <div>
                      <h3 className="text-sm font-medium">About</h3>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Enter your bio here
                      </p>
                    </div>

                    <div className="md:col-span-2">
                      {renderSkeletonOrContent(
                        <Textarea
                          id="about"
                          value={data.about}
                          onChange={(e) =>
                            setData({ ...data, about: e.target.value })
                          }
                          placeholder="Write something about yourself"
                          className="min-h-[120px]"
                          maxLength={1000}
                        />
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2">
              <Button
                className="rounded-full"
                disabled={!isModified || isLoading}
                type="button"
                variant="ghost"
                onClick={() => setData(checkData)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="default"
                className={
                  isModified && !isLoading
                    ? ""
                    : "bg-muted text-muted-foreground cursor-not-allowed"
                }
                disabled={!isModified || isLoading}
              >
                Save
                {isLoading ? <Loader /> : ""}
              </Button>
            </div>
          </form>
        </>
      )}
    </>
  );
}
