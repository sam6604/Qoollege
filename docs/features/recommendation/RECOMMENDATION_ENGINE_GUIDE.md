# Recommendation Engine - Complete Guide

## Overview

The Qoollege recommendation engine is a sophisticated university matching system built with Next.js, TypeScript, Drizzle ORM, and Better Auth. It analyzes student profiles, academic credentials, and preferences to recommend the top 6 most suitable universities, ranked by match score.

## Architecture

### System Components

```
┌─────────────────────────────────────────────────────────┐
│                    User Interface                        │
│              (Preferences Update Form)                   │
└────────────────────┬────────────────────────────────────┘
                     │
                     ▼
┌─────────────────────────────────────────────────────────┐
│              Server Action (Next.js)                     │
│        src/lib/actions/user/update-preferences.ts        │
│           - Saves user preferences                       │
│           - Queues background job via QStash             │
└────────────────────┬────────────────────────────────────┘
                     │
                     ▼
┌─────────────────────────────────────────────────────────┐
│              Upstash QStash (Message Queue)              │
│        - Async background job processing                 │
│        - Automatic retries (3 attempts)                  │
│        - Signature verification                          │
└────────────────────┬────────────────────────────────────┘
                     │
                     ▼
┌─────────────────────────────────────────────────────────┐
│           API Route Handler (Next.js)                    │
│     src/app/api/recommendations/generate/route.ts        │
│        - Validates user data & preferences               │
│        - Manages recommendation state                    │
│        - Calls recommendation engine                     │
│        - Max duration: 300 seconds                       │
└────────────────────┬────────────────────────────────────┘
                     │
                     ▼
┌─────────────────────────────────────────────────────────┐
│           Recommendation Engine                          │
│     src/lib/services/recommendation-engine.ts            │
│        - Orchestrates entire pipeline                    │
│        - Validates academic profile                      │
│        - Coordinates scoring & enrichment                │
└────────────────────┬────────────────────────────────────┘
                     │
        ┌────────────┴────────────┐
        ▼                         ▼
┌──────────────────┐    ┌──────────────────────┐
│ University Repo  │    │ Recommendation Scorer│
│   (Database)     │    │   (Scoring Logic)    │
└──────────────────┘    └──────────────────────┘
        │                         │
        └────────────┬────────────┘
                     ▼
        ┌─────────────────────────┐
        │  AI Enrichment Service  │
        │    (Google Gemini)      │
        └─────────────────────────┘
                     │
                     ▼
        ┌─────────────────────────┐
        │  Database Persistence   │
        │    (Recommendations)    │
        └─────────────────────────┘
```

## Core Components

### 1. University Repository (`src/lib/repositories/university-repository.ts`)

**Purpose**: Handles all database queries for university data.

**Key Methods**:

- `findMatchingUniversities(criteria)`: Main search query with complex filtering
  - Filters by CIP codes (major matching)
  - Filters by academic requirements (GPA, SAT/ACT)
  - Filters by location, campus setting, size, type
  - Filters by athletics and extracurriculars
  - Returns all matching universities for scoring

- `getProgramsForUniversities(universityIds, cipPattern)`: Batch fetches programs
- `getAthleticsForUniversities(universityIds)`: Batch fetches athletics
- `getExtracurricularsForUniversities(universityIds)`: Batch fetches extracurriculars

**Performance**: Uses batch operations to avoid N+1 queries.

### 2. Recommendation Scorer (`src/lib/services/recommendation-scorer.ts`)

**Purpose**: Calculates match scores and selects top universities.

#### Scoring Algorithm

Universities receive a match score (0-100) based on three weighted components:

```typescript
Overall Score = (Academic × 40%) + (Institutional × 20%) + (Activities × 40%)
```

##### Academic Component (40% of total)

```typescript
Academic Score = 
  (GPA Requirement Met × 50%) +
  (Test Score Requirement Met × 20%) +
  (Major Match × 20%) +
  (Course Rigor Match × 10%)
```

