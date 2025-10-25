import { Button, Section } from "@react-email/components";
import { commonStyles } from "./email-theme";
import type { ReactNode } from "react";

interface EmailButtonProps {
  href: string;
  children: ReactNode;
  fullWidth?: boolean;
}

/**
 * EmailButton - Standardized call-to-action button
 * Provides consistent button styling across all emails
 */
export function EmailButton({
  href,
  children,
  fullWidth = false,
}: EmailButtonProps) {
  return (
    <Section style={commonStyles.buttonContainer}>
      <Button
        style={{
          ...commonStyles.button,
          ...(fullWidth && { display: "block", width: "100%" }),
        }}
        href={href}
      >
        {children}
      </Button>
    </Section>
  );
}
