from collections.abc import Generator
from typing import Annotated

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jwt.exceptions import InvalidTokenError
from pydantic import ValidationError
from sqlmodel import Session

from app.constants.user_role import UserRole
from app.core import security
from app.core.config import settings
from app.core.db import engine
from app.cruds.user import user as crud_user
from app.models.user import TokenPayload, User

reusable_oauth2 = OAuth2PasswordBearer(
    tokenUrl=f"{settings.API_V1_STR}/login/access-token"
)


def get_db() -> Generator[Session, None, None]:
    with Session(engine) as session:
        yield session


SessionDep = Annotated[Session, Depends(get_db)]
TokenDep = Annotated[str, Depends(reusable_oauth2)]


def get_current_user(session: SessionDep, token: TokenDep) -> User:
    try:
        payload = jwt.decode(
            token, settings.SECRET_KEY, algorithms=[security.ALGORITHM]
        )
        token_data = TokenPayload(**payload)
    except (InvalidTokenError, ValidationError):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Could not validate credentials",
        )
    user = session.get(User, token_data.sub)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if not user.is_active:
        raise HTTPException(status_code=400, detail="Inactive user")
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]


def get_current_active_superuser(current_user: CurrentUser) -> User:
    if UserRole.SUPERUSER not in [role.role for role in current_user.roles]:
        raise HTTPException(
            status_code=403, detail="The user doesn't have enough privileges"
        )
    return current_user


def staff_or_superuser(current_user: CurrentUser) -> User:
    accepted_roles = [UserRole.STAFF, UserRole.SUPERUSER]
    if any(
        role in accepted_roles for role in [role.role for role in current_user.roles]
    ):
        return current_user
    else:
        raise HTTPException(
            status_code=403, detail="The user doesn't have enough privileges"
        )


async def get_current_active_user(
    current_user: User = Depends(get_current_user),
) -> User:
    if not crud_user.is_active(current_user):
        raise HTTPException(status_code=400, detail="Inactive user")
    return current_user


async def get_current_staff_user(
    current_user: User = Depends(get_current_active_user), db: Session = Depends(get_db)
) -> User:
    if not crud_user.has_role(db, current_user, UserRole.STAFF):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Staff role required"
        )
    return current_user


async def get_current_counselor_user(
    current_user: User = Depends(get_current_active_user), db: Session = Depends(get_db)
) -> User:
    if not crud_user.has_role(db, current_user, UserRole.COUNSELOR):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Counselor role required"
        )
    return current_user


async def get_current_student_user(
    current_user: User = Depends(get_current_active_user), db: Session = Depends(get_db)
) -> User:
    if not crud_user.has_role(db, current_user, UserRole.STUDENT):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Student role required"
        )
    return current_user


async def get_current_task_user(
    current_user: User = Depends(get_current_active_user), db: Session = Depends(get_db)
) -> User:
    if not crud_user.has_any_role(
        db, current_user, [UserRole.STUDENT, UserRole.COUNSELOR]
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Student or Counselor role required for task operations",
        )
    return current_user
