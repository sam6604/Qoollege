import { Heading, Img, Link, Preview, Text } from "@react-email/components";
import {
  EmailLayout,
  EmailHeader,
  EmailButton,
  EmailFooter,
  InfoBox,
  BulletList,
  commonStyles,
} from "./components";
import { WELCOME_VIDEO_URL } from "@/constants/email-config";
import { env } from "@/env";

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
  const baseUrl = env.NEXT_PUBLIC_PORTAL_URL || "http://localhost:3000";

  return (
    <EmailLayout
      preview={`${inviterName} invited you to view their qoollege account`}
    >
      <Preview>
        {inviterName} invited you to view their qoollege account
      </Preview>

      <EmailHeader />

      <Heading style={commonStyles.h1}>🎓 You've Been Given Access!</Heading>

      <Text style={commonStyles.text}>Hi {inviteeName},</Text>

      <Text style={commonStyles.text}>
        <strong>{inviterName}</strong> has invited you to view their qoollege
        account on Qoollege. Since you already have an account, you can log in
        to start viewing their information right away!
      </Text>

      <InfoBox title="What you'll have access to:">
        <BulletList
          items={[
            "Qoollege recommendations",
            "Test prep progress",
            "Application tasks",
            "Preference settings",
          ]}
        />
      </InfoBox>

      <EmailButton href={loginLink}>Log In to View</EmailButton>

      <Text style={commonStyles.text}>
        Once logged in, you'll be able to switch between viewing your own
        account and {inviterName}'s progress using the account switcher in the
        sidebar.
      </Text>

      <Text style={{ ...commonStyles.text, marginTop: "32px", marginBottom: "16px" }}>
      Here's a quick overview of Qoollege
    </Text>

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
      <EmailFooter customText="This access is read-only - you can view progress but cannot make changes to their account. If you have any questions, please contact our support team." />
    </EmailLayout>
  );
};

export default LinkedAccountLoginInvitationEmail;