- **GPA Requirement (50%)**: Binary - meets minimum GPA or 25th percentile
- **Test Scores (20%)**: Binary - meets SAT OR ACT requirement (not both needed)
- **Major Match (20%)**: Binary - university offers programs matching selected major(s) via CIP codes
- **Course Rigor (10%)**: Binary - university values rigorous coursework (AP, IB, Honors)

##### Institutional Preferences Component (20% of total)

```typescript
Institutional Score = 
  (Location Match × 50%) +
  (Campus Size Match × 30%) +
  (Campus Setting Match × 10%) +
  (School Type Match × 10%)
```

- **Location (50%)**: Empty selection = matches all states; otherwise exact state match required
- **Campus Size (30%)**: Empty = matches all; options: Small (<2K), Medium (2K-15K), Large (>15K)
- **Campus Setting (10%)**: Empty = matches all; options: Urban, Suburban, Rural
- **School Type (10%)**: Empty = matches all; options: Public, Private, etc.

##### Activities Component (40% of total)

```typescript
Activities Score = 
  (Athletics Match × 50%) +
  (Extracurriculars Match × 50%)
```

- **Athletics (50%)**: Empty selection = 0 points; selected sports must be offered by university
- **Extracurriculars (50%)**: Empty selection = 0 points; selected activities must be offered

#### Selection Algorithm

After scoring all matching universities:

1. Remove duplicates by university ID
2. Sort by:
   - **Primary**: `university_score` (descending - highest scores first)
   - **Tiebreaker**: `school_size` (descending - largest schools first)
3. Select **top 6 universities**

**Note**: Classification system (Match/Safety/Target/Reach) has been removed. Universities are ranked purely by match score.

### 3. Recommendation Enricher (`src/lib/services/recommendation-enricher.ts`)

**Purpose**: Adds AI-generated personalized insights.

**Uses**:
- Vercel AI SDK with Google Gemini
- Structured output with Zod schemas
- Generates personalized reasons and suggestions for each university

**Features**:
- Single or batch enrichment
- Rate limiting to respect API quotas
- Graceful fallback if AI fails (recommendations still succeed)

### 4. Recommendation Engine (`src/lib/services/recommendation-engine.ts`)

**Purpose**: Orchestrates the entire recommendation pipeline.

**Pipeline Steps**:

1. **Validate Academic Profile**
   - Validate GPA (0.0-4.0 scale)
   - Validate SAT (400-1600) and ACT (1-36) scores
   - Normalize and sanitize inputs

2. **Build Search Criteria**
   - Convert majors to CIP code patterns
   - Extract preference filters
   - Build database query criteria

3. **Find Matching Universities**
   - Execute complex database query
   - Return all universities that meet basic criteria

4. **Calculate Scores**
   - Score each university using the algorithm above
   - Calculate academic, institutional, and activities scores
   - Compute overall weighted score

5. **Select Top 6**
   - Sort by score (primary) and school size (tiebreaker)
   - Take top 6 universities

6. **Batch Enrich with Data**
   - Fetch programs (filtered by CIP codes)
   - Fetch athletics
   - Fetch extracurriculars
   - All done in parallel batch queries

7. **AI Enrich (Optional)**
   - Generate personalized reasons
   - Generate suggestions
   - Gracefully handle failures

8. **Persist to Database**
   - Save recommendation record
   - Save 6 recommended universities with scores
   - Update status to COMPLETED or COMPLETED_WITH_ENRICHMENT

**Performance Metrics**: Tracks time for each step.

### 5. API Route Handler (`src/app/api/recommendations/generate/route.ts`)

**Endpoint**: `POST /api/recommendations/generate`

**Purpose**: Receives background jobs from QStash and processes recommendations.

**Security**: Verifies QStash signatures using cryptographic verification.

**Request Body**:
```json
{
  "userId": "user-uuid"
}
```

**Process**:

