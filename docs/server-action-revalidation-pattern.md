# Revalidation Pattern for Server Component Updates

## Problem

When user data changes on the client (e.g., payment completion, subscription upgrade), the server-rendered layout needs to reflect these changes. Previously, we used `router.refresh()` which can cause jarring full-page reloads.

## Solution

Use **targeted revalidation with Server Actions** to surgically update only the necessary parts of the app.

## Implementation

### 1. Server Action (`src/lib/actions/user/revalidate-subscription.ts`)

```typescript
"use server";
import { revalidatePath } from "next/cache";

export async function revalidateSubscription(additionalPaths: string[] = []) {
  // Revalidate the layout specifically - updates sidebar, header, etc.
  revalidatePath("/(dashboard)", "layout");

  // Revalidate specific paths as needed
  for (const path of additionalPaths) {
    revalidatePath(path);
  }

  return { success: true };
}
```

### 2. Client Usage

```typescript
import { revalidateSubscription } from "@/lib/actions/user/revalidate-subscription";

// After data mutation (e.g., payment success)
await revalidateSubscription([currentPathname]);
// Layout re-renders with fresh server data - no full page refresh!
```

## Benefits

1. **Surgical Updates**: Only re-fetches and re-renders the layout, not the entire page
2. **Better UX**: No jarring page reloads, preserves scroll position
3. **Efficient**: Minimal data transfer and React reconciliation
4. **Type-safe**: Full TypeScript support through server actions
5. **SSR-friendly**: Leverages Next.js 15's built-in caching and revalidation

## When to Use

- ✅ User subscription status changes
- ✅ Profile updates that affect layout/sidebar
- ✅ Role/permission changes
- ✅ Any mutation that affects server-rendered layout data

## Related Files

- `src/lib/actions/user/revalidate-subscription.ts` - Server action
- `src/components/ui/upgrade-popup.tsx` - Client implementation example
- `src/app/(dashboard)/layout.tsx` - Layout that gets revalidated

## Additional Notes

- The `"layout"` parameter in `revalidatePath()` ensures only the layout is revalidated, not child pages
- Use `revalidatePath("/path", "page")` to revalidate a full page instead
- Always handle errors gracefully with try-catch
- Consider adding loading states for better perceived performance
