import { z } from "zod";

export const selectRoleSchema = z.object({
  role: z
    .object({
      id: z.string(),
      image: z.string(),
      name: z.string(),
    })
    .optional(),
});

export type BasicInfoData = {
  firstName: string;
  lastName: string;
  gender: string;
  dateOfBirth: string;
  phoneNumber: string;
  email: string;
  parentEmail?: string;
  aboutMe?: string;
};
export const basicInfoSchema = z
  .object({
    firstName: z.string().min(1, "First name is required"),
    lastName: z.string().min(1, "Last name is required"),
    gender: z.string().min(1, "Gender is required"),
    dateOfBirth: z.string().min(1, "Date of birth is required"),
    phoneNumber: z.string().min(10, "Phone number must be at least 10 digits"),
    email: z.string().email("Invalid email address"),
    parentEmail: z.string().email("Invalid email address"),
    aboutMe: z.string().optional(),
  })
  .refine(
    (data) => {
      const age = calculateAge(data.dateOfBirth);
      if (age < 12) {
        return false;
      }
      return true;
    },
    {
      message: "Date of birth must be at least 12 years old",
      path: ["dateOfBirth"],
    }
  );

// .refine(
//   (data) => {
//     const age = calculateAge(data.dateOfBirth)
//     if (age < 16) {
//       return !!data.parentEmail
//     }
//     return true
//   },
//   {
//     message: "Parent's email is required for users under 16",
//     path: ["parentEmail"],
//   },
// )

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

const currentYear = new Date().getFullYear()

export const educationSchema = z.object({
  educations: z.array(
    z
      .object({
        id: z.string(),
        school: z.object({
          id: z.string(),
          name: z.string().min(1, "Please enter a School."),
          // city: z.string().optional(),
          // state: z.string().optional(),
          // website: z.string().optional(),
        }),
        currentlyStudying: z.boolean(),
         graduationYear: z.string().min(0).nullable(),//.refine(
        //   (value) => {
        //     if (!/^\d{4}$/.test(value)) {
        //       return false
        //     }
        //     const year = parseInt(value, 10)
        //     return year >= currentYear-10 && year <= currentYear+10
        //   },
        //   {
        //     message: `Graduation year must be between ${currentYear-10} and ${currentYear+10}.`,
        //     path: ["graduationYear"],
        //   }
        // ),
        gpa: z.number().min(0).max(4).nullable(),
        act: z.number().min(1).nullable(),
        sat: z.number().min(1).nullable()
      })
      .refine(
        (data) => {
          if (!data.currentlyStudying && !data.graduationYear) {
            return false;
          }
          return true;
        },
        {
          message: "Graduation Year is required if not currently studying",
          path: ["graduationYear"],
        }
      )
      .refine(
        (data) => {
          if (!data.currentlyStudying && !data.gpa) {
            return false;
          }
          return true;
        },
        {
          message: "GPA is required if education is completed",
          path: ["gpa"],
        }
      )
      .refine(
        (data) => {
          if (!data.school.name) {
            return false;
          }
          return true;
        },
        {
          message: "High School name is required",
          path: ["school"],
        }
      )
      .refine(
        (data) => {
          if (!data.currentlyStudying && !data.act) {
            return false;
          }
          return true;
        },
        {
          message: "ACT is required if education is completed",
          path: ["act"],
        }
      )
      .refine(
        (data) => {
          if (!data.currentlyStudying && !data.sat) {
            return false;
          }
          return true;
        },
        {
          message: "SAT is required if education is completed",
          path: ["sat"],
        }
      )
  ),
  // .min(1, "At least one education record is required"),
});

export interface School {
  id: string;
  name: string;
  city?: string | null;
  state?: string | null;
  website?: string | null;
}

export const workSchema = z.object({
  works: z.array(
    z.object({
      id: z.string(),
      job_title: z.string().min(1, "Job title is required"),
      employer: z.string().min(1, "Employer name is required"),
      job_description: z.string().min(1, "Job description is required"),
      start_date: z.string().min(1, "Start date is required"),
      end_date: z.string().optional().nullable(),
      currently_working: z.boolean(),
      // years_of_experience : z.number().optional().nullable()
    })
    .refine(
      (data) => {
        if (!data.currently_working && !data.end_date) {
          return false;
        }
        return true;
      },
      {
        message: "End date is required if not currently studying",
        path: ["end_date"],
      }
    )
    .refine(
      (data) => {
        if (data.start_date && data.end_date) {
          const startDate = new Date(data.start_date);
          const endDate = new Date(data.end_date);
          return startDate <= endDate;
        }
        return true;
      },
      {
        message: "End date must be after start date",
        path: ["end_date"],
      }
    )
  ),
  // .min(1, "At least one work experience record is required"),
});

export type SelectRoleData = z.infer<typeof selectRoleSchema>;
export type EducationData = z.infer<typeof educationSchema>;
export type WorkData = z.infer<typeof workSchema>;

export const resumeSchema = z.object({
  resume: z
    .object({
      file: z.custom<File>(),
      name: z.string(),
      url: z.string().optional(),
    })
    .refine((data) => {
      const validTypes = [
        "application/pdf",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "image/png",
      ];
      return validTypes.includes(data.file.type);
    }, "Invalid file type. Only PDF, DOCX, and PNG files are allowed")
    .refine((data) => {
      const maxSize = 5 * 1024 * 1024; // 5MB in bytes
      return data.file.size <= maxSize;
    }, "File size must be less than 5MB"),
});

export type ResumeData = z.infer<typeof resumeSchema>;
