import { z } from "zod";

// Helper function to calculate age from date of birth
export const calculateAge = (dateOfBirth: Date): number => {
  const today = new Date();
  const birthDate = new Date(dateOfBirth);
  let age = today.getFullYear() - birthDate.getFullYear();
  const m = today.getMonth() - birthDate.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  return age;
};

export const baseSchema = z
  .object({
    email: z.string().email("Invalid email address"),
    firstName: z.string().min(2, "First name must be at least 2 characters"),
    lastName: z.string().min(2, "Last name must be at least 2 characters"),
    dateOfBirth: z
      .date({
        required_error: "Date of birth is required",
      })
      .nullable(),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
      .regex(/[a-z]/, "Password must contain at least one lowercase letter")
      .regex(/[0-9]/, "Password must contain at least one number"),
    confirmPassword: z.string(),
    acceptTerms: z.boolean(),
    parentEmail: z.string().optional(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords don't match",
    path: ["confirmPassword"],
  })
  .refine((data) => data.acceptTerms === true, {
    message: "You must accept the terms and conditions",
    path: ["acceptTerms"],
  })
  .refine((data) => data.dateOfBirth !== null, {
    message: "Date of birth is required",
    path: ["dateOfBirth"],
  })
  .refine(
    (data) => {
      // If under 18, parent email is required
      if (data.dateOfBirth) {
        const age = calculateAge(data.dateOfBirth);
        if (age < 18 && !data.parentEmail) {
          return false;
        }
      }
      return true;
    },
    {
      message: "Parent's email is required for users under 18",
      path: ["parentEmail"],
    }
  )
  .refine(
    (data) => {
      // If parent email provided, validate format
      if (data.parentEmail && data.parentEmail.trim()) {
        return /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(data.parentEmail);
      }
      return true;
    },
    {
      message: "Please enter a valid parent email address",
      path: ["parentEmail"],
    }
  )
  .refine(
    (data) => {
      // Parent email can't be same as user email
      if (data.parentEmail && data.parentEmail.trim() && data.email) {
        return data.parentEmail.toLowerCase().trim() !== data.email.toLowerCase().trim();
      }
      return true;
    },
    {
      message: "Parent's email cannot be the same as your email",
      path: ["parentEmail"],
    }
  );

// Type for the form data
export type FormData = z.infer<typeof baseSchema> & {
  state?: string;
};

export const loginSchema = z.object({
  email: z.string().email({ message: "Invalid email address" }),
  password: z
    .string()
    .min(8, { message: "Password must be at least 8 characters long" }),
});

export type LoginFormValues = z.infer<typeof loginSchema>;

export const forgotPasswordSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
});

export type ForgotPasswordFormData = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z
  .object({
    password: z.string().min(8, "Password must be at least 8 characters"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export type ResetPasswordFormData = z.infer<typeof resetPasswordSchema>;
