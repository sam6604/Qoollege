import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Img,
  Link,
  Preview,
  Section,
  Text,
} from "@react-email/components";
import * as React from "react";

interface PasswordResetEmailProps {
  userFirstname?: string;
  resetPasswordUrl: string;
}
import { env } from "@/env";

const baseUrl = env.NEXT_PUBLIC_PORTAL_URL || "http://localhost:3000";

export const PasswordResetEmail = ({
  userFirstname = "there",
  resetPasswordUrl,
}: PasswordResetEmailProps) => (
  <Html>
    <Head />
    <Preview>Reset your Qoollege password</Preview>
    <Body style={main}>
      <Container style={container}>
        <Section style={logoContainer}>
          <Img
            src={`${baseUrl}/assets/images/logo.png`}
            width="120"
            height="36"
            alt="Qoollege"
            style={logo}
          />
        </Section>

        <Heading style={h1}>Reset your password</Heading>

        <Text style={heroText}>Hi {userFirstname},</Text>

        <Text style={text}>
          Someone recently requested a password change for your Qoollege
          account. If this was you, you can set a new password here:
        </Text>

        <Section style={buttonContainer}>
          <Button style={button} href={resetPasswordUrl}>
            Reset Password
          </Button>
        </Section>

        <Text style={text}>
          If you don't want to change your password or didn't request this, just
          ignore and delete this message.
        </Text>

        <Text style={text}>
          To keep your account secure, please don't forward this email to
          anyone.
        </Text>

        <Text style={footerText}>
          This password reset link will expire in 24 hours for security reasons.
        </Text>

        <Section style={footer}>
          <Text style={footerText}>
            Best regards,
            <br />
            The Qoollege Team
          </Text>
          <Text style={footerText}>
            <Link href={baseUrl} style={footerLink}>
              Visit Qoollege
            </Link>
          </Text>
        </Section>
      </Container>
    </Body>
  </Html>
);

export default PasswordResetEmail;

const main = {
  backgroundColor: "#ffffff",
  fontFamily:
    '-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Oxygen-Sans,Ubuntu,Cantarell,"Helvetica Neue",sans-serif',
};

const container = {
  margin: "0 auto",
  padding: "20px 0 48px",
  maxWidth: "560px",
};

const logoContainer = {
  marginTop: "32px",
  textAlign: "center" as const,
};

const logo = {
  margin: "0 auto",
};

const h1 = {
  color: "#1a1a1a",
  fontSize: "24px",
  fontWeight: "600",
  lineHeight: "40px",
  margin: "0 0 20px",
  textAlign: "center" as const,
};

const heroText = {
  fontSize: "16px",
  lineHeight: "26px",
  margin: "0 0 10px",
  color: "#1a1a1a",
};

const text = {
  color: "#4a5568",
  fontSize: "14px",
  lineHeight: "24px",
  margin: "0 0 10px",
};

const buttonContainer = {
  padding: "27px 0 27px",
  textAlign: "center" as const,
};

const button = {
  backgroundColor: "#3b82f6",
  borderRadius: "6px",
  color: "#ffffff",
  fontSize: "16px",
  fontWeight: "600",
  textDecoration: "none",
  textAlign: "center" as const,
  display: "inline-block",
  padding: "12px 24px",
};

const footer = {
  borderTop: "1px solid #e2e8f0",
  marginTop: "32px",
  paddingTop: "24px",
};

const footerText = {
  color: "#718096",
  fontSize: "12px",
  lineHeight: "20px",
  margin: "0 0 8px",
  textAlign: "center" as const,
};

const footerLink = {
  color: "#3b82f6",
  textDecoration: "none",
};
