import { Heading, Preview, Text } from "@react-email/components";
import {
  EmailLayout,
  EmailHeader,
  EmailButton,
  EmailFooter,
  InfoBox,
  commonStyles,
} from "./components";
import { env } from "@/env";

interface PasswordResetEmailProps {
  userFirstname?: string;
  resetPasswordUrl: string;
}

const baseUrl = env.NEXT_PUBLIC_PORTAL_URL || "http://localhost:3000";

export const PasswordResetEmail = ({
  userFirstname = "there",
  resetPasswordUrl,
}: PasswordResetEmailProps) => (
  <EmailLayout preview="Reset your Qoollege password">
    <Preview>Reset your Qoollege password</Preview>

    <EmailHeader logoWidth={120} logoHeight={36} />

    <Heading style={commonStyles.h1}>Reset your password</Heading>

    <Text style={commonStyles.text}>Hi {userFirstname},</Text>

    <Text style={commonStyles.text}>
      Someone recently requested a password change for your Qoollege account. If
      this was you, you can set a new password here:
    </Text>

    <EmailButton href={resetPasswordUrl}>Reset Password</EmailButton>

    <Text style={commonStyles.text}>
      If you don't want to change your password or didn't request this, just
      ignore and delete this message.
    </Text>

    <InfoBox variant="warning">
      <Text style={warningText}>
        To keep your account secure, please don't forward this email to anyone.
        This password reset link will expire in 24 hours for security reasons.
      </Text>
    </InfoBox>

    <EmailFooter />
  </EmailLayout>
);

export default PasswordResetEmail;

const warningText = {
  fontSize: "14px",
  lineHeight: "20px",
  margin: "0",
};
