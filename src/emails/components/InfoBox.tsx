import { Section, Text } from "@react-email/components";
import { emailTheme } from "./email-theme";
import type { ReactNode } from "react";

interface InfoBoxProps {
  children: ReactNode;
  variant?: "default" | "success" | "warning" | "error";
  title?: string;
}

/**
 * InfoBox - Highlighted information box
 * Used for calling attention to important information or lists
 */
export function InfoBox({
  children,
  variant = "default",
  title,
}: InfoBoxProps) {
  const borderColors = {
    default: emailTheme.colors.primary,
    success: emailTheme.colors.success,
    warning: emailTheme.colors.warning,
    error: emailTheme.colors.error,
  };

  return (
    <Section
      style={{
        ...infoBoxStyle,
        borderLeft: `4px solid ${borderColors[variant]}`,
      }}
    >
      {title && <Text style={titleStyle}>{title}</Text>}
      {children}
    </Section>
  );
}

const infoBoxStyle = {
  backgroundColor: emailTheme.colors.background.accent,
  margin: `${emailTheme.spacing.md} ${emailTheme.spacing.xl}`,
  padding: emailTheme.spacing.sm,
  borderRadius: emailTheme.borderRadius.sm,
};

const titleStyle = {
  color: emailTheme.colors.text.primary,
  fontSize: "15px",
  fontWeight: "600",
  margin: "0 0 12px 0",
};
