// template for the survey email
import { Heading, Preview, Text } from "@react-email/components";
import {
  EmailLayout,
  EmailHeader,
  EmailButton,
  EmailFooter,
  commonStyles,
} from "./components";

interface SurveyEmailProps {
  userFirstname?: string;
  surveyUrl: string;
}

export const SurveyEmail = ({
  userFirstname = "there",
  surveyUrl,
}: SurveyEmailProps) => (
  <EmailLayout preview="We'd love to hear your feedback!">
    <Preview>We'd love to hear your feedback!</Preview>

    <EmailHeader logoWidth={120} logoHeight={36} />

    <Heading style={commonStyles.h1}>Share Your Feedback</Heading>

    <Text style={commonStyles.text}>Hi {userFirstname},</Text>

    <Text style={commonStyles.text}>
      We hope you're enjoying your experience with Qoollege! Your feedback helps
      us improve and make the platform even better for students like you.
    </Text>

    <Text style={commonStyles.text}>
      We'd love to hear about your experience. It only takes a few minutes:
    </Text>

    <EmailButton href={surveyUrl}>Take the Survey</EmailButton>

    <Text style={commonStyles.text}>
      Your responses are completely anonymous and will help us understand how we
      can serve you better.
    </Text>

    <Text style={commonStyles.text}>
      Thank you for being part of the Qoollege community!
    </Text>

    <EmailFooter />
  </EmailLayout>
);

export default SurveyEmail;