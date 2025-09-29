We will migrate the test-preparation module that works on next-auth & custom-python-backend as of now, to use next-js 15 server actions for user action based API calls. For all the GET calls, where we know what to show the user before the page loads (like all tests, test-questions, review-questions), we will get the data directly using drizzle in a server component, and stream it to the client using suspense.

#

For auth, we now use better-auth. Example of better-auth implementation can be seen as follows:

1. Server Component:
   src\app\(dashboard)\layout.tsx
   src\utils\get-user-server.ts

2. Server Action
   src\lib\actions\user\update-user.ts

#

The typed drizzle schema is present in @src\db\schema.ts.

#

The tests schema has a config jsonb, where the user selects what subjects they want the test to include. Sample JSON:

--
{
"subjects": [
"ebrw",
"math"
],
"number_of_questions": 54,
"subject_question_counts": {
"ebrw": 54,
"math": 44
}
}
--

## Similarly, the questions table has a content JSON column that looks like this:

{
"visual_type": "mcq",
"question_text": "How many solutions does the equation $$10(15x - 9) = -15(6 - 10x)$$ have?",
"explanation": "To determine the number of solutions for the equation, we first need to simplify it. We can do this by using the distributive property on both sides of the equation. The given equation is: $$10(15x - 9) = -15(6 - 10x)$$ First, distribute the 10 on the left side: $$10 \\times 15x - 10 \\times 9 = 150x - 90$$ Next, distribute the -15 on the right side: $$-15 \\times 6 - (-15) \\times 10x = -90 + 150x$$ Now, set the simplified sides equal to each other: $$150x - 90 = -90 + 150x$$ We can rearrange the terms on the right side to match the left side: $$150x - 90 = 150x - 90$$ At this point, we can see that both sides of the equation are identical. This means that the equation is an identity, and it is true for any value of x. If we try to isolate x by subtracting $$150x$$ from both sides, we are left with: $$-90 = -90$$ Since this is a true statement, it confirms that the original equation is true for all possible values of x. Therefore, the equation has infinitely many solutions.",
"hint": "- Start by applying the distributive property to both sides of the equation to remove the parentheses.\n- After distributing, simplify both sides of the equation.\n- Compare the simplified expressions on both sides. If they are identical, what does that tell you about the number of solutions? If the variable terms cancel out and the constants are different, there are no solutions. If the variable terms do not cancel out, there is one solution.",
"options": [
"Exactly one",
"Exactly two",
"Infinitely many",
"Zero"
],
"correct_answer": [
2
]
}
--

It also has a tags json column that looks like this:

##

{
"source_pdf": "Digital SAT BBPT#1 Math (upd 8-7-24).pdf",
"pdf_hash": "749ac397c00b05b9320d0e97b5fa96ca",
"page_number": 28
}

##

The test_responses table, has two json columns:

1. response

##

{
"timestamp": "2025-08-28T09:03:01.658331",
"qType": "mcq",
"ans": [
3
]
}

##

2. evaluation_metadata

##

{
"correct_answer": [
2
],
"user_answer": [
3
],
"evaluation_method": "exact_match"
}

##
