import NextAuth from 'next-auth';
import GoogleProvider from 'next-auth/providers/google';
import GithubProvider from 'next-auth/providers/github';

export default NextAuth({
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    }),
    GithubProvider({
      clientId: process.env.GITHUB_CLIENT_ID!,
      clientSecret: process.env.GITHUB_CLIENT_SECRET!,
    }),
  ],
  callbacks: {
    async signIn({ user, account, profile }) {
      try {
        const res = await fetch('process.env.NEXT_PUBLIC_API_URL/api/v1/users/signup', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            email: user.email,
            first_name: profile.given_name || user.name?.split(' ')[0] || '',
            last_name: profile.family_name || user.name?.split(' ')[1] || '',
            oauth_provider: account.provider,
          }),
        });

        if (!res.ok) {
          const errorData = await res.json();
          throw new Error(errorData.message || 'Failed to sign up via OAuth');
        }

        return true; // Sign-in successful
      } catch (error) {
        console.error('Error during OAuth signup:', error);
        return false; // Block sign-in
      }
    },
  },
});
