from uuid import UUID

from fastapi import HTTPException
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import joinedload
from sqlmodel import Session, select

from app.constants.user_role import UserRole as UserRoleConstants
from app.models.counselor.counselor_student import CounselorStudent
from app.models.user_role import UserRole
from app.schemas.counselor.counselor_student import (
    CounselorStudentCreate,
    CounselorStudentUpdate,
)


class CounselorStudentCRUD:
    def create(
        self, db: Session, *, obj_in: CounselorStudentCreate
    ) -> CounselorStudent:
        # Validate that counselor has COUNSELOR role
        counselor_role_stmt = select(UserRole).where(
            UserRole.user_id == obj_in.counselor_id,
            UserRole.role == UserRoleConstants.COUNSELOR,
        )
        counselor_role = db.exec(counselor_role_stmt).first()
        if not counselor_role:
            raise HTTPException(status_code=400, detail="User is not a counselor")

        # Validate that student has STUDENT role
        student_role_stmt = select(UserRole).where(
            UserRole.user_id == obj_in.student_id,
            UserRole.role == UserRoleConstants.STUDENT,
        )
        student_role = db.exec(student_role_stmt).first()
        if not student_role:
            raise HTTPException(status_code=400, detail="User is not a student")

        # Check if student already has a counselor
        existing_stmt = select(CounselorStudent).where(
            CounselorStudent.student_id == obj_in.student_id
        )
        existing = db.exec(existing_stmt).first()
        if existing:
            raise HTTPException(
                status_code=400, detail="Student already has a counselor assigned"
            )

        try:
            db_obj = CounselorStudent(**obj_in.model_dump())
            db.add(db_obj)
            db.commit()
            db.refresh(db_obj)
            return db_obj
        except IntegrityError:
            db.rollback()
            raise HTTPException(
                status_code=400, detail="Failed to create counselor-student assignment"
            )

    def get(self, db: Session, id: UUID) -> CounselorStudent | None:
        stmt = (
            select(CounselorStudent)
            .options(
                joinedload(CounselorStudent.counselor),
                joinedload(CounselorStudent.student),
            )
            .where(CounselorStudent.id == id)
        )
        return db.exec(stmt).first()

    def get_multi(
        self, db: Session, *, skip: int = 0, limit: int = 100
    ) -> list[CounselorStudent]:
        stmt = (
            select(CounselorStudent)
            .options(
                joinedload(CounselorStudent.counselor),
                joinedload(CounselorStudent.student),
            )
            .offset(skip)
            .limit(limit)
        )
        return db.exec(stmt).all()

    def get_by_counselor(
        self, db: Session, counselor_id: UUID
    ) -> list[CounselorStudent]:
        stmt = (
            select(CounselorStudent)
            .options(joinedload(CounselorStudent.student))
            .where(CounselorStudent.counselor_id == counselor_id)
        )
        return db.exec(stmt).all()

    def get_by_student(self, db: Session, student_id: UUID) -> CounselorStudent | None:
        stmt = (
            select(CounselorStudent)
            .options(joinedload(CounselorStudent.counselor))
            .where(CounselorStudent.student_id == student_id)
        )
        return db.exec(stmt).first()

    def update(
        self, db: Session, *, db_obj: CounselorStudent, obj_in: CounselorStudentUpdate
    ) -> CounselorStudent:
        if obj_in.counselor_id:
            # Validate that new counselor has COUNSELOR role
            counselor_role_stmt = select(UserRole).where(
                UserRole.user_id == obj_in.counselor_id,
                UserRole.role == UserRoleConstants.COUNSELOR,
            )
            counselor_role = db.exec(counselor_role_stmt).first()
            if not counselor_role:
                raise HTTPException(status_code=400, detail="User is not a counselor")

            db_obj.counselor_id = obj_in.counselor_id

        db.add(db_obj)
        db.commit()
        db.refresh(db_obj)
        return db_obj

    def remove(self, db: Session, *, id: UUID) -> CounselorStudent:
        stmt = select(CounselorStudent).where(CounselorStudent.id == id)
        obj = db.exec(stmt).first()
        if not obj:
            raise HTTPException(
                status_code=404, detail="Counselor-student assignment not found"
            )

        db.delete(obj)
        db.commit()
        return obj

    def count(self, db: Session) -> int:
        return db.query(CounselorStudent).count()


counselor_student = CounselorStudentCRUD()
