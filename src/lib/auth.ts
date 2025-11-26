import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { sendEmail } from "./email";
import { env } from "@/env";
import { randomUUID } from "crypto";
import { PasswordResetEmail } from "@/emails/password-reset";

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user: schema.user,
      session: schema.session,
      account: schema.account,
      verification: schema.verification,
    },
  }),
  secret: env.BETTER_AUTH_SECRET || "fallback-secret-for-development-only",
  baseURL: env.NEXT_PUBLIC_PORTAL_URL || "http://localhost:3000",
  // Custom UUID generation
  advanced: {
    database: {
      generateId: () => randomUUID(),
    },
  },
  // Custom user configuration with field mappings
  user: {
    additionalFields: {
      firstName: {
        type: "string",
        required: false,
        input: true,
      },
      lastName: {
        type: "string",
        required: false,
        input: true,
      },
      dateOfBirth: {
        type: "string",
        required: false,
        input: true,
      },
      parentEmail: {
        type: "string",
        required: false,
        input: true,
      },
      state: {
        type: "string",
        required: false,
        defaultValue: "",
        input: true,
      },
      isActive: {
        type: "boolean",
        required: true,
        defaultValue: true,
        input: false, // Don't allow user to set this
      },
      currentGrade: {
        type: "number",
        required: false,
        input: true,
      },
      phoneNumber: {
        type: "string",
        required: false,
        input: true,
      },
      gender: {
        type: "string",
        required: false,
        input: true,
      },
      about: {
        type: "string",
        required: false,
        input: true,
      },
      preference: {
        type: "string",
        required: false,
        input: true,
      },
      stripeSubscriptionStatus: {
        type: "string",
        required: false,
        input: false,
      },
      surveyStartAt: {
        type: "string",
        required: false,
      },
    },

  },
  emailAndPassword: {
    enabled: true,
    autoSignIn: true,
    sendResetPassword: async ({ user, url }) => {
      await sendEmail({
        to: user.email,
        subject: "Reset your password - Qoollege",
        template: PasswordResetEmail({
          userFirstname:
            (user as any).firstName ||
            user.name?.split(" ")[0] ||
            user.email.split("@")[0],
          resetPasswordUrl: url,
        }),
      });
    },
  },
  // emailVerification: {
  //   sendOnSignUp: true,
  //   sendVerificationEmail: async ({ user, url, token }) => {
  //     await sendEmail({
  //       to: user.email,
  //       subject: "Verify your email address - Qoollege",
  //       template: VerificationEmail({
  //         verificationUrl: url,
  //         verificationCode: token,
  //       }),
  //     });
  //   },
  // },
  socialProviders: {
    google: {
      clientId: env.GOOGLE_CLIENT_ID,
      clientSecret: env.GOOGLE_CLIENT_SECRET,
      mapProfileToUser: (profile) => {
        // Extract first and last names from Google profile
        const nameParts = profile.name?.split(" ") || [];
        const firstName = nameParts[0] || "";
        const lastName = nameParts.slice(1).join(" ") || "";

        return {
          firstName,
          lastName,
        };
      },
    },
    // github: {
    //   clientId: process.env.GITHUB_CLIENT_ID!,
    //   clientSecret: process.env.GITHUB_CLIENT_SECRET!,
    //   mapProfileToUser: (profile) => {
    //     const nameParts = profile.name?.split(" ") || [];
    //     const firstName = nameParts[0] || "";
    //     const lastName = nameParts.slice(1).join(" ") || "";

    //     return {
    //       firstName,
    //       lastName,
    //       name: profile.name || `${firstName} ${lastName}`.trim(),
    //     };
    //   },
    // },
  },
  // plugins: [
  //   customSession(async ({ user, session }) => {
  //     const roles = await db.query.userRoles.findMany({
  //       where: eq(schema.userRoles.userId, user.id),
  //     });

  //     const userData = await db
  //       .select()
  //       .from(schema.user)
  //       .where(eq(schema.user.id, user.id))
  //       .limit(1);

  //     return {
  //       ...session,
  //       roles: roles ? roles.map((role) => role.role) : [],
  //       isActive: userData[0].isActive,
  //       stripeCustomerId: userData[0].stripeCustomerId,
  //     };
  //   }),
  // ],
});
