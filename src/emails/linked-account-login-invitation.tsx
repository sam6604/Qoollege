import { Heading, Preview, Text } from "@react-email/components";
import {
  EmailLayout,
  EmailHeader,
  EmailButton,
  EmailFooter,
  InfoBox,
  BulletList,
  commonStyles,
} from "./components";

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

      <EmailFooter customText="This access is read-only - you can view progress but cannot make changes to their account. If you have any questions, please contact our support team." />
    </EmailLayout>
  );
};

export default LinkedAccountLoginInvitationEmail;
