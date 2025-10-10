# Recommendation Engine Refactor - Next.js Implementation

## Overview

Successfully refactored the recommendation engine from Python backend to Next.js with TypeScript, using server actions, route handlers, Better Auth, and Drizzle ORM.

## Architecture

### Core Components

1. **Types** (`src/types/recommendation-engine.ts`)

   - Complete TypeScript type definitions for the recommendation engine
   - Interfaces for academic profiles, preferences, university matches, scores, and enrichments
   - Type-safe throughout the entire recommendation pipeline

2. **University Repository** (`src/lib/repositories/university-repository.ts`)

   - Database queries using Drizzle ORM
   - Batch operations to eliminate N+1 query problems
   - Methods:
     - `findMatchingUniversities()`: Main search with complex SQL criteria
     - `getProgramsForUniversities()`: Batch fetch programs with CIP filtering
     - `getAthleticsForUniversities()`: Batch fetch athletics
     - `getExtracurricularsForUniversities()`: Batch fetch extracurriculars

3. **Recommendation Scorer** (`src/lib/services/recommendation-scorer.ts`)

   - Calculates match scores based on:
     - Academic score (SAT/ACT/GPA matching)
     - Preferences score (major, location, campus settings)
     - Activities score (athletics, extracurriculars)
   - Classifies universities into Safety, Target, and Reach
   - Selects top 2 from each classification

4. **AI Enrichment Service** (`src/lib/services/recommendation-enricher.ts`)

   - Uses Vercel AI SDK with Google Gemini
   - Generates personalized reasons and suggestions
   - Supports both single and batch enrichment
   - Intelligent batching by classification for efficiency
   - Graceful fallback if AI enrichment fails

5. **Main Recommendation Engine** (`src/lib/services/recommendation-engine.ts`)

   - Orchestrates the entire recommendation pipeline:
     1. Find matching universities from database
     2. Calculate scores for all matches
     3. Select top recommendations (2 per classification)
     4. Batch enrich with programs, athletics, extracurriculars
     5. AI enrich with personalized insights
     6. Persist to database
   - Comprehensive performance metrics tracking
   - Error handling at each step

6. **API Route Handler** (`src/app/api/recommendations/generate/route.ts`)

   - POST endpoint at `/api/recommendations/generate`
   - QStash signature verification for security
   - Receives jobs from QStash queue
   - Validates user data and preferences
   - Calls recommendation engine
   - Returns structured JSON response
   - **Max duration: 300 seconds** (perfect for long-running tasks)

7. **Background Job Queue** (`src/lib/actions/user/update-preferences.ts`)
   - Uses Upstash QStash for async background processing
   - Publishes recommendation generation jobs after preference updates
   - Non-blocking - returns immediately to user
   - Automatic retries (3 attempts) if generation fails
   - Doesn't fail preference updates if queueing fails

## Key Features

### Performance Optimizations

1. **Batch Operations**: All related data (programs, athletics, extracurriculars) fetched in single queries
2. **Intelligent AI Batching**: Groups similar universities for efficient AI API calls
3. **Rate Limiting**: Configurable delays between AI calls to respect API limits
4. **Performance Metrics**: Tracks time for each step in the pipeline

### Best Practices

1. **Type Safety**: Full TypeScript coverage with proper interfaces
2. **Error Handling**: Graceful degradation at each step
3. **Database Efficiency**: Uses Drizzle ORM with optimized queries
4. **AI Resilience**: Recommendations succeed even if AI enrichment fails
5. **Separation of Concerns**: Clear separation between repository, scoring, enrichment, and orchestration

### Database Schema

Utilizes existing schema:

- `recommendation`: Main recommendation record
- `recommendeduniversity`: Junction table with scoring and enrichment data
- `universities`: University master data
- `programs`: Academic programs with CIP codes
- `athletics`: Athletic programs
- `extracurriculars`: Extracurricular activities
- `education`: User's academic credentials
- `user`: User data and preferences

## Data Flow

```
User Updates Preferences
  ↓
update-preferences.ts (Server Action)
  ↓
Triggers API Call (Background)
  ↓
/api/recommendations/generate (Route Handler)
  ↓
RecommendationEngine.generateRecommendations()
  ├─ UniversityRepository.findMatchingUniversities()
  ├─ RecommendationScorer.calculateScores()
  ├─ RecommendationScorer.selectTopRecommendations()
  ├─ UniversityRepository.batch enrichment (programs, athletics, etc.)
  ├─ RecommendationEnricher.enrichMultiple() [AI]
  └─ Persist to database
  ↓
Return recommendations to client
```

## Migration from Python

### Equivalent Components

| Python                           | TypeScript/Next.js             |
| -------------------------------- | ------------------------------ |
| `recommendation_v2_optimized.py` | `recommendation-engine.ts`     |
| `university_matcher.py`          | `university-repository.ts`     |
| `recommendation_enricher.py`     | `recommendation-enricher.ts`   |
| Score calculation                | `recommendation-scorer.ts`     |
| FastAPI endpoint                 | Next.js Route Handler          |
| SQLAlchemy                       | Drizzle ORM                    |
| Google GenAI SDK                 | Vercel AI SDK (@ai-sdk/google) |

