import NextAuth from "next-auth"
import Credentials from "next-auth/providers/credentials"
import { db } from "@/lib/db"
import { compare } from "bcryptjs"

export const { handlers, signIn, signOut, auth } = NextAuth({
  providers: [
    Credentials({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      authorize: async (credentials) => {
        const email = credentials.email as string
        const password = credentials.password as string

        if (!email || !password) return null

        const user = await db.user.findUnique({
          where: { email }
        })

        if (!user) return null

        const isMatch = await compare(password, user.password)

        if (!isMatch) return null

        return {
          id: user.id,
          name: user.username,
          email: user.email,
          onboardingComplete: user.onboardingComplete,
          activeProfile: user.activeProfile,
          role: user.role,
          image: user.avatarUrl
        }
      },
    }),
  ],
  callbacks: {
    async redirect({ url, baseUrl }) {
      // If the URL already points somewhere specific (e.g., /admin), respect it
      if (url.startsWith(baseUrl) && url !== baseUrl && url !== `${baseUrl}/`) {
        return url
      }
      return `${baseUrl}/dashboard`
    },

    async jwt({ token, user, trigger, session }) {
      if (user) {
        token.id = user.id as string
        token.sub = user.id as string
        token.onboardingComplete = user.onboardingComplete
        token.activeProfile = user.activeProfile
        token.role = user.role as string
        token.image = user.image
      }

      if (trigger === "update" && session) {
        return { ...token, ...session }
      }

      return token
    },

    async session({ session, token }) {
      if (session.user) {
        if (token.id) session.user.id = token.id as string
        else if (token.sub) session.user.id = token.sub

        session.user.onboardingComplete = token.onboardingComplete as boolean
        session.user.activeProfile = token.activeProfile as "BUYER" | "SELLER"
        session.user.role = token.role as string
        session.user.image = token.image as string
        session.user.impersonatingFromId = token.impersonatingFromId as string | undefined
      }
      return session
    }
  },
  pages: {
    signIn: "/signin",
  },
})