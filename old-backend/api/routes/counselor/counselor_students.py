from math import ceil
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import joinedload
from sqlmodel import Session, select

from app.api.deps import (
    get_current_active_superuser,
    get_current_active_user,
    get_current_counselor_user,
    get_current_staff_user,
    get_db,
)
from app.constants.user_role import UserRole
from app.cruds.counselor_student import counselor_student
from app.cruds.user import user as crud_user
from app.models.counselor.counselor_student import CounselorStudent
from app.models.user import User as UserModel
from app.schemas.counselor.counselor_student import (
    AssignedStudentInfo,
    CounselorStudentCreate,
    CounselorStudentRead,
    CounselorStudentUpdate,
    CounselorStudentWithCount,
)

router = APIRouter(prefix="/counselor-students", tags=["Counselor Students"])


@router.post("/", response_model=CounselorStudentRead)
def create_counselor_student_assignment(
    assignment: CounselorStudentCreate,
    db: Session = Depends(get_db),
    _: UserModel = Depends(
        get_current_active_superuser
    ),  # Only superuser can create assignments
):
    """Create a new counselor-student assignment."""
    # TODO: add 404 checks for counselor and student existence
    return counselor_student.create(db=db, obj_in=assignment)


@router.get("/", response_model=dict)
def read_counselor_student_assignments(
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db),
    _: UserModel = Depends(
        get_current_active_superuser
    ),  # Only SUPERUSERs can view all assignments
):
    """Get all counselor-student assignments (accessible only to SUPERUSERs)."""
    data = counselor_student.get_multi(db, skip=skip, limit=limit)
    total = counselor_student.count(db)
    return {
        "data": data,
        "count": total,
        "page": (skip // limit) + 1 if limit else 1,
        "pages": ceil(total / limit) if limit else 1,
    }


@router.get("/assigned-students", response_model=list[AssignedStudentInfo])
def get_assigned_students(
    db: Session = Depends(get_db),
    current_user: UserModel = Depends(get_current_counselor_user),
):
    """
    Get all students assigned to the current counselor.
    Returns a list of students with their names, emails, and IDs.
    Only accessible by counselors for their own students.
    """
    assignments = counselor_student.get_by_counselor(db, counselor_id=current_user.id)

    student_ids = [assignment.student_id for assignment in assignments]

    students = crud_user.get_multi_by_ids(db, ids=student_ids)

    return [
        AssignedStudentInfo(
            id=student.id,
            first_name=student.first_name,
            last_name=student.last_name,
            email=student.email,
        )
        for student in students
    ]


@router.get("/student/{student_id}", response_model=CounselorStudentWithCount)
def read_counselor_by_student(
    student_id: UUID,
    db: Session = Depends(get_db),
    current_user: UserModel = Depends(get_current_active_user),
):
    # Check if student exists
    student = crud_user.get(db, id=student_id)
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")

    # Permission check
    if not crud_user.has_role(
        db, current_user, UserRole.SUPERUSER
    ) and not crud_user.has_role(db, current_user, UserRole.COUNSELOR):
        if current_user.user_id != student_id:
            raise HTTPException(status_code=403, detail="Not enough permissions")

    # Fetch all counselor-student records for that student
    statement = (
        select(CounselorStudent)
        .options(
            joinedload(CounselorStudent.counselor), joinedload(CounselorStudent.student)
        )
        .where(CounselorStudent.student_id == student_id)
    )
    results = db.exec(statement).all()

    if not results:
        raise HTTPException(
            status_code=404, detail="No counselor assigned to this student"
        )

    # Get total count of counselor-student relationships (either total, or just for this student)
    total_statement = select(CounselorStudent)
    total = len(db.exec(total_statement).all())  # or filter it by student_id if needed

    return CounselorStudentWithCount(total=total, data=results)


@router.get("/{assignment_id}", response_model=CounselorStudentRead)
def read_counselor_student_assignment(
    assignment_id: UUID,
    db: Session = Depends(get_db),
    _: UserModel = Depends(
        get_current_staff_user
    ),  # Only staff can view specific assignments
):
    """Get a specific counselor-student assignment."""
    assignment = counselor_student.get(db, id=assignment_id)
    if not assignment:
        raise HTTPException(status_code=404, detail="Assignment not found")
    return assignment


@router.put("/{assignment_id}", response_model=CounselorStudentRead)
def update_counselor_student_assignment(
    assignment_id: UUID,
    assignment_update: CounselorStudentUpdate,
    db: Session = Depends(get_db),
    _: UserModel = Depends(get_current_staff_user),  # Only staff can update assignments
):
    """Update a counselor-student assignment."""
    db_assignment = counselor_student.get(db, id=assignment_id)
    if not db_assignment:
        raise HTTPException(status_code=404, detail="Assignment not found")
    return counselor_student.update(
        db=db, db_obj=db_assignment, obj_in=assignment_update
    )


@router.delete("/{assignment_id}", response_model=CounselorStudentRead)
def delete_counselor_student_assignment(
    assignment_id: UUID,
    db: Session = Depends(get_db),
    _: UserModel = Depends(get_current_staff_user),  # Only staff can delete assignments
):
    """Delete a counselor-student assignment."""
    return counselor_student.remove(db=db, id=assignment_id)
