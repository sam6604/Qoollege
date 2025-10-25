/**
 * Shared email theme and style constants
 * Following react-email best practices for consistent branding
 */

export const emailTheme = {
  colors: {
    primary: "#3b82f6", // blue-500
    primaryDark: "#2563eb", // blue-600
    text: {
      primary: "#1f2937", // gray-800
      secondary: "#6b7280", // gray-500
      muted: "#9ca3af", // gray-400
    },
    background: {
      page: "#f9fafb", // gray-50
      card: "#ffffff",
      accent: "#f3f4f6", // gray-100
    },
    border: {
      light: "#e5e7eb", // gray-200
      default: "#d1d5db", // gray-300
    },
    success: "#10b981", // green-500
    warning: "#f59e0b", // amber-500
    error: "#ef4444", // red-500
  },
  fonts: {
    family:
      '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Ubuntu, sans-serif',
  },
  spacing: {
    xs: "8px",
    sm: "16px",
    md: "24px",
    lg: "32px",
    xl: "40px",
    xxl: "48px",
  },
  borderRadius: {
    sm: "4px",
    md: "6px",
    lg: "8px",
  },
} as const;

// Common style patterns
export const commonStyles = {
  main: {
    backgroundColor: emailTheme.colors.background.page,
    fontFamily: emailTheme.fonts.family,
  },
  container: {
    backgroundColor: emailTheme.colors.background.card,
    margin: "0 auto",
    padding: "20px 0 48px",
    marginBottom: "64px",
    borderRadius: emailTheme.borderRadius.lg,
    maxWidth: "600px",
  },
  h1: {
    color: emailTheme.colors.text.primary,
    fontSize: "28px",
    fontWeight: "700",
    lineHeight: "36px",
    margin: "40px 0 20px",
    padding: `0 ${emailTheme.spacing.xl}`,
    textAlign: "center" as const,
  },
  h2: {
    color: emailTheme.colors.text.primary,
    fontSize: "24px",
    fontWeight: "600",
    lineHeight: "32px",
    margin: "32px 0 16px",
    padding: `0 ${emailTheme.spacing.xl}`,
  },
  text: {
    color: emailTheme.colors.text.primary,
    fontSize: "16px",
    lineHeight: "24px",
    margin: "16px 0",
    padding: `0 ${emailTheme.spacing.xl}`,
  },
  textSmall: {
    color: emailTheme.colors.text.secondary,
    fontSize: "14px",
    lineHeight: "20px",
    margin: "12px 0",
    padding: `0 ${emailTheme.spacing.xl}`,
  },
  buttonContainer: {
    padding: `${emailTheme.spacing.lg} ${emailTheme.spacing.xl}`,
    textAlign: "center" as const,
  },
  button: {
    backgroundColor: emailTheme.colors.primary,
    borderRadius: emailTheme.borderRadius.md,
    color: "#ffffff",
    fontSize: "16px",
    fontWeight: "600",
    textDecoration: "none",
    textAlign: "center" as const,
    display: "inline-block",
    padding: "14px 32px",
    lineHeight: "20px",
  },
  link: {
    color: emailTheme.colors.primary,
    textDecoration: "underline",
  },
  hr: {
    borderColor: emailTheme.colors.border.light,
    margin: `${emailTheme.spacing.lg} ${emailTheme.spacing.xl}`,
  },
} as const;
