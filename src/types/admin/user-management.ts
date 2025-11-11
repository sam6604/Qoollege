export enum UserType {
  ALL = "ALL",
  STUDENT = "STUDENT",
  STAFF = "STAFF",
}

export enum PaymentStatus {
  ALL = "ALL",
  PAID = "PAID",
  UNPAID = "UNPAID",
}

/**
 * Safely converts a URL param string to UserType enum.
 * Defaults to UserType.ALL if value is invalid or null.
 */
export function parseUserType(value: string | null): UserType {
  if (!value) return UserType.ALL;
  
  const upperValue = value.toUpperCase();
  // Check if the value exists in the enum values
  if (Object.values(UserType).includes(upperValue as UserType)) {
    return upperValue as UserType;
  }
  
  return UserType.ALL;
}

/**
 * Safely converts a URL param string to PaymentStatus enum.
 * Defaults to PaymentStatus.ALL if value is invalid or null.
 */
export function parsePaymentStatus(value: string | null): PaymentStatus {
  if (!value) return PaymentStatus.ALL;
  
  const upperValue = value.toUpperCase();
  // Check if the value exists in the enum values
  if (Object.values(PaymentStatus).includes(upperValue as PaymentStatus)) {
    return upperValue as PaymentStatus;
  }
  
  return PaymentStatus.ALL;
}

/**
 * Converts UserType enum to string for URL params.
 */
export function userTypeToString(value: UserType): string {
  return value;
}

/**
 * Converts PaymentStatus enum to string for URL params.
 */
export function paymentStatusToString(value: PaymentStatus): string {
  return value;
}

