import { Heading, Preview, Text, Link, Img } from "@react-email/components";
import {
  EmailLayout,
  EmailHeader,
  EmailButton,
  EmailFooter,
  commonStyles,
} from "./components";
import { object } from "better-auth";

interface TaskReminderEmailProps {
  username: string;
  taskTitle: string;
  taskLink: string;
  dueDate: string;
}

export const TaskReminderEmail = ({
  username = "User",
  taskTitle = "Complete Project Report",
  taskLink,
  dueDate = "Nov 28, 2025",
}: TaskReminderEmailProps) => {
  return (
    <EmailLayout preview={`Reminder: Task "${taskTitle}" is due on ${dueDate}`}>
      <Preview>
        Reminder: Task "{taskTitle}" is due on {dueDate}
      </Preview>

      <div style={ollieContainer}>
        <Img
          src="https://www.qoollege.com/assets/lightbackground.png"
          alt="Ollie"
          width="80"
          height="80"
          style={ollieImage}
        />
      </div>
      <Heading style={commonStyles.h1}>Task Reminder</Heading>

      <Text style={commonStyles.text}>Hi {username},</Text>

      <Text style={commonStyles.text}>
        Ollie here! Just sending you a friendly reminder about your task{" "}
        <strong>"{taskTitle}"</strong>, which is due on{" "}
        <strong>{dueDate}</strong>.
      </Text>

      <div style={taskBoxStyle}>
        <Text style={taskTextStyle}>{taskTitle}</Text>
        <Text style={taskDueDateStyle}>Due: {dueDate}</Text>
      </div>

      <EmailButton href={taskLink}>View Task</EmailButton>

      <Text style={commonStyles.text}>
        Or copy and paste this URL into your browser:
      </Text>
      <Link href={taskLink} style={linkStyle}>
        {taskLink}
      </Link>

      <Text style={commonStyles.textSmall}>
        You're receiving this because this task is assigned to you.
      </Text>

      <Text style={noReplyStyle}>
        This is an automated message from Ollie. Please do not reply to this
        email.
      </Text>

      <EmailFooter />
    </EmailLayout>
  );
};

export default TaskReminderEmail;

const linkStyle = {
  ...commonStyles.link,
  fontSize: "14px",
  wordBreak: "break-all" as const,
  padding: `0 40px`,
  display: "block",
  margin: "8px 0",
};

const taskBoxStyle = {
  backgroundColor: "#fef3c7",
  borderLeft: "4px solid #f59e0b",
  padding: "16px 20px",
  margin: "20px 40px",
  borderRadius: "4px",
};

const taskTextStyle = {
  ...commonStyles.text,
  fontWeight: "bold" as const,
  color: "#b45309",
  margin: "0 0 4px 0",
};

const taskDueDateStyle = {
  ...commonStyles.text,
  fontStyle: "italic" as const,
  color: "#78350f",
  margin: 0,
};

const noReplyStyle = {
  ...commonStyles.textSmall,
  color: "#6b7280",
  fontStyle: "italic" as const,
  textAlign: "center" as const,
  margin: "16px 40px 0 40px",
  padding: "12px",
  backgroundColor: "#f9fafb",
  borderRadius: "4px",
};

const ollieContainer = {
  textAlign: "center" as const,
  margin: "0 auto 20px auto",
};

const ollieImage = {
  margin: "0 auto",
  objectFit: "contain" as const,
};
