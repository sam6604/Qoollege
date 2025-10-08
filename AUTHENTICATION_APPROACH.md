# Background Job Processing with Upstash QStash

## Overview

The recommendation generation uses **Upstash QStash** for background job processing. This provides automatic retries, job queuing, and signature-based authentication, making it ideal for long-running tasks like recommendation generation.

## Why QStash?

1. **Async Processing**: Doesn't block the user's preference update - returns immediately
2. **Automatic Retries**: Built-in retry mechanism if the job fails
3. **Long-Running Tasks**: Perfect for tasks that take minutes (recommendation generation ~10-30s)
4. **Signature Verification**: Secure authentication using cryptographic signatures
5. **No Timeout Issues**: Server actions have timeout limits, but QStash jobs don't
6. **Job Tracking**: Can monitor and debug job execution

## Architecture

```
Client
  ↓
Server Action (update-preferences.ts)
  ├─ Validates user with Better Auth ✓
  ├─ Updates preferences in DB
  └─ Publishes job to QStash
      ↓
QStash Queue (Upstash Cloud)
  ├─ Queues the job
  ├─ Handles retries (3 attempts)
  └─ Calls API endpoint with signature
      ↓
API Route (/api/recommendations/generate)
  ├─ Verifies QStash signature ✓
  ├─ Receives userId from request body
  └─ Generates recommendations (up to 300s)
```

## Implementation

### 1. Environment Variables

QStash requires 4 environment variables (already added to `src/env.ts`):

```typescript
server: {
  QSTASH_URL: z.string().url(),
  QSTASH_TOKEN: z.string().min(1),
  QSTASH_CURRENT_SIGNING_KEY: z.string().min(1),
  QSTASH_NEXT_SIGNING_KEY: z.string().min(1),
}
```

