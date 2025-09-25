// Nodemailer implementation (commented out for future use)
// import nodemailer from "nodemailer";

import { Resend } from "resend";
import { render } from "@react-email/render";
import { ReactElement } from "react";
import { tryCatch } from "@/lib/try-catch";
import { env } from "@/env";

/**
 * Email service using Resend
 *
 * Required environment variables:
 * - RESEND_API_KEY: Your Resend API key
 */

// Initialize Resend client
const resend = new Resend(env.RESEND_API_KEY);

// Nodemailer SMTP configuration (commented out for future use)
// const transporter = nodemailer.createTransport({
//   host: "smtp-relay.brevo.com",
//   port: 587,
//   secure: false, // true for 465, false for other ports
//   auth: {
//     user: env.SMTP_MAIL,
//     pass: env.SMTP_PASS,
//   },
// });

interface SendEmailOptions {
  to: string;
  subject: string;
  template: ReactElement;
  from?: string;
}

export async function sendEmail({
  to,
  subject,
  template,
  from = "Qoollege <noreply@qoollege.com>",
}: SendEmailOptions) {
  const result = await tryCatch(
    (async () => {
      // Render the React component to HTML
      const html = await render(template);

      // Send email using Resend
      const response = await resend.emails.send({
        from: from,
        to: to,
        subject: subject,
        html: html,
      });

      return response;
    })()
  );

  if (result.error) {
    console.error("Error sending email:", result.error);
    throw new Error(`Email sending failed: ${result.error.message}`);
  }

  console.log("Message sent with ID: %s", result.data.data?.id);
  return result.data;
}

// Verify Resend configuration
export async function verifyEmailConfig() {
  const result = await tryCatch(
    (async () => {
      // Test the Resend configuration by attempting to get domains
      // This is a simple way to verify the API key is valid
      const domains = await resend.domains.list();
      return domains;
    })()
  );

  if (result.error) {
    console.error("Resend API configuration error:", result.error);
    return false;
  }

  console.log("Resend API is ready to send emails");
  return true;
}

// Nodemailer verify function (commented out for future use)
// export async function verifyEmailConfig() {
//   const result = await tryCatch(transporter.verify());
//
//   if (result.error) {
//     console.error("SMTP server configuration error:", result.error);
//     return false;
//   }
//
//   console.log("SMTP server is ready to take our messages");
//   return true;
// }
