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

interface LinkedAccountInvitationEmailProps {
  inviterName: string;
  inviteeName: string;
  invitationLink: string;
}

export const LinkedAccountInvitationEmail = ({
  inviterName = "Student",
  inviteeName = "Parent",
  invitationLink = "https://qoollege.com/sign-up/invited?token=...",
}: LinkedAccountInvitationEmailProps) => {
  return (
    <Html>
      <Head />
      <Preview>
        {inviterName} has invited you to access their Qoollege account
      </Preview>
      <Body style={main}>
        <Container style={container}>
          <Section style={logoSection}>
            <Img
              src="https://qoollege.com/qoollege.png"
              width="150"
              height="39"
              alt="Qoollege"
              style={logo}
            />
          </Section>

          <Heading style={h1}>You've Been Invited to Qoollege!</Heading>

          <Text style={text}>Hi {inviteeName},</Text>

          <Text style={text}>
            <strong>{inviterName}</strong> has invited you to access their
            Qoollege account with read-only permissions. You'll be able to view
            their:
          </Text>

          <Section style={featureList}>
            <Text style={featureItem}>
              ✓ Test preparation dashboard and results
            </Text>
            <Text style={featureItem}>✓ College recommendations</Text>
            <Text style={featureItem}>✓ Taskboard and activities</Text>
            <Text style={featureItem}>✓ Preferences and profile</Text>
          </Section>

          <Section style={buttonContainer}>
            <Button style={button} href={invitationLink}>
              Accept Invitation
            </Button>
          </Section>

          <Text style={text}>
            Or copy and paste this URL into your browser:
          </Text>
          <Link href={invitationLink} style={link}>
            {invitationLink}
          </Link>

          <Text style={notice}>
            This invitation will expire in 7 days. If you have any questions,
            please contact {inviterName} directly.
          </Text>

          <Text style={footer}>
            © 2024 Qoollege. All rights reserved.
            <br />
            Empowering students on their college journey.
          </Text>
        </Container>
      </Body>
    </Html>
  );
};

export default LinkedAccountInvitationEmail;

// Styles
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
  borderRadius: "8px",
  maxWidth: "600px",
};

const logoSection = {
  padding: "32px 40px",
  textAlign: "center" as const,
};

const logo = {
  margin: "0 auto",
};

const h1 = {
  color: "#1f2937",
  fontSize: "28px",
  fontWeight: "bold",
  margin: "40px 0 20px",
  padding: "0 40px",
  textAlign: "center" as const,
};

const text = {
  color: "#374151",
  fontSize: "16px",
  lineHeight: "24px",
  margin: "16px 0",
  padding: "0 40px",
};

const featureList = {
  padding: "0 40px",
  margin: "24px 0",
};

const featureItem = {
  color: "#374151",
  fontSize: "15px",
  lineHeight: "28px",
  margin: "4px 0",
};

const buttonContainer = {
  padding: "27px 40px",
  textAlign: "center" as const,
};

const button = {
  backgroundColor: "#3b82f6",
  borderRadius: "6px",
  color: "#fff",
  fontSize: "16px",
  fontWeight: "600",
  textDecoration: "none",
  textAlign: "center" as const,
  display: "block",
  padding: "12px 24px",
};

const link = {
  color: "#3b82f6",
  fontSize: "14px",
  textDecoration: "underline",
  wordBreak: "break-all" as const,
  padding: "0 40px",
  display: "block",
};

const notice = {
  color: "#6b7280",
  fontSize: "14px",
  lineHeight: "20px",
  margin: "32px 0 16px",
  padding: "0 40px",
};

const footer = {
  color: "#9ca3af",
  fontSize: "12px",
  lineHeight: "16px",
  margin: "32px 0 0",
  padding: "0 40px",
  textAlign: "center" as const,
};
