import os
from datetime import timedelta
from typing import Annotated, Any

from fastapi import APIRouter, Body, Depends, HTTPException
from fastapi.responses import HTMLResponse
from fastapi.security import OAuth2PasswordRequestForm
from google.auth.transport import requests
from google.oauth2 import id_token as google_id_token

from app import crud
from app.api.deps import CurrentUser, SessionDep, get_current_active_superuser
from app.constants.stripe_subscription_status import StripeSubscriptionStatus
from app.core import security
from app.core.config import settings
from app.core.logging import get_logger
from app.core.security import get_password_hash
from app.cruds.user import user as user_crud
from app.models.user import Message, NewPassword, Token, UserPublic
from app.schemas.user import UserCreate, UserRegister
from app.services.email import email_service
from app.utilities import generate_password_reset_token, verify_password_reset_token

router = APIRouter(tags=["Login"])
logger = get_logger("login_routes")

GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID")


@router.post("/login/access-token")
def login_access_token(
    session: SessionDep, form_data: Annotated[OAuth2PasswordRequestForm, Depends()]
) -> Token:
    """
    OAuth2 compatible token login, get an access token for future requests
    """
    user = crud.authenticate(
        session=session, email=form_data.username, password=form_data.password
    )
    if not user:
        raise HTTPException(status_code=400, detail="Incorrect email or password")
    elif not user.is_active:
        raise HTTPException(status_code=400, detail="Inactive user")
    access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    return Token(
        access_token=security.create_access_token(
            user.id,
            user.first_name,
            user.last_name,
            user.email,
            user.stripe_subscription_status,
            user.stripe_customer_id,
            user.stripe_subscription_status == StripeSubscriptionStatus.ACTIVE,
            [{"role": role.role} for role in user.roles],
            expires_delta=access_token_expires,
        )
    )


@router.post("/login/access-token/native", response_model=Token)
def login_access_token_native(
    session: SessionDep,
    credentials: dict = Body(
        ..., example={"email": "user@example.com", "password": "secret123"}
    ),
) -> Token:
    """
    Login with JSON body (mobile-friendly alternative to form login)
    """
    email = credentials.get("email")
    password = credentials.get("password")

    user = crud.authenticate(session=session, email=email, password=password)
    if not user:
        raise HTTPException(status_code=400, detail="Incorrect email or password")
    if not user.is_active:
        raise HTTPException(status_code=400, detail="Inactive user")

    access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = security.create_access_token(
        user.id,
        user.first_name,
        user.last_name,
        user.email,
        user.stripe_subscription_status,
        user.stripe_customer_id,
        user.stripe_subscription_status == StripeSubscriptionStatus.ACTIVE,
        [{"role": role.role} for role in user.roles],
        expires_delta=access_token_expires,
    )
    return Token(access_token=access_token)


@router.post("/login/test-token", response_model=UserPublic)
def test_token(current_user: CurrentUser) -> Any:
    """
    Test access token
    """
    return current_user


@router.post("/password-recovery/{email}")
def recover_password(email: str, session: SessionDep) -> Message:
    """
    Request password reset email
    """
    user = crud.get_user_by_email(session=session, email=email)
    if not user:
        raise HTTPException(
            status_code=404,
            detail="The user with this email does not exist in the system.",
        )

    token = generate_password_reset_token(email=email)
    email_data = email_service.generate_reset_password_email(
        email_to=user.email, email=email, token=token
    )

    try:
        email_service.send_email(
            to=user.email,
            subject=email_data.subject,
            html_content=email_data.html_content,
        )
        return Message(message="Password recovery email sent")
    except Exception as e:
        raise HTTPException(
            status_code=500, detail=f"Failed to send password recovery email: {str(e)}"
        )


@router.post("/reset-password/")
def reset_password(session: SessionDep, body: NewPassword) -> Message:
    """
    Reset password using token
    """
    email = verify_password_reset_token(token=body.token)
    if not email:
        raise HTTPException(status_code=400, detail="Invalid token")

    user = crud.get_user_by_email(session=session, email=email)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if not user.is_active:
        raise HTTPException(status_code=400, detail="Inactive user")

    user.hashed_password = get_password_hash(password=body.new_password)
    session.add(user)
    session.commit()
    return Message(message="Password updated successfully")


@router.post(
    "/password-recovery-html-content/{email}",
    dependencies=[Depends(get_current_active_superuser)],
    response_class=HTMLResponse,
)
def recover_password_html_content(email: str, session: SessionDep) -> Any:
    """
    Return HTML email content for testing password recovery
    """
    user = crud.get_user_by_email(session=session, email=email)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    token = generate_password_reset_token(email=email)
    email_data = email_service.generate_reset_password_email(
        email_to=user.email, email=email, token=token
    )

    return HTMLResponse(
        content=email_data.html_content, headers={"subject:": email_data.subject}
    )


@router.post("/login/google", response_model=Token)
def google_login(id_token: str, session: SessionDep):
    """
    Google Sign-In for mobile/web apps
    """
    try:
        user_info = google_id_token.verify_oauth2_token(
            id_token, requests.Request(), GOOGLE_CLIENT_ID, clock_skew_in_seconds=10
        )
        email = user_info.get("email")
        first_name = user_info.get("given_name")
        last_name = user_info.get("family_name")
        google_id = user_info.get("sub")

        user = crud.get_user_by_email(session=session, email=email)
        if not user:
            try:
                user_in = UserRegister(
                    email=email,
                    first_name=first_name or "",
                    last_name=last_name or "",
                    google_id=google_id,
                )
                user_create = UserCreate.model_validate(user_in)
                user = user_crud.create_with_role(session, user_create)

            except Exception as e:
                logger.error("User creation failed during Google login", error=str(e), email=email)
                raise HTTPException(
                    status_code=500, detail=f"Failed to create user account: {str(e)}"
                )

        try:
            access_token_expires = timedelta(
                minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES
            )
            access_token = security.create_access_token(
                user.id,
                user.first_name,
                user.last_name,
                user.email,
                user.stripe_subscription_status,
                user.stripe_customer_id,
                user.stripe_subscription_status == StripeSubscriptionStatus.ACTIVE,
                [{"role": role.role} for role in user.roles],
                expires_delta=access_token_expires,
            )
            return Token(access_token=access_token)
        except Exception as e:
            logger.error("Access token creation failed", error=str(e), user_id=user.id if 'user' in locals() else None)
            raise HTTPException(
                status_code=500, detail="Failed to generate access token"
            )

    except ValueError as e:
        logger.warning("Invalid Google token provided", error=str(e))
        raise HTTPException(status_code=400, detail=f"Invalid Google token: {str(e)}")
    except Exception as e:
        logger.error("Google login failed", error=str(e))
        raise HTTPException(status_code=500, detail=f"Login failed: {str(e)}")
