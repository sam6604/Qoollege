import logging
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import resend
from jinja2 import Template

from app.core.config import settings

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


@dataclass
class EmailData:
    html_content: str
    subject: str


class EmailService:
    def __init__(self):
        assert settings.emails_enabled, "no provided configuration for email variables"

        resend.api_key = settings.RESEND_API_KEY

    def send_email(self, *, to: str, subject: str, html_content: str):
        """
        Send email using Resend
        """
        try:
            response = resend.Emails.send(
                {
                    "from": settings.EMAILS_FROM_EMAIL,
                    "to": to,
                    "subject": subject,
                    "html": html_content,
                }
            )
            return response
        except resend.exceptions.ResendError as e:
            logger.error(f"Resend API error: {e}", exc_info=True)
            raise Exception(f"Email service error: {e}") from e
        except Exception as e:
            logger.error(f"Unexpected email error: {e}", exc_info=True)
            raise Exception(f"Failed to send email: {e}") from e

    def render_email_template(
        self, *, template_name: str, context: dict[str, Any]
    ) -> str:
        template_str = (
            Path(__file__).parent / "email-templates" / "build" / template_name
        ).read_text()
        html_content = Template(template_str).render(context)
        return html_content

    def generate_test_email(self, email_to: str) -> EmailData:
        project_name = settings.PROJECT_NAME
        subject = f"{project_name} - Test email"
        html_content = self.render_email_template(
            template_name="test_email.html",
            context={"project_name": settings.PROJECT_NAME, "email": email_to},
        )
        return EmailData(html_content=html_content, subject=subject)

    def generate_reset_password_email(
        self, email_to: str, email: str, token: str
    ) -> EmailData:
        project_name = settings.PROJECT_NAME
        subject = f"{project_name} - Password recovery for user {email}"
        link = f"{settings.FRONTEND_HOST}/reset-password?token={token}"
        html_content = self.render_email_template(
            template_name="reset_password.html",
            context={
                "project_name": settings.PROJECT_NAME,
                "username": email,
                "email": email_to,
                "valid_hours": settings.EMAIL_RESET_TOKEN_EXPIRE_HOURS,
                "link": link,
            },
        )
        return EmailData(html_content=html_content, subject=subject)

    def generate_new_account_email(
        self, email_to: str, username: str, password: str
    ) -> EmailData:
        project_name = settings.PROJECT_NAME
        subject = f"{project_name} - New account for user {username}"
        html_content = self.render_email_template(
            template_name="new_account.html",
            context={
                "project_name": settings.PROJECT_NAME,
                "username": username,
                "password": "*********",  # Hide password in email
                "email": email_to,
                "link": settings.FRONTEND_HOST,
            },
        )
        return EmailData(html_content=html_content, subject=subject)


email_service = EmailService()
