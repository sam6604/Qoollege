from uuid import UUID
from datetime import datetime, timezone

from sqlmodel import Session, col, select

from app.core.security import get_password_hash, verify_password
from app.cruds.base import CRUDBase
from app.models.user import User
from app.models.user_role import UserRole
from app.schemas.user import UserCreate, UserUpdate


class CRUDUser(CRUDBase[User, UserCreate, UserUpdate]):
    def get_by_email(self, db: Session, *, email: str) -> User | None:
        return db.exec(select(User).where(User.email == email)).first()

    def get(self, db: Session, id: UUID) -> User | None:
        return db.exec(select(User).where(User.id == id)).first()

    def create(self, db: Session, *, obj_in: UserCreate) -> User:
        if obj_in.password:
            db_obj = User.model_validate(
                obj_in, update={
                    "hashed_password": get_password_hash(obj_in.password),
                    "submitted_at": datetime.now(timezone.utc)
                }
            )
        else:
            db_obj = User.model_validate(obj_in, update={"submitted_at": datetime.now(timezone.utc)})

        db.add(db_obj)
        db.commit()
        db.refresh(db_obj)

        # Create default role (assuming None is the default)
        user_role = UserRole(user_id=db_obj.id, role=None)
        db.add(user_role)
        db.commit()
        db.refresh(db_obj)

        return db_obj

    def create_with_role(
        self, db: Session, obj_in: UserCreate, role: str | None = None
    ) -> User:
        if obj_in.password:
            db_obj = User.model_validate(
                obj_in, update={
                    "hashed_password": get_password_hash(obj_in.password),
                    "submitted_at": datetime.now(timezone.utc)
                }
            )
        else:
            db_obj = User.model_validate(obj_in, update={"submitted_at": datetime.now(timezone.utc)})

        db.add(db_obj)
        db.commit()
        db.refresh(db_obj)

        if role is not None:
            # Create role
            user_role = UserRole(user_id=db_obj.id, role=role)
            db.add(user_role)
            db.commit()
            db.refresh(db_obj)

        return db_obj

    def authenticate(self, db: Session, *, email: str, password: str) -> User | None:
        user = self.get_by_email(db, email=email)
        if not user:
            return None
        if not password or not verify_password(password, user.hashed_password):
            return None
        return user

    def is_active(self, user: User) -> bool:
        return user.is_active

    def has_role(self, db: Session, user: User, role: str) -> bool:
        return (
            db.exec(
                select(UserRole).where(
                    UserRole.user_id == user.id, UserRole.role == role
                )
            ).first()
            is not None
        )

    def has_any_role(self, db: Session, user: User, roles: list[str]) -> bool:
        return (
            db.exec(
                select(UserRole).where(
                    UserRole.user_id == user.id, col(UserRole.role).in_(roles)
                )
            ).first()
            is not None
        )

    def get_user_roles(self, db: Session, user: User) -> list[str]:
        roles = list(db.exec(select(UserRole).where(UserRole.user_id == user.id)).all())
        return [role.role for role in roles if role.role is not None]

    def get_multi_by_role(
        self, db: Session, *, role: str | None = None, skip: int = 0, limit: int = 100
    ) -> list[User]:
        if role:
            query = select(User).join(UserRole).where(UserRole.role == role)
        else:
            query = select(User)

        return list(db.exec(query.offset(skip).limit(limit)).all())

    def get_multi_by_ids(self, db: Session, *, ids: list[UUID]) -> list[User]:
        query = select(User).where(col(User.id).in_(ids))
        return list(db.exec(query).all())

    def get_students_and_counselor(
        self, db: Session, counselor_id: UUID, skip: int = 0, limit: int = 100
    ) -> list[User]:
        # Get students
        students = list(
            db.exec(select(User).join(UserRole).where(UserRole.role == "STUDENT")).all()
        )

        # Get the specific counselor
        counselor = db.exec(select(User).where(User.id == counselor_id)).first()

        # Combine results
        result = list(students)
        if counselor and counselor not in result:
            result.append(counselor)

        # Apply pagination
        return result[skip : skip + limit]


user = CRUDUser(User)
