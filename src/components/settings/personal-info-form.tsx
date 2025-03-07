"use client";

import { useState, useEffect } from "react";
import { Camera, Info, User } from "lucide-react";
import { format, getYear } from "date-fns";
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

import { PersonalInfo } from "@/types/settings";
import { DatePicker } from "../ui/date-picker";
import toast from "react-hot-toast";
import { fetchWithAuth } from "@/lib/api";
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

  const [checkData, setCheckData] = useState<PersonalInfo>({
    firstName: "",
    lastName: "",
    phoneNumber: "",
    dateOfBirth: "",
    gender: "",
    about: "",
    profilePicture: "",
  });

  const formatPhoneNumber = (phone: string) => {
    let numericValue = phone.replace(/\D/g, ""); // Remove non-numeric characters
    numericValue = numericValue.slice(0, 10); // Limit to 10 digits

    // Format as (XXX) XXX-XXXX if length is 10
    return numericValue.length === 10
      ? numericValue.replace(/(\d{3})(\d{3})(\d{4})/, (match, p1, p2, p3) => `(${p1}) ${p2}-${p3}`)
      : numericValue; // Return unformatted if not 10 digits
  };


  useEffect(() => {
    const fetchUserData = async () => {
      try {
        console.log("Fetching user data...");
        const response = await fetchWithAuth(
          `${process.env.NEXT_PUBLIC_API_URL}/api/v1/users/me`,
          { method: "GET" }
        );

        console.log("Response Status:", response.status);

        if (!response.ok) {
          const errorText = await response.text();
          console.error("Error fetching user data:", errorText);
          toast.error(`Failed to fetch user data`);
          return;
        }

        const userData = await response.json();
        console.log("User Data:", userData);

        const formattedData: PersonalInfo = {
          firstName: userData.first_name || "",
          lastName: userData.last_name || "",
          phoneNumber: formatPhoneNumber(userData.phone_number || ""),
          dateOfBirth: userData.date_of_birth || "",
          gender: userData.gender || "",
          about: userData.about || "",
          profilePicture: userData.image || "",
        };

        setData(formattedData);
        setCheckData(formattedData);
      } catch (error) {
        console.error("Error fetching user data:", error);
        toast.error("An unexpected error occurred.");
      }
    };

    fetchUserData();
  }, []);
  //Check for modified data
  const [isModified, setIsModified] = useState(false);
  useEffect(() => {
    setIsModified(JSON.stringify(data) !== JSON.stringify(checkData));
  }, [data, checkData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const requestData = {
      first_name: data.firstName,
      last_name: data.lastName,
      // email: session?.user?.email,
      date_of_birth: data.dateOfBirth,
      gender: data.gender,
      phone_number: data.phoneNumber,
      about: data.about,
    };

    try {
      const response = await fetchWithAuth(
        process.env.NEXT_PUBLIC_API_URL + `/api/v1/users/me`,
        {
          method: "PATCH",
          body: JSON.stringify(requestData),
        }
      );

      // Log the API response

      if (!response.ok) {
        // Handle server error response
        try {
          const errorData = await response.json();
          console.error("Server returned an error:", errorData);
          toast.error(
            errorData.message || "Failed to update user information."
          );
        } catch (jsonError) {
          console.error(
            "Failed to parse error response as JSON. Raw response:",
            await response.text()
          );
          toast.error("An unexpected error occurred.");
        }
        return;
      }

      const updatedData = await response.json();
      toast.success("User information updated successfully!");

      setIsModified(false);
      // Optionally pass the updated data to a parent component or update the local state
      onSubmit(data);
    } catch (error) {
      console.error("Error updating user information:", error);
      toast.error("An unexpected error occurred. Please try again.");
    }
  };

  return (
    <form onSubmit={handleSubmit} className="max-w-5xl">
      <div className="space-y-12">
        <div className="pb-8">
          <h2 className="text-lg font-medium mb-2">Personal Info</h2>

          <div className="mt-10 space-y-12">
            {/* Profile Picture Section */}
            {/* <div className="grid grid-cols-1 gap-x-8 gap-y-10 md:grid-cols-3">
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
                  <div className="h-[136px] w-[136px] rounded-full  flex items-center justify-center cursor-pointer">
                    {session?.user?.image ? (
                      <img
                        src={session.user.image}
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
            </div> */}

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
                    placeholder={data?.firstName}
                    className="mt-2 "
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
                    placeholder={data?.lastName}
                    className="mt-2 "
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-x-8 gap-y-3 md:grid-cols-3">
              <div>
                <h3 className="text-sm font-medium text-[#18181B]">
                  Phone Number
                </h3>
                <p className="mt-1 text-sm text-[#71717A]">
                  Edit or enter phone no
                </p>
              </div>

              <div className="md:col-span-2">
                <div className="flex">
                  <span className="inline-flex items-center px-3 text-sm text-gray-900 bg-gray-100 border border-r-0 border-gray-300 rounded-l-md">
                    +1
                  </span>
                  <Input
                    id="phoneNumber"
                    type="tel"
                    value={data.phoneNumber}
                    onChange={(e) => {
                      const formattedValue = formatPhoneNumber(e.target.value); // Format the phone number
                      setData({ ...data, phoneNumber: formattedValue });
                    }}
                    placeholder="(123) 456-7890"
                    className="rounded-l-none"
                  />

                </div>
              </div>
            </div>

            {/* Date of Birth Section */}
            <div className="grid grid-cols-1 gap-x-8 gap-y-3 md:grid-cols-3">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-medium text-[#18181B]">
                    Date of Birth
                  </h3>
                  <HoverCard>
                    <HoverCardTrigger>
                      <Info className="h-4 w-4 text-[#71717A]" />
                    </HoverCardTrigger>
                    <HoverCardContent className="w-80">
                      <div className="space-y-2">
                        <h4 className="text-sm font-semibold">
                          Why do we need your DOB?
                        </h4>
                        <p className="text-sm text-muted-foreground">
                          We need this information to confirm your age and
                          determine whether we need parental or guardianship
                          consent
                        </p>
                      </div>
                    </HoverCardContent>
                  </HoverCard>
                </div>
                <p className="mt-1 text-sm text-[#71717A]">
                  Edit your DOB here
                </p>
              </div>

              <div className="md:col-span-2">
                {/* <Label htmlFor="dateOfBirth">Date of Birth</Label> */}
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
            <div className="grid grid-cols-1 gap-x-8 gap-y-3 md:grid-cols-3">
              <div>
                <h3 className="text-sm font-medium text-[#18181B]">Gender</h3>
                <p className="mt-1 text-sm text-[#71717A]">
                  Edit your gender here
                </p>
              </div>

              <div className="md:col-span-2">
                {/* <Label htmlFor="gender">Gender</Label> */}
                <Select
                  value={data.gender}
                  onValueChange={(value) => setData({ ...data, gender: value })}
                >
                  <SelectTrigger className="mt-2 ">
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
            <div className="grid grid-cols-1 gap-x-8 gap-y-3 md:grid-cols-3">
              <div>
                <h3 className="text-sm font-medium text-[#18181B]">About</h3>
                <p className="mt-1 text-sm text-[#71717A]">
                  Enter your bio here
                </p>
              </div>

              <div className="md:col-span-2">
                {/* <Label htmlFor="about">About</Label> */}
                <Textarea
                  id="about"
                  value={data.about}
                  onChange={(e) => setData({ ...data, about: e.target.value })}
                  placeholder="Write something about yourself"
                  className=" min-h-[120px] "
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-6 flex items-center justify-end gap-2">
        <Button
          className="border"
          disabled={!isModified}
          type="button"
          variant="ghost"
          onClick={() => setData(checkData)} // Reset data to initial state
        >
          Cancel
        </Button>
        <Button
          type="submit"
          variant="default"
          className={
            isModified
              ? "bg-primary hover:bg-[#1939B7]/90 !text-white"
              : "bg-gray-300 text-gray-500 cursor-not-allowed"
          }
          disabled={!isModified}
        >
          Save
        </Button>
      </div>
    </form>
  );
}
