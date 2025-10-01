# Upgrade Popup Migration Guide

## Overview

Migrated the `upgrade-popup.tsx` component and related APIs from next-auth + custom Python backend to Better Auth + Next.js 15 server actions.

## Changes Made

### 1. New Server Actions

#### `src/lib/actions/user/get-user-info.ts`

- New server action to fetch user information using Better Auth
- Returns user's current grade and subscription details
- Uses `auth.api.getSession()` for authentication
- Follows the existing `try-catch` error handling pattern

#### Updated `src/lib/actions/user/update-user.ts`

- Already existed, now used for updating user grade
- Uses `updateUserInfo({ current_grade: number })` to update the grade

### 2. Stripe Webhook Handler

#### `src/app/api/stripe-webhook/route.ts`

- New webhook route handler for Stripe events
- Handles the following events:
  - `invoice.payment_succeeded` - Recurring subscription payments
  - `customer.subscription.deleted` - Subscription cancellations
  - `checkout.session.completed` - One-time and subscription purchases
  - `payment_intent.succeeded` - Backup handler for one-time payments
  - `customer.subscription.updated` - Subscription updates
- Updates user fields in the database:
  - `stripeCustomerId`
  - `stripeSubscriptionId`
  - `stripeSubscriptionStatus`
  - `currentPeriodEnd`
  - `oneTimePurchases`
  - `totalSpent`

### 3. Updated Components

#### `src/components/ui/upgrade-popup.tsx`

- Removed `next-auth` `useSession` hook
- Now uses `getUserInfo()` server action to fetch user data
- Uses `updateUserInfo()` server action to update grade
- Removed client-side session update logic (now handled by webhook)
- Email is no longer passed from client to checkout API

#### `src/app/api/embedded-checkout/route.ts`

- Updated to use Better Auth for authentication
- Gets user email from server-side session instead of request body
- Validates authentication before creating checkout session

## Configuration Required

### Environment Variables

Make sure these are set in your `.env`:

```
STRIPE_SECRET_KEY=sk_...
STRIPE_WEBHOOK_SECRET=whsec_...
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

### Stripe Webhook Setup

1. Go to Stripe Dashboard > Developers > Webhooks
2. Add endpoint: `https://yourdomain.com/api/stripe-webhook`
3. Select events to listen to:
   - `checkout.session.completed`
   - `customer.subscription.deleted`
   - `customer.subscription.updated`
   - `invoice.payment_succeeded`
   - `payment_intent.succeeded`
4. Copy the webhook signing secret to `STRIPE_WEBHOOK_SECRET`

## Testing

### Test the upgrade flow:

1. User must be authenticated via Better Auth
2. Open the upgrade popup
3. Select a grade (should auto-save)
4. Complete payment via Stripe
5. Webhook should update user's subscription status
6. User should see success screen

### Test the webhook locally:

Use Stripe CLI to forward webhook events:

```bash
stripe listen --forward-to localhost:3000/api/stripe-webhook
```

## Migration Benefits

1. **Type Safety**: Better integration with TypeScript using Drizzle ORM
2. **Server Actions**: Cleaner data fetching without custom API routes
3. **Better Auth**: Modern authentication with better session management
4. **Webhook Reliability**: Stripe webhooks handle payment updates (more reliable than client-side updates)
5. **Security**: Email and user data fetched server-side, not passed from client

## Breaking Changes

- Component no longer uses `next-auth`'s `useSession` hook
- Session updates after payment are now handled by webhooks (not client-side)
- The `/api/v1/users/me` and `/api/v1/users/me/grade` endpoints are no longer needed

## Future Improvements

- Consider adding retry logic for webhook failures
- Add monitoring/logging for webhook events
- Implement webhook signature verification caching
- Add user notification system for successful payments
