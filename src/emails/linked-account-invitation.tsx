import { Heading, Preview, Text, Link } from "@react-email/components";
import {
  EmailLayout,
  EmailHeader,
  EmailButton,
  EmailFooter,
  BulletList,
  commonStyles,
} from "./components";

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