1. **Cancel Incomplete Recommendations**
   - Find existing recommendations with status: NEW, PROCESSING, PENDING_RETRY
   - Update their status to CANCELLED
   - Prevents duplicate generation

2. **Validate User Data**
   - User exists
   - Preferences exist and valid JSON
   - At least one major selected
   - Education record exists
   - GPA is present and valid

3. **Fetch Extracurricular Interests**
   - Query user_interest table
   - Join with interest table
   - Extract interest names

4. **Call Recommendation Engine**
   - Pass userId, preferences, academic data, extracurriculars
   - Engine handles entire pipeline
   - Returns success/error status

5. **Handle Results**
   - Success: Return success response with count and metrics
   - No matches: Save ERROR_NO_MATCHING_UNIVERSITIES status
   - Error: Save appropriate error status

6. **Always Return 200**
   - Even on errors (stored in database)
   - Prevents QStash from retrying certain errors
   - Actual status retrieved via separate GET API

**Max Duration**: 300 seconds (5 minutes) - configured for long-running operations.

## State Management

### Recommendation Statuses

Defined in `src/constants/recommendation-status.ts`:

#### Success States
- `NEW`: Initial state (not used in current flow)
- `PROCESSING`: Generation in progress
- `COMPLETED`: Successfully generated without AI enrichment
- `COMPLETED_WITH_ENRICHMENT`: Successfully generated with AI enrichment

#### Warning States
- `WARNING_ENRICHMENT_FAILED`: Generated but AI enrichment failed
- `WARNING_LIMITED_RESULTS`: Fewer than 6 universities found

#### Error States
- `ERROR_EDUCATION_NOT_FOUND`: No education record
- `ERROR_CGPA_NOT_FOUND`: GPA missing
- `ERROR_MAJOR_NOT_FOUND`: No major selected
- `ERROR_NO_MATCHING_UNIVERSITIES`: No universities match criteria
- `ERROR_PREFERENCES_INVALID`: Invalid preference data
- `ERROR_RECOMMENDATION_ENGINE`: System error in engine
- `ERROR_DATABASE_CONNECTION`: Database error

#### System States
- `CANCELLED`: Previous incomplete recommendation
- `EXPIRED`: Old recommendation (not implemented yet)
- `PENDING_RETRY`: Waiting for retry (not implemented yet)

### State Flow

```
User Updates Preferences
  ↓
Server Action: updateUserPreferences()
  ↓
Save to Database ← (User can see changes immediately)
  ↓
Queue Background Job (QStash)
  ↓
(Non-blocking - user continues using app)
  ↓
QStash calls API route
  ↓
1. Cancel existing incomplete recommendations → CANCELLED
  ↓
2. Create new recommendation → PROCESSING
  ↓
3. Validate & Generate
  ├─ Validation Error? → ERROR_* status → Return 200
  ├─ No Matches? → ERROR_NO_MATCHING_UNIVERSITIES → Return 200
  └─ Success? → COMPLETED or COMPLETED_WITH_ENRICHMENT → Return 200
```

### Database Schema

**recommendation table**:
```typescript
{
  id: uuid (PK)
  userId: uuid (FK → user)
  status: varchar (e.g., "COMPLETED", "ERROR_CGPA_NOT_FOUND")
  createdAt: timestamp
}
```

**recommendeduniversity table**:
```typescript
{
  id: uuid (PK)
  recommendationId: uuid (FK → recommendation)
  universityId: uuid (FK → universities)
  userScore: number (student's test score)
  minScore: number (university's 25th percentile)
  maxScore: number (university's 75th percentile)
  acceptanceRate: number (admission rate)
  classification: varchar (LEGACY - kept for records, not displayed)
  zone: varchar (LEGACY - kept for records, not displayed)
  extraData: jsonb (contains all scoring details, programs, athletics, etc.)
}
```

## Background Job Processing

### QStash Integration

