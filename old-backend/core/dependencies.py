# NOTE: Use functions from app/api/deps.py
# TODO: Delete this file, after all functions are migrated.
# Not deleting is as of now, playing it safe.

# from typing import Optional
# from uuid import UUID
#
# from fastapi import Depends, HTTPException, status
# from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
# from jose import JWTError
# from sqlalchemy.orm import Session
#
# from app.core.security import verify_token
# from app.cruds.user import user as crud_user
# from app.helpers.database import get_db
# from app.models.user import User
#
# security = HTTPBearer()
#
# async def get_current_user(
#     db: Session = Depends(get_db),
#     credentials: HTTPAuthorizationCredentials = Depends(security)
# ) -> User:
#     credentials_exception = HTTPException(
#         status_code=status.HTTP_401_UNAUTHORIZED,
#         detail="Could not validate credentials",
#         headers={"WWW-Authenticate": "Bearer"},
#     )
#
#     try:
#         payload = verify_token(credentials.credentials)
#         if payload is None:
#             raise credentials_exception
#
#         user_id: str = payload.get("sub")
#         if user_id is None:
#             raise credentials_exception
#
#     except JWTError:
#         raise credentials_exception
#
#     try:
#         user = crud_user.get(db, id=UUID(user_id))
#     except ValueError:
#         raise credentials_exception
#     if user is None:
#         raise credentials_exception
#
#     return user

# Code block moved to app/api/deps/py
# TODO: Move functions per requirement and comment it here for record purposes
# TODO: eventually delete the file
# async def get_current_active_user(
#     current_user: User = Depends(get_current_user)
# ) -> User:
#     if not crud_user.is_active(current_user):
#         raise HTTPException(status_code=400, detail="Inactive user")
#     return current_user
#
# async def get_current_staff_user(
#     current_user: User = Depends(get_current_active_user),
#     db: Session = Depends(get_db)
# ) -> User:
#     if not crud_user.has_role(db, current_user, "STAFF"):
#         raise HTTPException(
#             status_code=status.HTTP_403_FORBIDDEN,
#             detail="Staff role required"
#         )
#     return current_user
#
# async def get_current_counselor_user(
#     current_user: User = Depends(get_current_active_user),
#     db: Session = Depends(get_db)
# ) -> User:
#     if not crud_user.has_role(db, current_user, "COUNSELOR"):
#         raise HTTPException(
#             status_code=status.HTTP_403_FORBIDDEN,
#             detail="Counselor role required"
#         )
#     return current_user
#
# async def get_current_student_user(
#     current_user: User = Depends(get_current_active_user),
#     db: Session = Depends(get_db)
# ) -> User:
#     if not crud_user.has_role(db, current_user, "STUDENT"):
#         raise HTTPException(
#             status_code=status.HTTP_403_FORBIDDEN,
#             detail="Student role required"
#         )
#     return current_user
#
# async def get_current_task_user(
#     current_user: User = Depends(get_current_active_user),
#     db: Session = Depends(get_db)
# ) -> User:
#     if not crud_user.has_any_role(db, current_user, ["STUDENT", "COUNSELOR"]):
#         raise HTTPException(
#             status_code=status.HTTP_403_FORBIDDEN,
#             detail="Student or Counselor role required for task operations"
#         )
#     return current_user

# Optional authentication - allows both authenticated and unauthenticated users
# Optional authentication - allows both authenticated and unauthenticated users
# def get_optional_security():
#     from fastapi.security import HTTPBearer
#     return HTTPBearer(auto_error=False)
#
# optional_security = get_optional_security()
#
# async def get_current_user_optional(
#     db: Session = Depends(get_db),
#     credentials: Optional[HTTPAuthorizationCredentials] = Depends(optional_security)
# ) -> Optional[User]:
#     if credentials is None:
#         return None
#
#     try:
#         payload = verify_token(credentials.credentials)
#         if payload is None:
#             return None
#
#         user_id: str = payload.get("sub")
#         if user_id is None:
#             return None
#
#         try:
#             user = crud_user.get(db, id=UUID(user_id))
#         except ValueError:
#             return None
#         return user if user and crud_user.is_active(user) else None
#
#     except (JWTError, ValueError):
#         return None
