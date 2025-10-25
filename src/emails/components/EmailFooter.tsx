import { Section, Text, Hr, Link } from "@react-email/components";
import { emailTheme, commonStyles } from "./email-theme";

interface EmailFooterProps {
  includeLink?: boolean;
  customText?: string;
}

/**
 * EmailFooter - Standardized footer for all emails
 * Includes branding and optional link to platform
 */
export function EmailFooter({
  includeLink = true,
  customText,
}: EmailFooterProps) {
  return (
    <>
      <Hr style={commonStyles.hr} />
      <Section style={footerSection}>
        {customText && <Text style={footerText}>{customText}</Text>}
        <Text style={footerText}>
          © {new Date().getFullYear()} Qoollege. All rights reserved.
        </Text>
        <Text style={footerText}>
          Empowering students on their college journey.
        </Text>
        {includeLink && (
          <Text style={footerText}>
            <Link href="https://qoollege.com" style={commonStyles.link}>
              Visit Qoollege
            </Link>
          </Text>
        )}
      </Section>
    </>
  );
}

const footerSection = {
  margin: `${emailTheme.spacing.lg} 0 0`,
  padding: `${emailTheme.spacing.md} ${emailTheme.spacing.xl}`,
};

const footerText = {
  color: emailTheme.colors.text.muted,
  fontSize: "12px",
  lineHeight: "18px",
  margin: "4px 0",
  textAlign: "center" as const,
};
