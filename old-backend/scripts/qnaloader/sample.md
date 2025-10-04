In the sample.md file, I’ve provided three examples:

How to upload a file to Gemini

How to get a structured response

How to enable thinking

For our implementation, I want thinking to be enabled when calling Gemini.
Each PDF page should be sent individually as part of our extract method.

In the structured response from extract, the response class should have the following properties:

question_type: can be "mcq" or "paragraph".

content: contains all remaining content in Markdown format.

The content should include:

Subject: Extract from Evidence-Based Reading and Writing (EBRW) or Math.

Category:

For EBRW: craft and structure, information and ideas, standard English conventions, expression of ideas.

For Math: algebra, advanced math, problem solving and data analysis, geometry and trigonometry.

Difficulty: Determined automatically by AI.

Question:

Include the full question text.

For English questions, include the relevant paragraph as well.

Formatting: All questions, options, and content should be in LaTeX.

e.g. pdf upload

from google import genai
from google.genai import types
import pathlib
import httpx

client = genai.Client()

# Retrieve and encode the PDF byte
file_path = pathlib.Path('large_file.pdf')

# Upload the PDF using the File API
sample_file = client.files.upload(
  file=file_path,
)

prompt="Summarize this document"

response = client.models.generate_content(
  model="gemini-2.5-flash",
  contents=[sample_file, "Summarize this document"])
print(response.text)


extract structured output

from google import genai
from pydantic import BaseModel

class Recipe(BaseModel):
    recipe_name: str
    ingredients: list[str]

client = genai.Client()
response = client.models.generate_content(
    model="gemini-2.5-flash",
    contents="List a few popular cookie recipes, and include the amounts of ingredients.",
    config={
        "response_mime_type": "application/json",
        "response_schema": list[Recipe],
    },
)
# Use the response as a JSON string.
print(response.text)

# Use instantiated objects.
my_recipes: list[Recipe] = response.parsed


eg. thinking

from google import genai
from google.genai import types

client = genai.Client()

response = client.models.generate_content(
    model="gemini-2.5-pro",
    contents="Provide a list of 3 famous physicists and their key contributions",
    config=types.GenerateContentConfig(
        thinking_config=types.ThinkingConfig(thinking_budget=-1)
    ),
)

print(response.text)

