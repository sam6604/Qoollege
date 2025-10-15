import { Section, Text } from "@react-email/components";
import { emailTheme } from "./email-theme";

interface BulletListProps {
  items: string[];
  icon?: string;
}

/**
 * BulletList - Formatted list with icons
 * Displays a list of items with consistent spacing and styling
 */
export function BulletList({ items, icon = "•" }: BulletListProps) {
  return (
    <Section style={listSection}>
      {items.map((item, index) => (
        <Text key={index} style={listItem}>
          {icon} {item}
        </Text>
      ))}
    </Section>
  );
}

const listSection = {
  padding: `${emailTheme.spacing.sm} ${emailTheme.spacing.xl}`,
  margin: `${emailTheme.spacing.sm} 0`,
};

const listItem = {
  color: emailTheme.colors.text.primary,
  fontSize: "15px",
  lineHeight: "24px",
  margin: "8px 0",
};
