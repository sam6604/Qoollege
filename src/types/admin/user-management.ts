export const USER_TYPES = {
  ALL: 'ALL',
  STUDENT: 'STUDENT',
  STAFF: 'STAFF',
} as const;

export type UserType = typeof USER_TYPES[keyof typeof USER_TYPES];

export const PAYMENT_STATUSES = {
  ALL: 'ALL',
  PAID: 'PAID',
  UNPAID: 'UNPAID',
} as const;

export type PaymentStatus = typeof PAYMENT_STATUSES[keyof typeof PAYMENT_STATUSES];

export const AFFILIATE_STATUSES = {
  ALL: 'ALL',
  AFFILIATE: 'AFFILIATE',
  NON_AFFILIATE: 'NON_AFFILIATE',
} as const;

export type AffiliateStatus = typeof AFFILIATE_STATUSES[keyof typeof AFFILIATE_STATUSES];

/**
 * Safely converts a URL param string to UserType.
 * Defaults to USER_TYPES.ALL if value is invalid or null.
 */
export function parseUserType(value: string | null): UserType {
  if (!value) return USER_TYPES.ALL;
  
  const upperValue = value.toUpperCase();
  // Check if the value exists in the const object values
  if (Object.values(USER_TYPES).includes(upperValue as UserType)) {
    return upperValue as UserType;
  }
  
  return USER_TYPES.ALL;
}

/**
 * Safely converts a URL param string to PaymentStatus.
 * Defaults to PAYMENT_STATUSES.ALL if value is invalid or null.
 */
export function parsePaymentStatus(value: string | null): PaymentStatus {
  if (!value) return PAYMENT_STATUSES.ALL;
  
  const upperValue = value.toUpperCase();
  // Check if the value exists in the const object values
  if (Object.values(PAYMENT_STATUSES).includes(upperValue as PaymentStatus)) {
    return upperValue as PaymentStatus;
  }
  
  return PAYMENT_STATUSES.ALL;
}

/**
 * Safely converts a URL param string to AffiliateStatus.
 * Defaults to AFFILIATE_STATUSES.ALL if value is invalid or null.
 */
export function parseAffiliateStatus(value: string | null): AffiliateStatus {
  if (!value) return AFFILIATE_STATUSES.ALL;
  
  const upperValue = value.toUpperCase();
  // Check if the value exists in the const object values
  if (Object.values(AFFILIATE_STATUSES).includes(upperValue as AffiliateStatus)) {
    return upperValue as AffiliateStatus;
  }
  
  return AFFILIATE_STATUSES.ALL;
}

/**
 * Converts UserType to string for URL params.
 */
export function userTypeToString(value: UserType): string {
  return value;
}

/**
 * Converts PaymentStatus to string for URL params.
 */
export function paymentStatusToString(value: PaymentStatus): string {
  return value;
}

/**
 * Converts AffiliateStatus to string for URL params.
 */
export function affiliateStatusToString(value: AffiliateStatus): string {
  return value;
}

