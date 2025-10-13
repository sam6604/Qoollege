import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Preview,
  Section,
  Text,
} from "@react-email/components";
import * as React from "react";

interface LinkedAccountLoginInvitationEmailProps {
  inviterName: string;
  inviteeName: string;
  loginLink: string;
}

export const LinkedAccountLoginInvitationEmail = ({
  inviterName,
  inviteeName,
  loginLink,
}: LinkedAccountLoginInvitationEmailProps) => {
  return (
    <Html>
      <Head />
      <Preview>
        {inviterName} invited you to view their college application progress
      </Preview>
      <Body style={main}>
        <Container style={container}>
          <Heading style={h1}>🎓 You've Been Given Access!</Heading>
          <Text style={text}>Hi {inviteeName},</Text>
          <Text style={text}>
            <strong>{inviterName}</strong> has invited you to view their college
            application progress on Qoollege. Since you already have an account,
            you can log in to start viewing their information right away!
          </Text>

          <Section style={infoBox}>
            <Text style={infoText}>
              <strong>What you'll have access to:</strong>
            </Text>
            <Text style={bulletText}>• College recommendations</Text>
            <Text style={bulletText}>• Test prep progress</Text>
            <Text style={bulletText}>• Application tasks</Text>
            <Text style={bulletText}>• Preference settings</Text>
          </Section>

          <Section style={buttonContainer}>
            <Button style={button} href={loginLink}>
              Log In to View
            </Button>
          </Section>

          <Text style={text}>
            Once logged in, you'll be able to switch between viewing your own
            account and {inviterName}'s progress using the account switcher in
            the sidebar.
          </Text>

          <Hr style={hr} />

          <Text style={footer}>
            This access is read-only - you can view progress but cannot make
            changes to their account.
          </Text>
          <Text style={footer}>
            If you have any questions, please contact our support team.
          </Text>
        </Container>
      </Body>
    </Html>
  );
};

export default LinkedAccountLoginInvitationEmail;

const main = {
  backgroundColor: "#f6f9fc",
  fontFamily:
    '-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Ubuntu,sans-serif',
};

const container = {
  backgroundColor: "#ffffff",
  margin: "0 auto",
  padding: "20px 0 48px",
  marginBottom: "64px",
};

const h1 = {
  color: "#333",
  fontSize: "24px",
  fontWeight: "bold",
  margin: "40px 0",
  padding: "0",
  textAlign: "center" as const,
};

const text = {
  color: "#333",
  fontSize: "16px",
  lineHeight: "26px",
  margin: "16px 0",
  padding: "0 40px",
};

const infoBox = {
  backgroundColor: "#f8f9fa",
  borderLeft: "4px solid #4f46e5",
  margin: "24px 40px",
  padding: "16px",
  borderRadius: "4px",
};

const infoText = {
  color: "#333",
  fontSize: "15px",
  margin: "0 0 12px 0",
};

const bulletText = {
  color: "#666",
  fontSize: "14px",
  lineHeight: "20px",
  margin: "4px 0",
};

const buttonContainer = {
  textAlign: "center" as const,
  margin: "32px 0",
};

const button = {
  backgroundColor: "#4f46e5",
  borderRadius: "5px",
  color: "#fff",
  fontSize: "16px",
  fontWeight: "bold",
  textDecoration: "none",
  textAlign: "center" as const,
  display: "inline-block",
  padding: "14px 40px",
};

const hr = {
  borderColor: "#e6ebf1",
  margin: "32px 0",
  marginLeft: "40px",
  marginRight: "40px",
};

const footer = {
  color: "#8898aa",
  fontSize: "12px",
  lineHeight: "16px",
  padding: "0 40px",
  margin: "8px 0",
};
