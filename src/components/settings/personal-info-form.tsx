"use client";

import { useState } from "react";
import { Camera, Info } from "lucide-react";
import { format, getYear } from "date-fns";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from '@/hooks/use-toast'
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

import { PersonalInfo } from "@/types/settings";
import { DatePicker } from "../ui/date-picker";
import { useSession } from "next-auth/react"

interface PersonalInfoFormProps {
  initialData?: PersonalInfo;
  onSubmit: (data: PersonalInfo) => void;
}

export function PersonalInfoForm({
  initialData,
  onSubmit,
}: PersonalInfoFormProps) {
  const [data, setData] = useState<PersonalInfo>(
    initialData || {
      firstName: "",
      lastName: "",
      phoneNumber: "",
      dateOfBirth: "",
      gender: "",
      about: "",
      profilePicture: "",
    }
  );

  // Get id from cookie or hardcoded userId
  const userId = "fa353882-af9b-438c-975b-49b9eaf8202f";
  const { toast } = useToast()
  const { data: session } = useSession()
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    const requestData = {
      first_name: data.firstName || session?.user?.firstName,
      last_name: data.lastName || session?.user?.lastName,
      // email: session?.user?.email,
      date_of_birth: data.dateOfBirth,
      gender: data.gender,
      phone_number: data.phoneNumber,
      about: data.about,
      parent_email: "user@e.com"
      // Replace with the actual email field if available
    };

    try {
      const response = await fetch(process.env.NEXT_PUBLIC_API_URL + "/api/v1/users/me", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJleHAiOjE3Mzk5NzA5MTIsInN1YiI6IjZlNTkyN2Y2LWU2ZGItNGY0MC04NThjLWUyM2IwYzc4OGJhZSIsImZpcnN0X25hbWUiOm51bGwsImxhc3RfbmFtZSI6bnVsbCwiZW1haWwiOiJhZG1pbkBleGFtcGxlLmNvbSJ9.ZRZmDG2yl1JwQeBOyPeCFsbf6PTjEaqiiL-2tN-q490`, // Replace with actual token
          Accept: "application/json",
        },
        body: JSON.stringify(requestData),
      });

      // Log the API response
      console.log("API Response:", response);
      console.log(session?.user?.id);
      if (!response.ok) {
        // Handle server error response
        try {
          const errorData = await response.json();
          console.error("Server returned an error:", errorData);
          toast({
            title: "Error",
            description: errorData.message || "Failed to update user information.",
            variant: "destructive",
          });
        } catch (jsonError) {
          console.error(
            "Failed to parse error response as JSON. Raw response:",
            await response.text()
          );
          toast({
            title: "Error",
            description: "An unexpected error occurred.",
            variant: "destructive",
          });
        }
        return;
      }

      const updatedData = await response.json();
      console.log("User updated successfully:", updatedData);

      toast({
        title: "Success",
        description: "User information updated successfully!",
        variant: "destructive",
      });

      // Optionally pass the updated data to a parent component or update the local state
      onSubmit(data);
    } catch (error) {
      console.error("Error updating user information:", error);
      toast({
        title: "Error",
        description: "An error occurred. Please try again.",
        variant: "destructive",
      });
    }
  };


  return (
    <form onSubmit={handleSubmit} className="max-w-5xl">
      <div className="space-y-12">
        <div className="pb-12">
          <h2 className="text-lg font-medium mb-2">Personal Info</h2>

          <div className="mt-10 space-y-12">
            {/* Profile Picture Section */}
            <div className="grid grid-cols-1 gap-x-8 gap-y-10 md:grid-cols-3">
              <div>
                <h3 className="text-sm font-medium text-[#18181B]">
                  Profile Picture
                </h3>
                <p className="mt-1 text-sm text-[#71717A]">
                  Click to upload profile picture.
                </p>
              </div>

              <div className="md:col-span-2">
                <div className="flex flex-col">
                  <div className="h-[136px] w-[136px] rounded-full bg-[#F4F4F5] flex items-center justify-center cursor-pointer">
                    {data.profilePicture ? (
                      <img
                        src={data.profilePicture}
                        alt="Profile"
                        className="h-full w-full rounded-full object-cover"
                      />
                    ) : (
                      <Camera className="h-12 w-12 text-[#0066FF]" />
                    )}
                  </div>
                  <p className="mt-2 text-xs text-[#71717A]">
                    Jpeg, png file formats are supported. Max file size 5mb
                  </p>
                </div>
              </div>
            </div>

            {/* Name Section */}
            <div className="grid grid-cols-1 gap-x-8 gap-y-10 md:grid-cols-3">
              <div>
                <h3 className="text-sm font-medium text-[#18181B]">
                  First and Last Name
                </h3>
                <p className="mt-1 text-sm text-[#71717A]">
                  Edit your first or last name here
                </p>
              </div>

              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 md:col-span-2">
                <div>
                  <Label htmlFor="firstName">First Name</Label>
                  <Input
                    id="firstName"
                    value={data.firstName}
                    onChange={(e) =>
                      setData({ ...data, firstName: e.target.value })
                    }
                    placeholder={session?.user?.firstName}
                    className="mt-2 bg-[#F4F4F5]"
                  />
                </div>
                <div>
                  <Label htmlFor="lastName">Last Name</Label>
                  <Input
                    id="lastName"
                    value={data.lastName}
                    onChange={(e) =>
                      setData({ ...data, lastName: e.target.value })
                    }
                    placeholder={session?.user?.lastName}
                    className="mt-2 bg-[#F4F4F5]"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-x-8 gap-y-10 md:grid-cols-3">
              <div>
                <h3 className="text-sm font-medium text-[#18181B]">Phone Number</h3>
                <p className="mt-1 text-sm text-[#71717A]">
                  Edit or enter phone no
                </p>
              </div>

              <div className="md:col-span-2">
                <Label htmlFor="phoneNumber">Phone Number</Label>
                <Input
                  id="phoneNumber"
                  value={data.phoneNumber}
                  onChange={(e) => setData({ ...data, phoneNumber: e.target.value })}
                  placeholder="0000-00000"
                  className="mt-2 bg-[#F4F4F5]"
                />
              </div>
            </div>

            {/* Date of Birth Section */}
            <div className="grid grid-cols-1 gap-x-8 gap-y-10 md:grid-cols-3">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-medium text-[#18181B]">Date of Birth</h3>
                  <HoverCard>
                    <HoverCardTrigger>
                      <Info className="h-4 w-4 text-[#71717A]" />
                    </HoverCardTrigger>
                    <HoverCardContent className="w-80">
                      <div className="space-y-2">
                        <h4 className="text-sm font-semibold">Why do we need your DOB?</h4>
                        <p className="text-sm text-muted-foreground">
                          We need this information to confirm your age and determine whether
                          we need parental or guardianship consent
                        </p>
                      </div>
                    </HoverCardContent>
                  </HoverCard>
                </div>
                <p className="mt-1 text-sm text-[#71717A]">Edit your DOB here</p>
              </div>

              <div className="md:col-span-2">
                <Label htmlFor="dateOfBirth">Date of Birth</Label>
                <DatePicker
                  selectedDate={
                    data.dateOfBirth.length === 0
                      ? null
                      : new Date(data.dateOfBirth)
                  }
                  setDateFn={(date) =>
                    setData({
                      ...data,
                      dateOfBirth: format(date, "yyyy-MM-dd"),
                    })
                  }
                  startYear={getYear(new Date()) - 100}
                  endYear={getYear(new Date()) - 13}
                />
              </div>
            </div>

            {/* Gender Section */}
            <div className="grid grid-cols-1 gap-x-8 gap-y-10 md:grid-cols-3">
              <div>
                <h3 className="text-sm font-medium text-[#18181B]">Gender</h3>
                <p className="mt-1 text-sm text-[#71717A]">
                  Edit your gender here
                </p>
              </div>

              <div className="md:col-span-2">
                <Label htmlFor="gender">Gender</Label>
                <Select
                  value={data.gender}
                  onValueChange={(value) => setData({ ...data, gender: value })}
                >
                  <SelectTrigger className="mt-2 bg-[#F4F4F5]">
                    <SelectValue placeholder="Select" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="male">Male</SelectItem>
                    <SelectItem value="female">Female</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* About Section */}
            <div className="grid grid-cols-1 gap-x-8 gap-y-10 md:grid-cols-3">
              <div>
                <h3 className="text-sm font-medium text-[#18181B]">About</h3>
                <p className="mt-1 text-sm text-[#71717A]">
                  Enter your bio here
                </p>
              </div>

              <div className="md:col-span-2">
                <Label htmlFor="about">About</Label>
                <Textarea
                  id="about"
                  value={data.about}
                  onChange={(e) => setData({ ...data, about: e.target.value })}
                  placeholder="Write something about yourself"
                  className="mt-2 min-h-[120px] bg-[#F4F4F5]"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-6 flex items-center justify-end gap-x-6">
        <Button type="button" variant="ghost">
          Cancel
        </Button>
        <Button
          type="submit"
          variant="default"
          className="bg-primary hover:bg-[#1939B7]/90 !text-white"
        >
          Save
        </Button>
      </div>
    </form>
  );
}
