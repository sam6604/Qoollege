Core module route directory:

/src/app/(dashboard)/essay-genie

Provided is a complete directory of our essay-genie module, that currently is dependent upon next-auth and custom-backend calls. With the new implementation, we can directly interact with the database using drizzle orm for all the necessary operations. The UX should remain exactly the same.

You may refer to the /src/db/@schema.ts file for the table details.

The example of better-auth usage for server components is in /src/app/(dashboard)/@layout.tsx , and for serverside validation / calls, an example is in src/lib/actions/user/update-user.ts. We can remove all next-auth references, and also fetchWithAuth function all together within the /essay-genie next-app route, and move to either fetching data in the server components directly, or creating server actions in the src/lib/actions/essay-genie

You can create multiple files for actions, as deemed necessary. You can use vercel's AI SDK for the gemini calls, use pnpm for install.

The old API routes with the python logic are also provided below.

@essay_genie.py

Please follow the best modern nextjs patterns and clean practices for a great and smooth UX.

- Also here's how the common app essay's are flagged in the db. In the extra_data jsonb, this is how they're stored:

##

{
"Common app": "Yes"
}

##