### Key Differences

1. **No pandas**: Uses native TypeScript arrays and objects
2. **Better Auth**: Replaces custom auth with Better Auth
3. **Drizzle ORM**: Type-safe database queries instead of raw SQL
4. **Vercel AI SDK**: Structured output with Zod schemas
5. **Route Handlers**: Built-in Next.js API routes with maxDuration

## Environment Variables

Ensure these are set in `.env`:

```bash
# Required for AI enrichment
GOOGLE_GENERATIVE_AI_API_KEY=your_gemini_api_key

# Required for QStash background job processing
QSTASH_URL=https://qstash.upstash.io
QSTASH_TOKEN=your-qstash-token
QSTASH_CURRENT_SIGNING_KEY=your-current-signing-key
QSTASH_NEXT_SIGNING_KEY=your-next-signing-key

# Required for API URL (where QStash will call)
NEXT_PUBLIC_PORTAL_URL=http://localhost:3000  # or production URL (https://yourdomain.com)
```

**Get QStash credentials from [Upstash Console](https://console.upstash.com/qstash)**

## Usage

### Automatic (Recommended)

Recommendations are automatically queued for generation when users update their preferences via `updateUserPreferences()`. The job is processed asynchronously by QStash, which calls the API endpoint in the background.

### Manual Queueing (Server-Side)

You can manually queue a recommendation generation job from any server action or API route:

```typescript
import { Client } from "@upstash/qstash";
import { env } from "@/env";

const qstashClient = new Client({
  token: env.QSTASH_TOKEN,
});

await qstashClient.publishJSON({
  url: `${env.NEXT_PUBLIC_PORTAL_URL}/api/recommendations/generate`,
  body: {
    userId: "user-uuid",
  },
  retries: 3,
});
```

**Note:** The API endpoint is called by QStash, not directly. QStash verifies requests using cryptographic signatures.

### Response Format

```json
{
  "status": "success_enriched",
  "message": "Recommendations generated successfully",
  "recommendations": [...],
  "count": 6,
  "performance_metrics": {
    "total_time": 12500,
    "university_search_time": 1200,
    "scoring_time": 150,
    "batch_enrichment_time": 800,
    "ai_enrichment_time": 9500,
    "persistence_time": 850,
    "universities_processed": 6
  }
}
```

## Testing Recommendations

1. Ensure user has:

   - Education record with GPA
   - Preferences with at least one major selected

2. Update preferences via UI or server action

3. Check database for new recommendation records

4. Monitor performance metrics in response

## Error Handling

The engine returns appropriate status codes:

- `ERROR_EDUCATION_NOT_FOUND`: User has no education record
- `ERROR_CGPA_NOT_FOUND`: User GPA is missing
- `ERROR_PREFERENCES_INVALID`: Major not selected
- `ERROR_NO_MATCHING_UNIVERSITIES`: No matches found
- `ERROR_RECOMMENDATION_ENGINE`: System error

## Performance Notes

- **Max Duration**: 300 seconds (5 minutes)
- **Typical Runtime**: 10-30 seconds depending on:
  - Number of matching universities
  - AI enrichment (3-5 seconds per batch)
  - Database query complexity

## Future Enhancements

1. **Caching**: Add Redis for university data caching
2. **Incremental Updates**: Only regenerate when preferences change significantly
3. **Background Jobs**: Use queue system (BullMQ) for long-running recommendations
4. **A/B Testing**: Different scoring algorithms
5. **User Feedback**: Incorporate user ratings into future recommendations

## Files Created

1. `src/types/recommendation-engine.ts`
2. `src/lib/repositories/university-repository.ts`
3. `src/lib/services/recommendation-scorer.ts`
4. `src/lib/services/recommendation-enricher.ts`
5. `src/lib/services/recommendation-engine.ts`
6. `src/app/api/recommendations/generate/route.ts`

## Files Modified

1. `src/lib/actions/user/update-preferences.ts` - Added automatic recommendation trigger

## Dependencies Used

- `@ai-sdk/google`: ^1.2.19 - AI enrichment with Gemini
- `ai`: ^4.3.16 - Vercel AI SDK
- `@upstash/qstash`: ^2.x - Background job processing
- `drizzle-orm`: (existing) - Database ORM
- `better-auth`: (existing) - Authentication

## Success Criteria ✅

- [x] Moved from Python backend to Next.js
- [x] Uses Better Auth for user authentication
- [x] Uses Upstash QStash for background job processing
- [x] Cryptographic signature verification for API security
- [x] Uses Drizzle ORM for database queries
- [x] Uses Vercel AI SDK for AI enrichment
- [x] Follows Next.js best practices
- [x] Max duration set to 300 seconds
- [x] Automatic queueing on preference update
- [x] Non-blocking async processing
- [x] Automatic retry mechanism (3 attempts)
- [x] Type-safe throughout with T3 Env validation
- [x] Performance optimized with batch operations
- [x] Comprehensive error handling

## Conclusion

The recommendation engine has been successfully refactored to a modern Next.js architecture with TypeScript, maintaining all functionality from the Python version while leveraging Next.js ecosystem tools and best practices.
