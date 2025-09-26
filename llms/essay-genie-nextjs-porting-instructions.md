# Essay Genie Module: Python FastAPI to Next.js Server Actions Migration Guide

## Overview
This document provides detailed instructions for migrating the Essay Genie module from Python FastAPI with SQLAlchemy to Next.js Server Actions with Drizzle ORM and Better Auth.

## Table of Contents
1. [Database Schema Mapping](#database-schema-mapping)
2. [Authentication Migration](#authentication-migration)
3. [API Route to Server Action Mapping](#api-route-to-server-action-mapping)
4. [AI Integration (Gemini API)](#ai-integration-gemini-api)
5. [File Structure](#file-structure)
6. [Implementation Steps](#implementation-steps)
7. [Error Handling](#error-handling)
8. [Types and Validation](#types-and-validation)

## Database Schema Mapping

### Existing Python SQLAlchemy Models → Drizzle Schema Tables

| Python Model | Drizzle Table | Key Changes |
|--------------|---------------|-------------|
| `PIQ` | `piqs` | Already exists in schema |
| `PIQSubmission` | `piqSubmissions` | Already exists in schema |
| `PIQDraft` | `piqDrafts` | Already exists in schema |
| `UserContextQNA` | `userContextQnas` | Already exists in schema |
| `University` | `universities` | Already exists in schema |
| `Program` | `programs` | Already exists in schema |
| `User` | `user` | Better Auth compatible schema |

### Database Table Structure (Already Available in schema.ts)

```typescript
// PIQ Questions
export const piqs = pgTable("piqs", {
  id: uuid().primaryKey().notNull(),
  universityId: uuid("university_id"), // nullable for standalone PIQs
  programId: uuid("program_id"), // nullable for standalone PIQs
  question: varchar().notNull(),
  wordLimit: integer("word_limit"),
  isActive: boolean("is_active").notNull(),
  createdBy: uuid("created_by"), // null = auto-generated, non-null = user-created
  createdAt: timestamp("created_at", { mode: "string" }).notNull(),
  extraData: json("extra_data"), // For Common App flagging: {"Common app": "Yes"}
});

// PIQ Submissions
export const piqSubmissions = pgTable("piq_submissions", {
  id: uuid().primaryKey().notNull(),
  userId: uuid("user_id").notNull(),
  piqId: uuid("piq_id").notNull(),
  generationStatus: varchar("generation_status"), // 'processing', 'complete', 'error'
});

// User Context Q&A
export const userContextQnas = pgTable("user_context_qnas", {
  id: uuid().primaryKey().notNull(),
  piqSubmissionId: uuid("piq_submission_id").notNull(),
  question: varchar().notNull(),
  answer: varchar(), // nullable
  createdAt: timestamp("created_at", { mode: "string" }).notNull(),
  updatedAt: timestamp("updated_at", { mode: "string" }).notNull(),
});

// Generated Essay Drafts
export const piqDrafts = pgTable("piq_drafts", {
  id: uuid().primaryKey().notNull(),
  submissionId: uuid("submission_id").notNull(),
  content: varchar().notNull(),
  createdAt: timestamp("created_at", { mode: "string" }).notNull(),
});
```

## Authentication Migration

### From Next-Auth/Custom Backend → Better Auth

#### Python Authentication Pattern:
```python
@router.post("/piq")
async def generate_piq(
    request: PIQRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
```

#### Next.js Server Action Pattern:
```typescript
"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/db/db";
import * as schema from "@/db/schema";

export async function generatePiqAction(data: PIQRequest) {
  const headersList = await headers();
  const session = await auth.api.getSession({
    headers: headersList,
  });

  if (!session) {
    throw new Error("Unauthorized - Please sign in again");
  }

  const currentUser = session.user;
  // ... implementation
}
```

## API Route to Server Action Mapping

### 1. Generate PIQ Questions (`/essay-genie/piq` POST)

**Python FastAPI Route:**
- Endpoint: `POST /essay-genie/piq`
- Function: `generate_piq()`
- Location: `old-backend/app/api/routes/essay_genie.py:79-295`

**Next.js Server Action:**
- File: `src/lib/actions/essay-genie/generate-piq.ts`
- Function: `generatePiqAction()`

**Key Logic:**
1. Validate university and program existence
2. Check for existing PIQ objects
3. If not found, use Gemini API with Google Search tool
4. Format response using structured JSON schema
5. Save to database
6. Return PIQs with UCQ generation flags

### 2. Add Custom PIQ (`/essay-genie/add_piq` POST)

**Python FastAPI Route:**
- Endpoint: `POST /essay-genie/add_piq`
- Function: `add_piq()`
- Location: `old-backend/app/api/routes/essay_genie.py:381-494`

**Next.js Server Action:**
- File: `src/lib/actions/essay-genie/add-piq.ts`
- Function: `addPiqAction()`

**Key Logic:**
1. Validate input data
2. Check university/program existence
3. Normalize question text for duplicate detection
4. Save user-created PIQ (with `createdBy` field populated)

### 3. Generate UCQ Questions (`/essay-genie/generate_ucq` POST)

**Python FastAPI Route:**
- Endpoint: `POST /essay-genie/generate_ucq`
- Function: `generate_ucq()`
- Location: `old-backend/app/api/routes/essay_genie.py:497-725`

**Next.js Server Action:**
- File: `src/lib/actions/essay-genie/generate-ucq.ts`
- Function: `generateUcqAction()`

**Key Logic:**
1. Find/create PIQ submission
2. Check for existing UCQ questions
3. If not found, use user context to generate personalized questions
4. Use Gemini API with user profile data
5. Save generated questions to database

### 4. Submit Answers & Generate Drafts (`/essay-genie/submit_answers_and_generate_drafts` POST)

**Python FastAPI Route:**
- Endpoint: `POST /essay-genie/submit_answers_and_generate_drafts`
- Function: `submit_answers_and_generate_drafts()`
- Location: `old-backend/app/api/routes/essay_genie.py:728-1121`

**Next.js Server Action:**
- File: `src/lib/actions/essay-genie/submit-answers-generate-drafts.ts`
- Function: `submitAnswersGenerateDraftsAction()`

**Key Logic:**
1. Update UCQ answers
2. Check if answers changed (optimization)
3. Delete old drafts if answers changed
4. Generate 3 essay drafts using extensive prompt
5. Save drafts to database

### 5. Dashboard Endpoints

**Detailed Dashboard (`/essay-genie/detailed` GET):**
- File: `src/lib/actions/essay-genie/get-detailed-dashboard.ts`
- Function: `getDetailedDashboardAction()`

**Overview Dashboard (`/essay-genie/overview` GET):**
- File: `src/lib/actions/essay-genie/get-overview-dashboard.ts`
- Function: `getOverviewDashboardAction()`

**Standalone PIQs (`/essay-genie/standalone/piqs` GET):**
- File: `src/lib/actions/essay-genie/get-standalone-piqs.ts`
- Function: `getStandalonePiqsAction()`

### 6. Delete PIQ (`/essay-genie/piq/{piq_id}` DELETE)

**Next.js Server Action:**
- File: `src/lib/actions/essay-genie/delete-piq.ts`
- Function: `deletePiqAction()`

## AI Integration (Gemini API)

### Migration from Python google.genai → Vercel AI SDK

#### Install Dependencies:
```bash
pnpm add @ai-sdk/google ai
```

#### Python Gemini Pattern:
```python
from google import genai
from google.genai import types
from google.genai.types import GoogleSearch, Tool

client = genai.Client(api_key=settings.GEMINI_API_KEY)
google_search_tool = Tool(google_search=GoogleSearch())

response = client.models.generate_content(
    model="gemini-2.0-flash",
    contents=search_contents,
    config=types.GenerateContentConfig(
        tools=[google_search_tool],
        response_modalities=["TEXT"],
    ),
)
```

#### Next.js Vercel AI SDK Pattern:
```typescript
import { google } from '@ai-sdk/google';
import { generateObject, generateText } from 'ai';

// For JSON structured output
const result = await generateObject({
  model: google('gemini-2.0-flash'),
  prompt: searchPrompt,
  schema: piqQuestionsSchema,
});

// For text generation with tools
const result = await generateText({
  model: google('gemini-2.0-flash'),
  prompt: searchPrompt,
  tools: {
    googleSearch: {
      description: 'Search the web for information',
      parameters: z.object({
        query: z.string(),
      }),
    },
  },
});
```

#### Gemini Configuration Environment:
```typescript
// src/lib/ai-config.ts
export const geminiConfig = {
  apiKey: process.env.GEMINI_API_KEY,
  model: 'gemini-2.0-flash',
  maxRetries: 3,
  retryDelay: 1000,
};
```

## File Structure

```
src/
├── lib/
│   └── actions/
│       └── essay-genie/
│           ├── types.ts                              # TypeScript types
│           ├── validation.ts                         # Zod schemas
│           ├── generate-piq.ts                      # Generate PIQ questions
│           ├── add-piq.ts                           # Add custom PIQ
│           ├── generate-ucq.ts                      # Generate UCQ questions
│           ├── submit-answers-generate-drafts.ts    # Submit answers & generate drafts
│           ├── get-detailed-dashboard.ts            # Detailed dashboard data
│           ├── get-overview-dashboard.ts            # Overview dashboard data
│           ├── get-standalone-piqs.ts               # Standalone PIQs
│           ├── get-university-piqs.ts               # University-only PIQs
│           ├── delete-piq.ts                        # Delete PIQ and related data
│           └── utils.ts                             # Helper functions
└── app/
    └── (dashboard)/
        └── essay-genie/
            ├── page.tsx                             # Main dashboard
            ├── [uni-id]/
            │   └── [program-id]/
            │       └── page.tsx                     # University-Program specific
            ├── university-specific/
            │   └── page.tsx                         # University-only PIQs
            └── components/
                ├── piq-card.tsx
                ├── ucq-form.tsx
                ├── draft-viewer.tsx
                └── dashboard-stats.tsx
```

## Implementation Steps

### Phase 1: Setup and Types
1. **Create base types and validation schemas**
   ```typescript
   // src/lib/actions/essay-genie/types.ts
   export interface PIQRequest {
     university_id: string;
     program_id: string;
     word_limit: number;
   }

   export interface PIQCreateRequest {
     university_id: string;
     program_id: string;
     question: string;
     word_limit?: number;
     is_active: boolean;
   }

   export interface UCQAnswersRequest {
     submission_id: string;
     answers: Array<{
       question_id: string;
       answer: string;
     }>;
   }
   ```

2. **Setup Zod validation schemas**
   ```typescript
   // src/lib/actions/essay-genie/validation.ts
   import { z } from 'zod';

   export const piqRequestSchema = z.object({
     university_id: z.string().uuid(),
     program_id: z.string().uuid(),
     word_limit: z.number().positive(),
   });

   export const piqQuestionsSchema = z.object({
     questions: z.array(
       z.object({
         question: z.string(),
         word_limit: z.number(),
       })
     ),
   });
   ```

### Phase 2: Core Server Actions

1. **Generate PIQ Action**
   ```typescript
   // src/lib/actions/essay-genie/generate-piq.ts
   "use server";

   import { auth } from "@/lib/auth";
   import { headers } from "next/headers";
   import { db } from "@/db/db";
   import * as schema from "@/db/schema";
   import { eq, and, or, isNull } from "drizzle-orm";
   import { generateObject } from 'ai';
   import { google } from '@ai-sdk/google';
   import { piqRequestSchema, piqQuestionsSchema } from './validation';

   export async function generatePiqAction(data: unknown) {
     // 1. Validate input
     const validatedData = piqRequestSchema.parse(data);

     // 2. Authenticate user
     const headersList = await headers();
     const session = await auth.api.getSession({ headers: headersList });
     if (!session) throw new Error("Unauthorized");

     // 3. Check university and program existence
     const [university, program] = await Promise.all([
       db.select().from(schema.universities)
         .where(eq(schema.universities.id, validatedData.university_id))
         .limit(1),
       db.select().from(schema.programs)
         .where(eq(schema.programs.id, validatedData.program_id))
         .limit(1)
     ]);

     if (!university.length || !program.length) {
       throw new Error("University or program not found");
     }

     // 4. Check existing PIQs
     const existingPiqs = await db.select().from(schema.piqs)
       .where(and(
         eq(schema.piqs.universityId, validatedData.university_id),
         eq(schema.piqs.programId, validatedData.program_id),
         eq(schema.piqs.isActive, true),
         or(
           isNull(schema.piqs.createdBy),
           eq(schema.piqs.createdBy, session.user.id)
         )
       ));

     if (existingPiqs.length > 0) {
       // Return existing PIQs with UCQ flags
       return await addUcqFlags(existingPiqs, session.user.id);
     }

     // 5. Generate PIQs using Gemini
     const searchPrompt = `List PIQ essay questions asked by '${university[0].name}' for the program '${program[0].title}', along with word count limit.`;

     const result = await generateObject({
       model: google('gemini-2.0-flash'),
       prompt: searchPrompt,
       schema: piqQuestionsSchema,
       maxRetries: 3,
     });

     // 6. Save to database
     const savedPiqs = [];
     for (const questionData of result.object.questions) {
       const [piq] = await db.insert(schema.piqs).values({
         id: crypto.randomUUID(),
         universityId: validatedData.university_id,
         programId: validatedData.program_id,
         question: questionData.question,
         wordLimit: validatedData.word_limit,
         createdBy: null, // Auto-generated
         isActive: true,
         createdAt: new Date().toISOString(),
       }).returning();
       savedPiqs.push(piq);
     }

     return {
       university_name: university[0].name,
       program_name: program[0].title,
       piq_objects: await addUcqFlags(savedPiqs, session.user.id),
     };
   }
   ```

### Phase 3: Helper Functions

1. **UCQ Flag Helper**
   ```typescript
   // src/lib/actions/essay-genie/utils.ts
   import { db } from "@/db/db";
   import * as schema from "@/db/schema";
   import { eq } from "drizzle-orm";

   export async function addUcqFlags(piqs: any[], userId: string) {
     const result = [];

     for (const piq of piqs) {
       const submission = await db.select().from(schema.piqSubmissions)
         .where(and(
           eq(schema.piqSubmissions.userId, userId),
           eq(schema.piqSubmissions.piqId, piq.id)
         ))
         .limit(1);

       let ucqGenerated = false;
       if (submission.length > 0) {
         const ucqs = await db.select().from(schema.userContextQnas)
           .where(eq(schema.userContextQnas.piqSubmissionId, submission[0].id))
           .limit(1);
         ucqGenerated = ucqs.length > 0;
       }

       result.push({
         ...piq,
         ucq_generated: ucqGenerated,
       });
     }

     return result;
   }

   export function normalizeQuestion(text: string): string {
     return text.replace(/\s+/g, ' ')
                .replace(/\s+\?/g, '?')
                .trim()
                .toLowerCase();
   }
   ```

### Phase 4: Frontend Integration

1. **Update existing components to use server actions instead of API calls**
2. **Remove `fetchWithAuth` usage**
3. **Use server actions in components**

```typescript
// Example component usage
import { generatePiqAction } from '@/lib/actions/essay-genie/generate-piq';
import { useActionState } from 'react';

export function PIQGenerator() {
  const [state, action] = useActionState(generatePiqAction, null);

  return (
    <form action={action}>
      {/* form fields */}
    </form>
  );
}
```

## Error Handling

### Consistent Error Handling Pattern
```typescript
// src/lib/actions/essay-genie/utils.ts
export async function withErrorHandling<T>(
  operation: () => Promise<T>
): Promise<{ success: true; data: T } | { success: false; error: string }> {
  try {
    const data = await operation();
    return { success: true, data };
  } catch (error) {
    console.error('Essay Genie Action Error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error occurred'
    };
  }
}
```

## Types and Validation

### Complete Type Definitions
```typescript
// src/lib/actions/essay-genie/types.ts
export interface PIQObject {
  id: string;
  university_id?: string;
  program_id?: string;
  question: string;
  word_limit?: number;
  is_active: boolean;
  created_by?: string;
  created_at: string;
  extra_data?: Record<string, any>;
  ucq_generated: boolean;
}

export interface UCQObject {
  id: string;
  question: string;
  answer?: string;
  is_answered: boolean;
  created_at: string;
  updated_at?: string;
}

export interface DraftObject {
  id: string;
  content: string;
  created_at: string;
  word_count: number;
}

export interface SubmissionStatus {
  piq_id: string;
  submission_id: string;
  question: string;
  word_limit?: number;
  status: 'not_started' | 'ucqs_generated' | 'in_progress' | 'ready_for_draft' | 'completed';
  generation_status?: 'processing' | 'complete' | 'error';
  ucqs: UCQObject[];
  drafts: DraftObject[];
  stats: {
    total_ucqs: number;
    answered_ucqs: number;
    total_drafts: number;
  };
}
```

## Migration Checklist

- [ ] Setup project structure and base files
- [ ] Implement authentication helpers
- [ ] Create validation schemas
- [ ] Migrate generate-piq endpoint
- [ ] Migrate add-piq endpoint
- [ ] Migrate generate-ucq endpoint
- [ ] Migrate submit-answers-generate-drafts endpoint
- [ ] Migrate dashboard endpoints
- [ ] Migrate delete-piq endpoint
- [ ] Update frontend components
- [ ] Remove old API dependencies
- [ ] Test all functionality
- [ ] Performance optimization
- [ ] Error handling verification

## Environment Variables Required

```env
# .env.local
GEMINI_API_KEY=your_gemini_api_key_here
```

## Common App PIQ Handling

For PIQs flagged as Common App essays, check the `extra_data` field:
```typescript
const isCommonApp = piq.extraData &&
  piq.extraData['Common app'] === 'Yes';
```

This ensures consistency with the Python implementation that flags Common App essays in the `extra_data` JSONB field.