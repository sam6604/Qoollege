import json
import logging
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

import jwt
from jinja2 import Template
from jwt.exceptions import InvalidTokenError

from app.core import security
from app.core.config import settings

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


@dataclass
class EmailData:
    html_content: str
    subject: str


def render_email_template(*, template_name: str, context: dict[str, Any]) -> str:
    template_str = (
        Path(__file__).parent / "email-templates" / "build" / template_name
    ).read_text()
    html_content = Template(template_str).render(context)
    return html_content


def generate_accepted_email(
    email_to: str,
    username: str | None,
) -> EmailData:
    project_name = settings.PROJECT_NAME
    subject = f"{project_name} - Progress Tracking Invitation Accepted"
    html_content = render_email_template(
        template_name="invitation_accepted.html",
        context={
            "project_name": project_name,
            "sender_name": username,
            "recipient_name": email_to,
            "acceptance_date": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
            "current_year": datetime.now().year,
        },
    )
    return EmailData(html_content=html_content, subject=subject)


def generate_invitation_email(
    email_to: str, username: str | None, token: str, is_parent: bool
) -> EmailData:
    project_name = settings.PROJECT_NAME
    subject = (
        f"{project_name} - Invitation to join as {'parent' if is_parent else 'child'}"
    )
    link = f"{settings.FRONTEND_HOST}/accept-invitation?token={token}"
    html_content = render_email_template(
        template_name="invitation_notification_template.html",
        context={
            "project_name": project_name,
            "sender_name": username,
            "relationship": "parent" if is_parent else "child",
            "recipent": email_to,
            "is_parent": is_parent,
            "event_date": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
            "link": link,
            "current_year": datetime.now().year,
        },
    )
    return EmailData(html_content=html_content, subject=subject)


def generate_test_email(email_to: str) -> EmailData:
    project_name = settings.PROJECT_NAME
    subject = f"{project_name} - Test email"
    html_content = render_email_template(
        template_name="test_email.html",
        context={"project_name": settings.PROJECT_NAME, "email": email_to},
    )
    return EmailData(html_content=html_content, subject=subject)


def generate_reset_password_email(email_to: str, email: str, token: str) -> EmailData:
    project_name = settings.PROJECT_NAME
    subject = f"{project_name} - Password recovery for user {email}"
    link = f"{settings.FRONTEND_HOST}/reset-password?token={token}"
    html_content = render_email_template(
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
    email_to: str, username: str, password: str | None
) -> EmailData:
    project_name = settings.PROJECT_NAME
    subject = f"{project_name} - New account for user {username}"
    html_content = render_email_template(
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


def generate_password_reset_token(email: str) -> str:
    delta = timedelta(hours=settings.EMAIL_RESET_TOKEN_EXPIRE_HOURS)
    now = datetime.now(timezone.utc)
    expires = now + delta
    exp = expires.timestamp()
    encoded_jwt = jwt.encode(
        {"exp": exp, "nbf": now, "sub": email},
        settings.SECRET_KEY,
        algorithm=security.ALGORITHM,
    )
    return encoded_jwt


def verify_password_reset_token(token: str) -> str | None:
    try:
        decoded_token = jwt.decode(
            token, settings.SECRET_KEY, algorithms=[security.ALGORITHM]
        )
        return str(decoded_token["sub"])
    except InvalidTokenError:
        return None


def get_themes():
    with open("app/data/themes.json") as f:
        themes = json.load(f)
    return themes


def get_cip_themes():
    with open("app/data/cip_theme.json") as f:
        themes = json.load(f)
    return themes