Get these from [Upstash Console](https://console.upstash.com/qstash):

```bash
# Add to .env
QSTASH_URL=https://qstash.upstash.io
QSTASH_TOKEN=your-qstash-token
QSTASH_CURRENT_SIGNING_KEY=your-current-signing-key
QSTASH_NEXT_SIGNING_KEY=your-next-signing-key
```

### 2. Server Action (Publisher)

`src/lib/actions/user/update-preferences.ts`:

```typescript
import { Client } from "@upstash/qstash";
import { env } from "@/env";

// After successfully updating preferences...
const qstashClient = new Client({
  token: env.QSTASH_TOKEN,
});

// Publish job to QStash - it will call our API endpoint
await qstashClient.publishJSON({
  url: `${env.NEXT_PUBLIC_PORTAL_URL}/api/recommendations/generate`,
  body: {
    userId: session.user.id,
  },
  retries: 3, // Automatic retries
});
```

### 3. API Route (Handler)

`src/app/api/recommendations/generate/route.ts`:

```typescript
import { verifySignatureAppRouter } from "@upstash/qstash/nextjs";

// Max duration for long-running task
export const maxDuration = 300;

async function handler(request: NextRequest) {
  // QStash signature already verified by wrapper

  // Get userId from request body
  const { userId } = await request.json();

  // Generate recommendations for this user...
  const engine = new RecommendationEngine();
  const result = await engine.generateRecommendations(userId, ...);

  return NextResponse.json({ status: "success", ...result });
}

// Wrap handler with QStash signature verification
export const POST = verifySignatureAppRouter(handler);
```

The `verifySignatureAppRouter` wrapper:

- Verifies the request came from QStash using HMAC signatures
- Rejects unauthorized requests automatically
- Uses `QSTASH_CURRENT_SIGNING_KEY` and `QSTASH_NEXT_SIGNING_KEY` from env

## Security Considerations

### ✅ Secure

- **Cryptographic Signatures**: QStash signs every request with HMAC-SHA256
- **Automatic Verification**: `verifySignatureAppRouter` validates signatures
- **Key Rotation**: Supports rolling key updates with current + next keys
- **No Secrets in Requests**: Signature is based on request body, not a shared secret in headers
- **Replay Protection**: Signatures include timestamp to prevent replay attacks
- **Type-Safe Environment**: All keys validated at build time with T3 Env

### ❌ What We Avoid

- ~~Direct API calls from server actions~~ (can timeout)
- ~~Shared secrets in headers~~ (less secure than HMAC)
- ~~Manual retry logic~~ (QStash handles it)
- ~~Blocking user requests~~ (async with queue)

## Alternative Approaches Considered

### 1. Direct fetch() from Server Action

```typescript
// In server action
await fetch('/api/recommendations/generate', { ... });
```

**Cons:**

- Server action might timeout before recommendations complete
- No retry mechanism
- Blocks the user's request
- Hard to debug if it fails

**Why not:** Can't handle long-running tasks reliably.

### 2. Vercel Cron Jobs

**Cons:**

- Runs on schedule, not on-demand
- Can't trigger immediately after preference update
- Requires polling for updates
- Less real-time user experience

**Why not:** Need immediate triggering, not scheduled execution.

### 3. Background Functions (experimental)

**Cons:**

- Still experimental in Next.js
- Limited retry options
- Less mature than QStash
- Vendor lock-in to specific platforms

**Why not:** QStash is more mature and platform-agnostic.

### 4. Direct Engine Call in Server Action

```typescript
// In server action
await recommendationEngine.generate(userId);
```

**Cons:**

- Server actions have timeout limits (may not be enough)
- Can't set `maxDuration` in server actions
- Blocks the user's request
- No built-in retry mechanism
- Harder to monitor and debug

**Why not:** Need `maxDuration: 300` seconds for long-running tasks.

## Best Practices

1. **Monitor Jobs**: Use [Upstash Console](https://console.upstash.com/qstash) to track job execution
2. **Handle Failures Gracefully**: Log errors but don't fail preference updates
3. **Set Appropriate Retries**: 3 retries is good for most cases
4. **Use Delays for Rate Limiting**: Add `delay` parameter if needed
5. **Test Locally**: Use QStash's development mode for local testing
6. **Secure Your Endpoint**: Always verify signatures (never skip verification)
7. **Log Job Status**: Track when jobs start/complete for debugging

## Testing

### Local Development

1. Get QStash credentials from [Upstash Console](https://console.upstash.com/qstash)
2. Add to `.env.local`:

```bash
QSTASH_URL=https://qstash.upstash.io
QSTASH_TOKEN=your-token
QSTASH_CURRENT_SIGNING_KEY=your-current-key
QSTASH_NEXT_SIGNING_KEY=your-next-key
NEXT_PUBLIC_PORTAL_URL=http://localhost:3000  # Or your ngrok URL
```

3. Make your localhost publicly accessible (QStash needs to reach it):

```bash
# Option 1: Use ngrok
ngrok http 3000

# Option 2: Use Upstash's local development mode (bypass signature verification)
```

### Testing Job Publishing

```typescript
// In a test file or server action
import { Client } from "@upstash/qstash";

const client = new Client({ token: env.QSTASH_TOKEN });

await client.publishJSON({
  url: "https://your-domain.com/api/recommendations/generate",
  body: { userId: "test-user-id" },
});

// Check Upstash Console for job status
```

### Monitoring

- **Upstash Console**: View all jobs, their status, and retry attempts
- **API Logs**: Check your server logs for recommendation generation
- **Performance Metrics**: Track job completion times

## Benefits of This Approach

1. **✅ Non-Blocking**: User gets immediate response after updating preferences
2. **✅ Reliable**: Automatic retries if generation fails
3. **✅ Scalable**: Can handle many concurrent jobs
4. **✅ Secure**: Cryptographic signature verification
5. **✅ Observable**: Track job status in Upstash Console
6. **✅ Flexible**: Can add delays, schedule jobs, or trigger on-demand
7. **✅ No Timeouts**: Long-running tasks (up to 300s) work perfectly

## Summary

Using **Upstash QStash** for background recommendation generation provides a robust, scalable solution for long-running tasks. The cryptographic signature verification ensures security, while the automatic retry mechanism and job queuing provide reliability. Users get immediate feedback, and recommendations are generated asynchronously in the background.

**Key takeaway**: QStash is the perfect solution for async, long-running background jobs in Next.js.