**Why QStash?**
- Next.js route handlers have time limits
- Recommendation generation can take 10-30 seconds
- Non-blocking user experience
- Automatic retries on failure
- Cryptographic signature verification

### Job Flow

1. **Trigger** (`src/lib/actions/user/update-preferences.ts`):
   ```typescript
   await qstashClient.publishJSON({
     url: `${env.NEXT_PUBLIC_PORTAL_URL}/api/recommendations/generate`,
     body: { userId },
     retries: 3,
   });
   ```

2. **QStash Receives Job**:
   - Queues the job
   - Calls the URL with signed request
   - Retries up to 3 times on failure

3. **API Route Processes**:
   - Verifies signature
   - Processes recommendation
   - Returns 200 (success or failure)

4. **QStash Completes**:
   - Logs the response
   - Marks job as complete

### Retry Strategy

QStash automatically retries on:
- Network failures
- Timeouts
- Non-2xx HTTP responses

QStash does NOT retry when:
- API returns 200 (even if recommendation failed)
- Failure status saved to database instead

## Data Retrieval

### Getting Recommendations (`src/lib/actions/recommendations/get-latest-recommendations.ts`)

**Server Action**: `getLatestRecommendations(userId?)`

**Purpose**: Retrieves the latest recommendation for a user.

**Process**:

1. **Authentication**
   - Verify session via Better Auth
   - Check user has active subscription
   - Verify linked account access (if applicable)

2. **Find Latest Recommendation**
   - Query recommendation table
   - Order by createdAt DESC
   - Exclude CANCELLED status

3. **Determine Data Source**
   - If latest is error: find last successful recommendation for data
   - If latest is success: use it for data

4. **Fetch University Data**
   - Get all recommendeduniversity records
   - Batch fetch university details
   - Format athletics with gender and division
   - Combine into response

5. **Return Response**
   ```typescript
   {
     status: string,
     status_details: {
       title: string,
       message: string,
       action?: string
     },
     is_error: boolean,
     recommendations: RecommendedUniversityResponse[],
     metadata: {
       created_at: string,
       recommendation_count: number,
       requires_user_action: boolean
     }
   }
   ```

### Frontend Display (`src/components/dashboard/universities/universities-list.tsx`)

**Component**: `UniversityList`

**Features**:
- Displays universities in order received (already sorted by score)
- No classification badges shown
- Comparison feature (select 2-3 for side-by-side comparison)
- Responsive grid layout

**Component**: `RecomUniversityCard`

**Shows**:
- University logo and name
- Location
- Acceptance rate
- Graduation rate
- GPA requirement
- Programs offered (matching major)
- Athletics available
- Extracurriculars available
- AI-generated reasons (if enriched)
- AI-generated suggestions (if enriched)

**Hides**:
- Match scores (internal only)
- Classification badges (Match/Safety/Target/Reach removed)

## Environment Variables

Required variables in `.env`:

```bash
# Database
DATABASE_URL=your_postgres_connection_string

# Better Auth
BETTER_AUTH_SECRET=your_secret_key
BETTER_AUTH_URL=http://localhost:3000  # or production URL

# Google Gemini (AI Enrichment)
GOOGLE_GENERATIVE_AI_API_KEY=your_gemini_api_key

# Upstash QStash (Background Jobs)
QSTASH_URL=https://qstash.upstash.io
QSTASH_TOKEN=your-qstash-token
QSTASH_CURRENT_SIGNING_KEY=your-current-signing-key
QSTASH_NEXT_SIGNING_KEY=your-next-signing-key

# Application URL (for QStash callbacks)
NEXT_PUBLIC_PORTAL_URL=http://localhost:3000  # or production URL
```

