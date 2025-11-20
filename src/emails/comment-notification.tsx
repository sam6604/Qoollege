import { Heading, Preview, Text, Link } from "@react-email/components";
import {
  EmailLayout,
  EmailHeader,
  EmailButton,
  EmailFooter,
  commonStyles,
} from "./components";

interface CommentNotificationEmailProps {
  mentionedUserName: string;
  commenterName: string;
  universityName: string;
  commentText: string;
  commentLink: string;
}

export const CommentNotificationEmail = ({
  mentionedUserName = "User",
  commenterName = "Colleague",
  universityName = "University",
  commentText = "Great point about the program!",
  commentLink = "https://qoollege.com/admin/universities/123",
}: CommentNotificationEmailProps) => {
  return (
    <EmailLayout
      preview={`${commenterName} mentioned you in a comment on ${universityName}`}
    >
      <Preview>
        {commenterName} mentioned you in a comment on {universityName}
      </Preview>

      <EmailHeader />

      <Heading style={commonStyles.h1}>
        You've Been Mentioned in a Comment
      </Heading>

      <Text style={commonStyles.text}>Hi {mentionedUserName},</Text>

      <Text style={commonStyles.text}>
        <strong>{commenterName}</strong> mentioned you in a comment on{" "}
        <strong>{universityName}</strong>:
      </Text>

      <div style={commentBoxStyle}>
        <Text style={commentTextStyle}>"{commentText}"</Text>
      </div>

      <EmailButton href={commentLink}>View Comment</EmailButton>

      <Text style={commonStyles.text}>
        Or copy and paste this URL into your browser:
      </Text>
      <Link href={commentLink} style={linkStyle}>
        {commentLink}
      </Link>

      <Text style={commonStyles.textSmall}>
        You're receiving this because you were mentioned in a university
        comment. To manage your notification preferences, visit your account
        settings.
      </Text>

      <EmailFooter />
    </EmailLayout>
  );
};

export default CommentNotificationEmail;

const linkStyle = {
  ...commonStyles.link,
  fontSize: "14px",
  wordBreak: "break-all" as const,
  padding: `0 40px`,
  display: "block",
  margin: "8px 0",
};

const commentBoxStyle = {
  backgroundColor: "#f3f4f6",
  borderLeft: "4px solid #3b82f6",
  padding: "16px 20px",
  margin: "20px 40px",
  borderRadius: "4px",
};

const commentTextStyle = {
  ...commonStyles.text,
  fontStyle: "italic" as const,
  color: "#374151",
  margin: "0",
};
