# Recommendation State Management

## Overview

The recommendation generation API has been updated to properly manage recommendation state in the database, following the pattern from the original Python backend.

## Key Changes

### 1. Status Constants (`src/constants/recommendation-status.ts`)

Created TypeScript constants matching the Python backend's status system:

- **Success States**: NEW, PROCESSING, COMPLETED, COMPLETED_WITH_ENRICHMENT
- **Warning States**: WARNING_ENRICHMENT_FAILED, WARNING_LIMITED_RESULTS, etc.
- **Error States**: ERROR_EDUCATION_NOT_FOUND, ERROR_CGPA_NOT_FOUND, ERROR_MAJOR_NOT_FOUND, ERROR_NO_MATCHING_UNIVERSITIES, etc.
- **System States**: CANCELLED, EXPIRED, PENDING_RETRY

### 2. Database State Management

The API route handler now properly manages recommendation state:

#### On Start (Step 1)

- **Cancel incomplete recommendations**: Before starting, any existing recommendations with status `NEW`, `PROCESSING`, or `PENDING_RETRY` are set to `CANCELLED`
- This prevents duplicate recommendation generation

#### On Error (Steps 2-5)

- **Save error recommendations**: When validation fails or errors occur, a recommendation record is created with the appropriate error status
- Examples:
  - User not found → `ERROR_PREFERENCES_INVALID`
  - Invalid preferences JSON → `ERROR_PREFERENCES_INVALID`
  - No major specified → `ERROR_MAJOR_NOT_FOUND`
  - No education record → `ERROR_EDUCATION_NOT_FOUND`
  - Missing GPA → `ERROR_CGPA_NOT_FOUND`
  - Engine errors → `ERROR_RECOMMENDATION_ENGINE`
  - No matching universities → `ERROR_NO_MATCHING_UNIVERSITIES`

#### On Success (Step 6)

- The RecommendationEngine itself creates the recommendation record with status `COMPLETED` or `COMPLETED_WITH_ENRICHMENT`
- The route handler doesn't need to create/update the success record - it's already handled by the engine

### 3. Always Return 200

The API route always returns HTTP 200, even on errors. This is because:

- QStash logs the response for monitoring
- The actual status is stored in the database
- A separate GET API (to be created later) will retrieve and display these statuses to users

## Flow Comparison

### Before (Missing State Management)

```
Request → Validate → Generate → Return Response
(Errors thrown as HTTP errors, no DB state tracking)
```

### After (With State Management)

```
Request
  ↓
Cancel incomplete recommendations (DB update)
  ↓
Validate user data
  ├─ Error? → Save error recommendation (DB insert) → Return 200
  └─ Valid? → Continue
      ↓
Generate recommendations
  ├─ Error? → Save error recommendation (DB insert) → Return 200
  ├─ No matches? → Save error recommendation (DB insert) → Return 200
  └─ Success? → Engine saves success recommendation (DB insert) → Return 200
```

## Database Schema

The `recommendation` table stores:

```typescript
{
  id: uuid (primary key)
  userId: uuid (foreign key to user)
  createdAt: timestamp
  status: varchar (e.g., "COMPLETED", "ERROR_CGPA_NOT_FOUND")
}
```

The `recommendeduniversity` table stores the actual university recommendations, linked to a recommendation via `recommendationId`.

## Error Handling Strategy

1. **Validation Errors**: Create error recommendation record immediately
2. **Engine Errors**: Let engine handle, or save error recommendation if engine fails
3. **Critical Errors**: Try to save error recommendation in catch block
4. **Always Return 200**: QStash treats non-2xx as failures and retries

## Helper Functions

### `saveErrorRecommendation(userId, errorStatus, errorMessage?)`

- Creates a recommendation record with error status
- Includes optional error message for logging
- Never throws - handles its own errors

## Benefits

1. **User Visibility**: Users can see why recommendations failed
2. **Admin Monitoring**: Admins can track system health via recommendation statuses
3. **Debugging**: Error messages stored in DB for troubleshooting
4. **No Lost States**: Every attempt is tracked, even failures
5. **QStash Friendly**: Always returns 200, preventing unnecessary retries

## Future Enhancements

- Create GET API to retrieve user's latest recommendation with status
- Add status polling/websockets for real-time updates
- Implement retry logic for certain error types
- Add recommendation expiration/cleanup

## Migration from Python Backend

The TypeScript implementation maintains feature parity with the Python backend:

✅ Cancel incomplete recommendations before starting  
✅ Save error states to database  
✅ Track recommendation status throughout process  
✅ Return 200 even on errors (for background jobs)  
✅ Use same status constants

The main difference is that the success case is simpler in TypeScript - the RecommendationEngine handles persistence, so the route handler doesn't need to create/update success records.
