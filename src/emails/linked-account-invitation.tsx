import { Heading, Preview, Text, Link, Img } from "@react-email/components";
import {
  EmailLayout,
  EmailHeader,
  EmailButton,
  EmailFooter,
  BulletList,
  commonStyles,
} from "./components";
import { env } from "@/env";
import { WELCOME_VIDEO_URL } from "@/constants/email-config";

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
  const baseUrl = env.NEXT_PUBLIC_PORTAL_URL || "http://localhost:3000";

  return (
    <EmailLayout
      preview={`${inviterName} has invited you to access their Qoollege account`}
    >
      <Preview>
        {inviterName} has invited you to access their Qoollege account
      </Preview>

      <EmailHeader />

      <Heading style={commonStyles.h1}>
        You've Been Invited to Qoollege!
      </Heading>

      <Text style={commonStyles.text}>Hi {inviteeName},</Text>

      <Text style={commonStyles.text}>
        <strong>{inviterName}</strong> has invited you to access their Qoollege
        account with read-only permissions. You'll be able to view their:
      </Text>

      <BulletList
        icon="✓"
        items={[
          "Test preparation dashboard and results",
          "College recommendations",
          "Taskboard and activities",
          "Preferences and profile",
        ]}
      />

      <EmailButton href={invitationLink}>Accept Invitation</EmailButton>

      <Text style={commonStyles.text}>
        Or copy and paste this URL into your browser:
      </Text>
      <Link href={invitationLink} style={linkStyle}>
        {invitationLink}
      </Link>

      <Text style={commonStyles.textSmall}>
        This invitation will expire in 7 days. If you have any questions, please
        contact {inviterName} directly.
      </Text>

      <Text style={{ ...commonStyles.text, marginTop: "32px", marginBottom: "16px" }}>
      Here's a quick overview of Qoollege    </Text>

    <div style={{ textAlign: 'center', marginBottom: '24px' }}>
      <Link
        href={WELCOME_VIDEO_URL}
        target="_blank"
        rel="noopener noreferrer"
        style={{ display: 'inline-block' }}
      >
        <Img
          src={`${baseUrl}/welcome-email-thumbnail.png`}
          alt="Watch Qoollege introduction video"
          width={560}
          style={{
            display: 'block',
            borderRadius: '8px',
            maxWidth: '100%',
            width: '100%',
            height: 'auto',
          }}
        />
      </Link>
    </div>

    <Text style={{ ...commonStyles.text, textAlign: "center" }}>
      <Link
        href={WELCOME_VIDEO_URL}
        target="_blank"
        rel="noopener noreferrer"
        style={{
          color: "emailTheme.colors.primary",
          fontWeight: 600,
          textDecoration: "underline",
        }}
      >
        Watch our introduction video on YouTube
      </Link>
    </Text>

      <EmailFooter />
    </EmailLayout>
  );
};

export default LinkedAccountInvitationEmail;

const linkStyle = {
  ...commonStyles.link,
  fontSize: "14px",
  wordBreak: "break-all" as const,
  padding: `0 40px`,
  display: "block",
  margin: "8px 0",
};
