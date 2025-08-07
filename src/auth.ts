import NextAuth, { type Session } from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import CredentialsProvider from "next-auth/providers/credentials";
import { jwtDecode } from "jwt-decode";

// Helper function to add retry logic
async function fetchWithRetry(
  url: string,
  options: RequestInit,
  retries = 3,
  delay = 2000
) {
  try {
    const response = await fetch(url, options);

    if (response.status === 503 && retries > 0) {
      console.log(
        `Backend service unavailable, retrying in ${
          delay / 1000
        } seconds... (${retries} retries left)`
      );
      await new Promise((resolve) => setTimeout(resolve, delay));
      return fetchWithRetry(url, options, retries - 1, delay);
    }

    return response;
  } catch (error) {
    if (retries > 0) {
      console.log(
        `Fetch error, retrying in ${
          delay / 1000
        } seconds... (${retries} retries left)`
      );
      await new Promise((resolve) => setTimeout(resolve, delay));
      return fetchWithRetry(url, options, retries - 1, delay);
    }
    throw error;
  }
}

export const {
  handlers: { GET, POST },
  auth,
  signIn,
  signOut,
} = NextAuth({
  session: {
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60, // 30 days
    updateAge: 24 * 60 * 60, // Update session every 24 hours
  },
  debug: true, // Enable debug mode
  secret: process.env.AUTH_SECRET,
  trustHost: true, // Trust the host for better compatibility
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
      authorization: {
        params: {
          access_type: "offline",
          response_type: "code",
        },
      },
    }),
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          throw new Error("Missing email or password");
        }

        try {
          // @ts-ignore
          const formData = new URLSearchParams({
            grant_type: "password",
            username: credentials.email,
            password: credentials.password,
            scope: "",
            client_id: process.env.CLIENT_ID!,
            client_secret: process.env.CLIENT_SECRET!,
          });

          const response = await fetch(
            `${process.env.NEXT_PUBLIC_API_URL}/api/v1/login/access-token`,
            {
              method: "POST",
              headers: {
                Accept: "application/json",
                "Content-Type": "application/x-www-form-urlencoded",
              },
              body: formData.toString(),
            }
          );

          const data = await response.json();

          // Check for specific error messages in the response
          if (data.detail === "Incorrect email or password") {
            return null; // This will trigger a CredentialsSignin error
          }

          if (!response.ok) {
            console.error("API error:", data);
            return null; // Return null instead of throwing to let NextAuth handle it
          }

          return data;
        } catch (error) {
          console.error("Login error:", error);
          return null; // Return null instead of throwing to let NextAuth handle it
        }
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user, account, trigger, session }) {
      if (trigger === "update" && session) {
        // console.log(
        //   "JWT Callback - Update triggered with session:",
        //   JSON.stringify(session)
        // );

        // Handle scidUpdate
        if (session.scidUpdate) {
          // console.log(
          //   `JWT Callback - Updating scid from "${token.scid}" to "${session.scidUpdate}"`
          // );
          token.scid = session.scidUpdate;
        }

        // Handle isActiveUpdate
        if (session.isActiveUpdate !== undefined) {
          // console.log(
          //   `JWT Callback - Updating isActive from "${token.isActive}" to "${session.isActiveUpdate}"`
          // );
          token.isActive = session.isActiveUpdate;
        }

        // Handle roles update
        if (session.roles) {
          // console.log(
          //   `JWT Callback - Updating roles from "${JSON.stringify(token.roles)}" to "${JSON.stringify(session.roles)}"`
          // );
          token.roles = session.roles;
        }
      }

      if (user && account) {
        let backendToken: any;
        if (account.provider === "google") {
          try {
            // Check if id_token exists
            if (!account.id_token) {
              console.error("Missing id_token in Google account data");
              throw new Error("Missing Google ID token");
            }

            // Use retry logic for the backend API call
            const response = await fetchWithRetry(
              `${process.env.NEXT_PUBLIC_API_URL}/api/v1/login/google?id_token=${account.id_token}`,
              {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                },
              },
              3, // 3 retries
              3000 // 3 seconds between retries
            );

            if (!response.ok) {
              // Check for specific error codes
              if (response.status === 503) {
                throw new Error(
                  "Backend service is temporarily unavailable. Please try again in a few moments."
                );
              } else {
                const errorText = await response.text();
                throw new Error(
                  `Authentication failed: ${response.status} ${errorText}`
                );
              }
            }

            const data = await response.json();
            backendToken = data.access_token;

            if (!backendToken) {
              throw new Error("Backend did not return an access token");
            }
          } catch (error) {
            console.error("Google token exchange error:", error);
            // Rethrow with a more user-friendly message
            if (error instanceof Error) {
              if (error.message.includes("503")) {
                throw new Error(
                  "Our authentication service is temporarily unavailable. Please try again in a few moments."
                );
              }
            }
            throw error;
          }
        } else {
          // For credentials, we already have the access token
          backendToken = user.access_token;
        }

        try {
          const decodedToken = jwtDecode<any>(backendToken);
          // Transform roles from array of objects to array of strings
          const roles = decodedToken.roles
            ? decodedToken.roles.map((role: { role: string }) => role.role)
            : [];

          return {
            ...token,
            backendToken,
            tokenType: user.token_type || "bearer",
            firstName: decodedToken.first_name,
            lastName: decodedToken.last_name,
            exp: decodedToken.exp,
            sub: decodedToken.sub,
            email: decodedToken.email,
            // Add all fields from the decoded token
            scid: decodedToken.stripe_customer_id || "",
            isActive: decodedToken.is_active || false,
            roles: roles,
            stripeSubscriptionStatus:
              decodedToken.stripe_subscription_status || null,
          };
        } catch (error) {
          console.error("Token decode error:", error);
          throw new Error("Failed to decode backend token");
        }
      }

      return token;
    },
    async session({ session, token }: { session: Session; token: any }) {
      const updatedSession = {
        ...session,
        backendToken: token.backendToken,
        tokenType: token.tokenType,
        user: {
          ...session.user,
          firstName: token.firstName,
          lastName: token.lastName,
          sub: token.sub,
          email: token.email,
          // Add all fields from the token
          scid: token.scid || "",
          isActive: token.isActive || false,
          roles: token.roles || [],
          stripeSubscriptionStatus: token.stripeSubscriptionStatus || null,
        },
        expires: new Date(token.exp * 1000).toISOString(),
      };

      return updatedSession;
    },
  },
  pages: {
    signIn: "/sign-in",
    error: "/auth/error", // Add a custom error page
    signOut: "/signout",
  },
  events: {
    async signIn(message) {
      // console.log("Sign in event:", message);
    },
    async signOut(message) {
      // console.log("Sign out event:", message);
    },
    async updateUser(message) {
      // console.log("Update user event:", message);
    },
  },
});
