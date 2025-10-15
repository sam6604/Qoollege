import { Body, Container, Html, Head } from "@react-email/components";
import { commonStyles } from "./email-theme";
import type { ReactNode } from "react";

interface EmailLayoutProps {
  children: ReactNode;
  preview?: string;
}

/**
 * EmailLayout - Standardized wrapper for all email templates
 * Provides consistent background, container, and structure
 */
export function EmailLayout({ children, preview }: EmailLayoutProps) {
  return (
    <Html>
      <Head>{preview && <meta name="preview" content={preview} />}</Head>
      <Body style={commonStyles.main}>
        <Container style={commonStyles.container}>{children}</Container>
      </Body>
    </Html>
  );
}
