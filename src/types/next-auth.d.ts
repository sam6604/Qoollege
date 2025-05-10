import type { DefaultSession, DefaultUser } from "next-auth";

declare module "next-auth" {
  interface Session extends DefaultSession {
    backendToken: string;
    tokenType: string;
    user: {
      firstName: string;
      lastName: string;
      sub: string;
      email: string;
      scid: string;
      isActive: boolean;
      roles: string[];
      stripeSubscriptionStatus: string | null;
    } & DefaultSession["user"];
    expires: string;
  }

  interface User extends DefaultUser {
    access_token: string;
    token_type: string;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    backendToken: string;
    tokenType: string;
    firstName: string;
    lastName: string;
    exp: number;
    sub: string;
    email: string;
  }
}