**Get QStash credentials**: [Upstash Console](https://console.upstash.com/qstash)

## Error Handling

### Validation Errors

**User Education Not Found**:
- Status: `ERROR_EDUCATION_NOT_FOUND`
- User Action: Complete education profile
- Admin Action: None (user issue)

**GPA Missing**:
- Status: `ERROR_CGPA_NOT_FOUND`
- User Action: Add GPA to education record
- Admin Action: None (user issue)

**No Major Selected**:
- Status: `ERROR_MAJOR_NOT_FOUND`
- User Action: Select at least one major in preferences
- Admin Action: None (user issue)

### System Errors

**Database Connection Error**:
- Status: `ERROR_DATABASE_CONNECTION`
- User Action: Try again later
- Admin Action: Check database connectivity

**Recommendation Engine Error**:
- Status: `ERROR_RECOMMENDATION_ENGINE`
- User Action: Contact support
- Admin Action: Check logs, investigate error

**No Matching Universities**:
- Status: `ERROR_NO_MATCHING_UNIVERSITIES`
- User Action: Adjust preferences (broaden criteria)
- Admin Action: Check if database has sufficient university data

### Graceful Degradation

**AI Enrichment Fails**:
- Recommendations still generated
- Status: `COMPLETED` (instead of `COMPLETED_WITH_ENRICHMENT`)
- Reason/suggest fields empty
- User sees universities without AI insights

## Performance

### Typical Timings

Based on performance metrics:

- **University Search**: 1-2 seconds
- **Scoring**: 100-200ms (for 50-100 universities)
- **Batch Enrichment**: 500-1000ms (programs, athletics, extracurriculars)
- **AI Enrichment**: 5-10 seconds (6 universities)
- **Persistence**: 500-1000ms
- **Total**: 10-15 seconds typical, up to 30 seconds with complex queries

### Optimization Strategies

1. **Batch Operations**: All related data fetched in single queries
2. **Parallel Queries**: Programs, athletics, extracurriculars fetched concurrently
3. **Efficient Scoring**: Array-based operations, no ORM overhead in scoring
4. **Smart AI Batching**: Groups similar universities for fewer API calls
5. **Database Indexing**: Key columns indexed for fast lookups

### Bottlenecks

- **AI Enrichment**: Slowest step (can take 50% of total time)
- **University Search**: Complex query with many joins
- **Network Latency**: API calls to Gemini

### Future Optimizations

- **Redis Caching**: Cache university data, programs, athletics
- **Incremental Generation**: Only regenerate if preferences change significantly
- **Parallel AI Calls**: Enrich multiple universities simultaneously
- **Database Query Optimization**: Further optimize the main search query

## Testing

### Prerequisites

User must have:
1. Education record with valid GPA (0.0-4.0)
2. At least one major selected in preferences
3. Optional: SAT/ACT scores
4. Optional: Extracurricular interests
5. Active subscription

### Testing Process

1. **Update Preferences**:
   - Go to preferences page
   - Select major(s)
   - Set location, campus preferences
   - Save preferences
   - Job queued automatically

2. **Monitor Status**:
   - Check database for new recommendation record
   - Status should progress: PROCESSING → COMPLETED

3. **View Recommendations**:
   - Navigate to /recommendations page
   - Should see 6 universities
   - Ordered by match score (highest first)

4. **Verify Data**:
   - Check that programs match selected majors
   - Check that universities meet academic requirements
   - Check that preferences are respected
   - Verify AI-generated insights (if enriched)

### Manual Testing (Development)

You can manually trigger recommendation generation:

```typescript
import { Client } from "@upstash/qstash";

const qstashClient = new Client({
  token: process.env.QSTASH_TOKEN!,
});

await qstashClient.publishJSON({
  url: `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/recommendations/generate`,
  body: {
    userId: "your-test-user-id",
  },
  retries: 3,
});
```

## Key Files Reference

### Core Logic
- `src/lib/services/recommendation-engine.ts` - Main orchestration
- `src/lib/services/recommendation-scorer.ts` - Scoring algorithm
- `src/lib/services/recommendation-enricher.ts` - AI enrichment
- `src/lib/repositories/university-repository.ts` - Database queries

### API & Actions
- `src/app/api/recommendations/generate/route.ts` - Background job handler
- `src/lib/actions/recommendations/get-latest-recommendations.ts` - Fetch results
- `src/lib/actions/user/update-preferences.ts` - Triggers generation

### UI Components
- `src/components/dashboard/universities/universities-list.tsx` - List view
- `src/components/dashboard/universities/recom-university-card.tsx` - Card view
- `src/components/dashboard/dashboard-content.tsx` - Main dashboard

### Constants & Types
- `src/constants/scoring.ts` - Scoring weights and thresholds
- `src/constants/recommendation-status.ts` - Status constants
- `src/types/recommendation-engine.ts` - Engine types
- `src/types/recommendation.ts` - API response types

### Utilities
- `src/lib/validators/academic-profile-validator.ts` - Input validation
- `src/lib/utils/data-sanitization.ts` - Data cleaning
- `src/lib/recommendation-status-messages.ts` - User-facing messages

## Common Issues & Solutions

### Issue: No Recommendations Generated

**Possible Causes**:
1. No major selected → Select at least one major
2. GPA too low → No universities match criteria
3. Preferences too narrow → Broaden criteria (remove state filters, etc.)
4. No matching programs → Database may lack universities offering selected majors

**Solution**: Check recommendation status for specific error, adjust preferences accordingly.

### Issue: Recommendations Don't Match Preferences

**Possible Causes**:
1. Empty preference fields → Empty = "match all" for institutional preferences
2. Misunderstanding scoring → All criteria weighted, not hard filters
3. Limited university data → Database may lack complete data for all preferences

**Solution**: Be specific with preferences. Empty location = matches all locations.

### Issue: AI Enrichment Failed

**Possible Causes**:
1. Gemini API quota exceeded
2. Network timeout
3. Invalid API key

**Solution**: Check `GOOGLE_GENERATIVE_AI_API_KEY`. Recommendations will still work without AI enrichment.

### Issue: Job Not Processing

**Possible Causes**:
1. QStash credentials invalid
2. API URL incorrect (NEXT_PUBLIC_PORTAL_URL)
3. Signature verification failing

**Solution**: Verify QStash credentials in Upstash Console. Check API route is accessible.

## Best Practices

### For Users

1. **Be Specific with Majors**: Select majors you're genuinely interested in
2. **Accurate Academic Data**: Enter correct GPA and test scores
3. **Balanced Preferences**: Don't over-constrain (too many filters = fewer matches)
4. **Review Regularly**: Update preferences as interests change

### For Developers

1. **Always Return 200**: Even on errors (for QStash compatibility)
2. **Save Error States**: Track all failures in database
3. **Graceful Degradation**: Never fail entire recommendation due to AI errors
4. **Log Performance Metrics**: Monitor each step's timing
5. **Validate Early**: Check user data before expensive operations
6. **Use Batch Operations**: Avoid N+1 queries
7. **Handle Timeouts**: Set appropriate timeouts for AI calls

## Glossary

- **CIP Code**: Classification of Instructional Programs - standard taxonomy for academic programs
- **Match Score**: 0-100 percentage indicating how well a university matches student profile
- **Enrichment**: Adding programs, athletics, extracurriculars, and AI insights to recommendations
- **QStash**: Upstash's message queue service for background job processing
- **Better Auth**: Authentication library used for session management
- **Drizzle ORM**: TypeScript ORM for database queries

## Conclusion

The Qoollege recommendation engine is a production-ready system that:

- ✅ Matches students with top 6 most suitable universities
- ✅ Uses sophisticated multi-factor scoring algorithm
- ✅ Runs asynchronously without blocking user experience
- ✅ Handles errors gracefully with comprehensive state tracking
- ✅ Enriches recommendations with AI-generated insights
- ✅ Provides type-safe, maintainable codebase
- ✅ Scales efficiently with batch operations and caching strategies

The system balances academic fit, institutional preferences, and activity interests to provide personalized, data-driven university recommendations.

