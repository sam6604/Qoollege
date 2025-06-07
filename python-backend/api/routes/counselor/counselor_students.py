from typing import List
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session

from app.api.deps import get_current_active_user, get_current_staff_user, get_db
from app.cruds.counselor_student import counselor_student
from app.cruds.user import user as crud_user
from app.models.user import User as UserModel
from app.schemas.counselor.counselor_student import CounselorStudentCreate, CounselorStudentRead, CounselorStudentUpdate

router = APIRouter(
    prefix="/counselor-students",
    tags=["Counselor-Students"]
)


@router.post("/", response_model=CounselorStudentRead)
def create_counselor_student_assignment(
    assignment: CounselorStudentCreate,
    db: Session = Depends(get_db),
    _: UserModel = Depends(get_current_staff_user)  # Only staff can create assignments
):
    """Create a new counselor-student assignment."""
    #TODO: add 404 checks for counselor and student existence
    return counselor_student.create(db=db, obj_in=assignment)


@router.get("/", response_model=List[CounselorStudentRead])
def read_counselor_student_assignments(
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db),
    _: UserModel = Depends(get_current_staff_user)  # Only staff can view all assignments
):
    """Get all counselor-student assignments."""
    return counselor_student.get_multi(db, skip=skip, limit=limit)


@router.get("/student/{student_id}", response_model=CounselorStudentRead)
def read_counselor_by_student(
    student_id: UUID,
    db: Session = Depends(get_db),
    current_user: UserModel = Depends(get_current_active_user)
):
    student = crud_user.get(db, id=student_id)
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")

    """Get the counselor assigned to a specific student."""
    # Students can only see their own assignment, staff and counselors can see any
    if not crud_user.has_role(db, current_user, "STAFF") and not crud_user.has_role(db, current_user, "COUNSELOR"):
        if current_user.user_id != student_id:
            raise HTTPException(status_code=403, detail="Not enough permissions")
    
    assignment = counselor_student.get_by_student(db, student_id=student_id)
    if not assignment:
        raise HTTPException(status_code=404, detail="No counselor assigned to this student")
    return assignment


@router.get("/{assignment_id}", response_model=CounselorStudentRead)
def read_counselor_student_assignment(
    assignment_id: UUID,
    db: Session = Depends(get_db),
    current_user: UserModel = Depends(get_current_staff_user)  # Only staff can view specific assignments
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
    current_user: UserModel = Depends(get_current_staff_user)  # Only staff can update assignments
):
    """Update a counselor-student assignment."""
    db_assignment = counselor_student.get(db, id=assignment_id)
    if not db_assignment:
        raise HTTPException(status_code=404, detail="Assignment not found")
    return counselor_student.update(db=db, db_obj=db_assignment, obj_in=assignment_update)


@router.delete("/{assignment_id}", response_model=CounselorStudentRead)
def delete_counselor_student_assignment(
    assignment_id: UUID,
    db: Session = Depends(get_db),
    current_user: UserModel = Depends(get_current_staff_user)  # Only staff can delete assignments
):
    """Delete a counselor-student assignment."""
    return counselor_student.remove(db=db, id=assignment_id)
