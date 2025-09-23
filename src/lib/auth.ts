import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { sendEmail } from "./email";

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "pg",
  }),
  secret:
    process.env.BETTER_AUTH_SECRET || "fallback-secret-for-development-only",
  baseURL: process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
  emailAndPassword: {
    enabled: true,
    autoSignIn: true,
    // sendResetPassword: async ({ user, url }) => {
    //   await sendEmail({
    //     to: user.email,
    //     subject: "Reset your password - PiSharp",
    //     template: ResetPasswordEmail({
    //       userFirstname: user.name?.split(" ")[0] || user.email.split("@")[0],
    //       resetPasswordUrl: url,
    //     }),
    //   });
    // },
  },
  //   emailVerification: {
  //     sendOnSignUp: true,
  //     sendVerificationEmail: async ({ user, url, token }) => {
  //       await sendEmail({
  //         to: user.email,
  //         subject: "Verify your email address - PiSharp",
  //         template: VerificationEmail({
  //           verificationUrl: url,
  //           verificationCode: token,
  //         }),
  //       });
  //     },
  //   },
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    },
    // github: {
    //   clientId: process.env.GITHUB_CLIENT_ID!,
    //   clientSecret: process.env.GITHUB_CLIENT_SECRET!,
    // },
    linkedin: {
      clientId: process.env.LINKEDIN_CLIENT_ID!,
      clientSecret: process.env.LINKEDIN_CLIENT_SECRET!,
    },
  },
});
