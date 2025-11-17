import { z } from "zod";
import { type LucideIcon } from "lucide-react";

export interface NavItem {
  title: string;
  href: string;
  icon: LucideIcon;
  children?: NavItem[];
}

export interface SettingsTab {
  title: string;
  value: string;
}

export interface PersonalInfo {
  first_name: string;
  last_name: string;
  phone_number: string;
  date_of_birth: string;
  gender: string;
  current_grade?: number;
  about: string;
  profilePicture?: string;
  parent_email?: string;
}

export const PersonalInfoSchema = z
  .object({
    first_name: z.string().min(1, "First name is required"),
    last_name: z.string().min(1, "Last name is required"),
    gender: z.string().min(1, "Gender is required"),
    date_of_birth: z.string().min(1, "Date of birth is required"),
    phone_number: z.string().min(10, "Phone number must be at least 10 digits"),
    current_grade: z
      .union([z.literal(9), z.literal(10), z.literal(11), z.literal(12)])
      .optional(),
    // email: z.string().email("Invalid email address").optional(),
    // parentEmail: z.union([z.literal(""), z.string().email()]),
    about: z.string().optional(),
  })
  .refine(
    (data) => {
      const age = calculateAge(data.date_of_birth);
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
