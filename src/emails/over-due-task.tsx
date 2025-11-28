import { Heading, Preview, Text, Link } from "@react-email/components";
import {
  EmailLayout,
  EmailHeader,
  EmailButton,
  EmailFooter,
  commonStyles,
} from "./components";

interface OverdueTaskEmailProps {
  username: string;
  taskTitle: string;
  taskLink: string;
  dueDate: string;
}

export const OverdueTaskEmail = ({
  username = "User",
  taskTitle = "Submit Project Report",
  taskLink,
  dueDate = "Nov 28, 2025",
}: OverdueTaskEmailProps) => {
  return (
    <EmailLayout preview={`Overdue Task: ${taskTitle}`}>
      <Preview>Task "{taskTitle}" is overdue</Preview>

      <EmailHeader />

      <Heading style={commonStyles.h1}>Task Overdue</Heading>

      <Text style={commonStyles.text}>Hi {username},</Text>

      <Text style={commonStyles.text}>
        The task <strong>"{taskTitle}"</strong> assigned to you is now
        <strong> overdue</strong>. It was due on <strong>{dueDate}</strong>.
      </Text>

      <div style={overdueBoxStyle}>
        <Text style={overdueTitleStyle}>{taskTitle}</Text>
        <Text style={overdueDateStyle}>Due: {dueDate}</Text>
      </div>

      <EmailButton href={taskLink}>View Task</EmailButton>

      <Text style={commonStyles.text}>
        Or copy and paste this URL into your browser:
      </Text>
      <Link href={taskLink} style={linkStyle}>
        {taskLink}
      </Link>

      <Text style={commonStyles.textSmall}>
        You're receiving this because this task is assigned to you and is now
        overdue.
      </Text>

      <EmailFooter />
    </EmailLayout>
  );
};

export default OverdueTaskEmail;

const linkStyle = {
  ...commonStyles.link,
  fontSize: "14px",
  wordBreak: "break-all" as const,
  padding: `0 40px`,
  display: "block",
  margin: "8px 0",
};

const overdueBoxStyle = {
  backgroundColor: "#fee2e2",
  borderLeft: "4px solid #dc2626",
  padding: "16px 20px",
  margin: "20px 40px",
  borderRadius: "4px",
};

const overdueTitleStyle = {
  ...commonStyles.text,
  fontWeight: "bold" as const,
  color: "#b91c1c",
  margin: "0 0 4px 0",
};

const overdueDateStyle = {
  ...commonStyles.text,
  fontStyle: "italic" as const,
  color: "#7f1d1d",
  margin: 0,
};
