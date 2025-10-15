import { Section, Img } from "@react-email/components";
import { emailTheme } from "./email-theme";
import { logoUrl as defaultLogoUrl } from ".";

interface EmailHeaderProps {
  logoUrl?: string;
  logoWidth?: number;
  logoHeight?: number;
}

/**
 * EmailHeader - Standardized header with logo
 * Displays the Qoollege logo consistently across all emails
 */
export function EmailHeader({
  logoUrl = defaultLogoUrl,
  logoWidth = 150,
  logoHeight = 39,
}: EmailHeaderProps) {
  return (
    <Section style={logoSection}>
      <Img
        src={logoUrl}
        width={logoWidth}
        height={logoHeight}
        alt="Qoollege"
        style={logo}
      />
    </Section>
  );
}

const logoSection = {
  padding: `${emailTheme.spacing.lg} ${emailTheme.spacing.xl}`,
  textAlign: "center" as const,
};

const logo = {
  margin: "0 auto",
  display: "block",
};
