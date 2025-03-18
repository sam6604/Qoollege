import { z } from "zod";

export interface NavItem {
  title: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

export interface SettingsTab {
  title: string;
  value: string;
}

export interface PersonalInfo {
  firstName: string;
  lastName: string;
  phoneNumber: string;
  dateOfBirth: string;
  gender: string;
  about: string;
  profilePicture?: string;
}

export const PersonalInfoSchema = z
  .object({
    firstName: z.string().min(1, "First name is required"),
    lastName: z.string().min(1, "Last name is required"),
    gender: z.string().min(1, "Gender is required"),
    dateOfBirth: z.string().min(1, "Date of birth is required"),
    phoneNumber: z.string().min(10, "Phone number must be at least 10 digits"),
    // email: z.string().email("Invalid email address").optional(),
    // parentEmail: z.union([z.literal(""), z.string().email()]),
    about: z.string().optional(),
  })
  .refine(
    (data) => {
      const age = calculateAge(data.dateOfBirth);
      if (age < 13) {
        return false;
      }
      return true;
    },
    {
      message: "Date of birth must be at least 13 years old",
      path: ["dateOfBirth"],
    }
  );

  const calculateAge = (dateOfBirth: string): number => {
    const today = new Date();
    const birthDate = new Date(dateOfBirth);
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    if (
      monthDiff < 0 ||
      (monthDiff === 0 && today.getDate() < birthDate.getDate())
    ) {
      age--;
    }
    return age;
  };