from typing import Optional, List
from uuid import UUID

from sqlmodel import Session, select

from app.core.security import get_password_hash, verify_password
from app.cruds.base import CRUDBase
from app.models.user import User
from app.models.user_role import UserRole
from app.schemas.user import UserCreate, UserUpdate


class CRUDUser(CRUDBase[User, UserCreate, UserUpdate]):
    def get_by_email(self, db: Session, *, email: str) -> Optional[User]:
        return db.query(User).filter(User.email == email).first()
    
    def get_by_username(self, db: Session, *, username: str) -> Optional[User]:
        return db.query(User).filter(User.username == username).first()
    
    def get(self, db: Session, id: UUID) -> Optional[User]:
        return db.query(User).filter(User.id == id).first()
    
    def create(self, db: Session, *, obj_in: UserCreate) -> User:
        db_obj = User(
            username=obj_in.username,
            email=obj_in.email,
            full_name=obj_in.full_name,
            hashed_password=get_password_hash(obj_in.password),
            is_active=True
        )
        db.add(db_obj)
        db.commit()
        db.refresh(db_obj)
        
        # Create default STUDENT role
        user_role = UserRole(user_id=db_obj.id, role="STUDENT")
        db.add(user_role)
        db.commit()
        
        return db_obj
    
    def create_with_role(self, db: Session, *, obj_in: UserCreate, role: str = "STUDENT") -> User:
        db_obj = User(
            username=obj_in.username,
            email=obj_in.email,
            full_name=obj_in.full_name,
            hashed_password=get_password_hash(obj_in.password),
            is_active=True
        )
        db.add(db_obj)
        db.commit()
        db.refresh(db_obj)
        
        # Create role
        user_role = UserRole(user_id=db_obj.id, role=role)
        db.add(user_role)
        db.commit()
        
        return db_obj
    
    def authenticate(self, db: Session, *, email: str, password: str) -> Optional[User]:
        user = self.get_by_email(db, email=email)
        if not user:
            return None
        if not verify_password(password, user.hashed_password):
            return None
        return user
    
    def is_active(self, user: User) -> bool:
        return user.is_active
    
    def has_role(self, db: Session, user: User, role: str) -> bool:
        return db.query(UserRole).filter(
            UserRole.user_id == user.id,
            UserRole.role == role
        ).first() is not None
    
    def has_any_role(self, db: Session, user: User, roles: List[str]) -> bool:
        return db.query(UserRole).filter(
            UserRole.user_id == user.id,
            UserRole.role.in_(roles)
        ).first() is not None
    
    def get_user_roles(self, db: Session, user: User) -> List[str]:
        roles = db.query(UserRole).filter(UserRole.user_id == user.id).all()
        return [role.role for role in roles]
    
    def get_multi_by_role(self, db: Session, *, role: Optional[str] = None, skip: int = 0, limit: int = 100) -> List[User]:
        query = db.query(User)
        
        if role:
            query = query.join(UserRole).filter(UserRole.role == role)
        
        return query.offset(skip).limit(limit).all()
    
    def get_students_and_counselor(self, db: Session, counselor_id: UUID, skip: int = 0, limit: int = 100) -> List[User]:
        # Get students and the specific counselor
        students_query = db.query(User).join(UserRole).filter(UserRole.role == "STUDENT")
        counselor_query = db.query(User).filter(User.id == counselor_id)
        
        # Combine the queries using union
        combined_query = students_query.union(counselor_query)
        
        return combined_query.offset(skip).limit(limit).all()

user = CRUDUser(User)
