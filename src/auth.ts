import NextAuth, { Session } from "next-auth"
import GoogleProvider from "next-auth/providers/google"
import CredentialsProvider from "next-auth/providers/credentials"
import { JwtPayload, jwtDecode } from "jwt-decode"


export const {
  handlers: { GET, POST },
  auth,
  signIn,
  signOut,
} = NextAuth({
  session: {
    strategy: "jwt",
  },
  secret: process.env.AUTH_SECRET,
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
      authorization: {
        params: {
          prompt: "consent",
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
        console.log(credentials)
        if (!credentials?.email || !credentials?.password) {
          throw new Error("Missing email or password")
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
          })

          const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/login/access-token`, {
            method: "POST",
            headers: {
              Accept: "application/json",
              "Content-Type": "application/x-www-form-urlencoded",
            },
            body: formData.toString(),
          })

          if (!response.ok) {
            throw new Error("Invalid credentials")
          }

          const data = await response.json()
          
          return data
        } catch (error) {
          console.error("Login error:", error)
          return null
        }
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user, account }) {
      if (user && account) {
        
        let backendToken: any
        if (account.provider === "google") {


          const response  = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/login/google?id_token=${account.id_token}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },

        })
          if (!response.ok) {
            throw new Error("Failed to exchange Google token")
          }
          const data = await response.json()
          backendToken = data.access_token
        } else {
          // For credentials, we already have the access token
          backendToken = user.access_token
        }

        const decodedToken = jwtDecode<any>(backendToken)

     
        return {
          ...token,
          backendToken,
          tokenType: user.token_type,
          firstName: decodedToken.first_name!,
          lastName: decodedToken.last_name,
          exp: decodedToken.exp,
          sub: decodedToken.sub,
          email: decodedToken.email,
        }
      }
      return token
    },
    async session({ session, token }:{ session: Session, token: any }) {
      return {
        ...session,
        backendToken: token.backendToken,
        tokenType: token.tokenType,
        user: {
          ...session.user,
          firstName: token.firstName,
          lastName: token.lastName,
          sub: token.sub,
          email: token.email,
        },
        expires: new Date(token.exp * 1000).toISOString(),
      }
    },
  },
  pages: {
    signIn: "/login",
  },
})

