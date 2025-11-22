/**
 * Centralized subscription validation utilities
 * 
 * This module provides consistent subscription status checking across the application.
 * All subscription checks should use these utilities to maintain consistency.
 */

/**
 * Check if a user has an active subscription
 * @param stripeSubscriptionStatus - The Stripe subscription status from the user record
 * @returns true if subscription is active, false otherwise
 */
export function isSubscriptionActive(
  stripeSubscriptionStatus: string | null | undefined
): boolean {
  return stripeSubscriptionStatus === "active";
}

/**
 * Check if a user is a free user (no active subscription)
 * @param stripeSubscriptionStatus - The Stripe subscription status from the user record
 * @returns true if user is free (not active), false if paid
 */
export function isFreeUser(
  stripeSubscriptionStatus: string | null | undefined
): boolean {
  return !isSubscriptionActive(stripeSubscriptionStatus);
}

/**
 * Check if a user is a paid user (has active subscription)
 * Alias for isSubscriptionActive for better readability
 * @param stripeSubscriptionStatus - The Stripe subscription status from the user record
 * @returns true if user is paid (active), false if free
 */
export function isPaidUser(
  stripeSubscriptionStatus: string | null | undefined
): boolean {
  return isSubscriptionActive(stripeSubscriptionStatus);
}

