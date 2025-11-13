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
