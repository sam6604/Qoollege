/**
 * Validates that a slug matches the expected format: lowercase letters, numbers, and hyphens only
 * Pattern: ^[a-z0-9-]+$
 */
export function isValidSlug(slug: string): boolean {
  if (!slug || typeof slug !== "string") {
    return false;
  }
  const VALID_SLUG_REGEX = /^[a-z0-9-]+$/;
  return VALID_SLUG_REGEX.test(slug);
}

