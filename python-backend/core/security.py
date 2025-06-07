from datetime import datetime, timedelta, timezone
from typing import Any, Optional

import jwt
from jose import JWTError  # TODO: Find jwt alternative, update pyprojects.toml
from passlib.context import CryptContext

from app.core.config import settings

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

ALGORITHM = "HS256"

def create_access_token(subject: str | Any,
                        first_name: str,
                        last_name: str,
                        email: str,
                        stripe_subscription_status: str,
                        stripe_customer_id: str,
                        is_active: bool,
                        roles: list[str],
                        expires_delta: timedelta
                        ) -> str:
    
    expire = datetime.now(timezone.utc) + expires_delta

    to_encode = {
        "exp": expire,
        "sub": str(subject),
        "first_name": first_name,
        "last_name": last_name,
        "email": email,
        "stripe_subscription_status": stripe_subscription_status,
        "stripe_customer_id": stripe_customer_id,
        "is_active": is_active,
        "roles": roles,
    }

    encoded_jwt = jwt.encode(
        to_encode, settings.SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)

def get_password_hash(password: str) -> str:
    return pwd_context.hash(password)

def verify_token(token: str) -> Optional[dict]:
    try:
        payload = jwt.decode(token, settings.secret_key, algorithms=[settings.algorithm])
        return payload
    except JWTError:
        return None
