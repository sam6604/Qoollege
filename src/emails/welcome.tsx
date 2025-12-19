import { Heading, Link, Img, Preview, Text } from "@react-email/components";
import {
  EmailLayout,
  EmailHeader,
  EmailButton,
  EmailFooter,
  InfoBox,
  BulletList,
  commonStyles,
} from "./components";
import { env } from "@/env";

interface WelcomeEmailProps {
  userFirstname?: string;
}

const baseUrl = env.NEXT_PUBLIC_PORTAL_URL || "http://localhost:3000";
// Add to environment variables
const WELCOME_VIDEO_URL = env.WELCOME_VIDEO_URL || "https://www.youtube.com/watch?v=fp5ndqN0lwg";

export const WelcomeEmail = ({
  userFirstname = "there",
}: WelcomeEmailProps) => (
  <EmailLayout preview="Welcome to Qoollege - Your College Journey Starts Here!">
    <Preview>Welcome to Qoollege - Your College Journey Starts Here!</Preview>

    <EmailHeader logoWidth={120} logoHeight={36} />

    <Heading style={commonStyles.h1}>🎓 Welcome to Qoollege!</Heading>

    <Text style={commonStyles.text}>Hi {userFirstname},</Text>

    <Text style={commonStyles.text}>
      We're thrilled to have you join Qoollege! You've just taken an important
      step toward your college journey. Our platform is designed to help you
      navigate the college application process with confidence and ease.
    </Text>

    <InfoBox title="What you can do with Qoollege:">
      <BulletList
        items={[
          "Explore thousands of colleges and find your perfect match",
          "Get personalized college recommendations based on your profile",
          "Track your SAT/ACT practice and monitor your progress",
          "Manage your application tasks with our smart taskboard",
          "Craft compelling essays with AI-powered Essay Genie",
          "Set your preferences and find colleges that align with your goals",
        ]}
      />
    </InfoBox>

    <Text style={commonStyles.text}>
      To get the most out of Qoollege, we recommend starting by:
    </Text>

    <Text
      style={{ ...commonStyles.text, marginTop: "8px", marginBottom: "8px" }}
    >
      <strong>1.</strong> Complete your profile with your academic information
      <br />
      <strong>2.</strong> Set your college preferences
      <br />
      <strong>3.</strong> Explore personalized recommendations
    </Text>

    <EmailButton href={`${baseUrl}/`}>Get Started Now</EmailButton>

    <Text style={commonStyles.text}>
      If you have any questions or need assistance, our support team is here to
      help. Simply reply to this email, and we'll get back to you as soon as
      possible.
    </Text>

    <Text style={commonStyles.text}>
      We're excited to be part of your college journey!
    </Text>

    <Text style={{ ...commonStyles.text, marginTop: "24px" }}>
      Best regards,
      <br />
      <strong>The Qoollege Team</strong>
    </Text>
    <Text style={{ ...commonStyles.text, marginTop: "32px", marginBottom: "16px" }}>
      Check out our introduction video to get started:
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

    <EmailFooter customText="Need help? Reply to this email and our support team will assist you." />
  </EmailLayout>
);

export default WelcomeEmail;
