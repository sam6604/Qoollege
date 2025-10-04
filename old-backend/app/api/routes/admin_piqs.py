import uuid
from typing import List, Optional
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlmodel import select
from pydantic import BaseModel

from app.api.deps import get_current_user, get_db
from app.constants.user_role import UserRole
from app.models.piq_essay import PIQ
from app.models.user import User

router = APIRouter(prefix="/api/admin/piqs", tags=["Admin PIQ Management"])

class StandalonePIQCreate(BaseModel):
    question: str
    word_limit: Optional[int] = None
    is_active: bool = True
    extra_data: dict = {}

class StandalonePIQUpdate(BaseModel):
    question: Optional[str] = None
    word_limit: Optional[int] = None
    is_active: Optional[bool] = None
    extra_data: Optional[dict] = None

class PIQResponse(BaseModel):
    id: str
    question: str
    word_limit: Optional[int]
    is_active: bool
    created_at: datetime
    extra_data: dict

    class Config:
        from_attributes = True

@router.get("/standalone", response_model=List[PIQResponse])
async def get_standalone_piqs(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Get all standalone PIQs (PIQs without university_id and program_id)
    """
    # Check if user has admin privileges
    user_roles = [role.role for role in current_user.roles]
    if not any(role in [UserRole.SUPERUSER, UserRole.STAFF] for role in user_roles):
        raise HTTPException(
            status_code=403,
            detail="Not authorized to access admin PIQs"
        )
    
    try:
        # Query for PIQs where both university_id and program_id are None
        statement = select(PIQ).where(
            PIQ.university_id.is_(None),
            PIQ.program_id.is_(None)
        ).order_by(PIQ.created_at.desc())
        
        piqs = db.exec(statement).all()
        
        return [
            PIQResponse(
                id=str(piq.id),
                question=piq.question,
                word_limit=piq.word_limit,
                is_active=piq.is_active,
                created_at=piq.created_at,
                extra_data=piq.extra_data or {}
            )
            for piq in piqs
        ]
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error fetching standalone PIQs: {str(e)}"
        )

@router.post("", response_model=PIQResponse)
async def create_standalone_piq(
    piq_data: StandalonePIQCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Create a new standalone PIQ (without university_id and program_id)
    """
    # Check if user has admin privileges
    user_roles = [role.role for role in current_user.roles]
    if not any(role in [UserRole.SUPERUSER, UserRole.STAFF] for role in user_roles):
        raise HTTPException(
            status_code=403,
            detail="Not authorized to create PIQs"
        )
    
    try:
        # Create new PIQ with null university_id and program_id
        new_piq = PIQ(
            university_id=None,  # Standalone PIQ
            program_id=None,     # Standalone PIQ
            question=piq_data.question.strip(),
            word_limit=piq_data.word_limit,
            is_active=piq_data.is_active,
            created_by=current_user.id,
            extra_data=piq_data.extra_data,
            created_at=datetime.utcnow()
        )
        
        db.add(new_piq)
        db.commit()
        db.refresh(new_piq)
        
        return PIQResponse(
            id=str(new_piq.id),
            question=new_piq.question,
            word_limit=new_piq.word_limit,
            is_active=new_piq.is_active,
            created_at=new_piq.created_at,
            extra_data=new_piq.extra_data or {}
        )
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail=f"Error creating PIQ: {str(e)}"
        )

@router.put("/{piq_id}", response_model=PIQResponse)
async def update_standalone_piq(
    piq_id: str,
    piq_data: StandalonePIQUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Update a standalone PIQ
    """
    # Check if user has admin privileges
    user_roles = [role.role for role in current_user.roles]
    if not any(role in [UserRole.SUPERUSER, UserRole.STAFF] for role in user_roles):
        raise HTTPException(
            status_code=403,
            detail="Not authorized to update PIQs"
        )
    
    try:
        # Convert string to UUID
        piq_uuid = uuid.UUID(piq_id)
        
        # Find the PIQ
        statement = select(PIQ).where(PIQ.id == piq_uuid)
        piq = db.exec(statement).first()
        
        if not piq:
            raise HTTPException(
                status_code=404,
                detail="PIQ not found"
            )
        
        # Ensure it's a standalone PIQ
        if piq.university_id is not None or piq.program_id is not None:
            raise HTTPException(
                status_code=400,
                detail="Cannot update non-standalone PIQ through this endpoint"
            )
        
        # Update fields if provided
        if piq_data.question is not None:
            piq.question = piq_data.question.strip()
        if piq_data.word_limit is not None:
            piq.word_limit = piq_data.word_limit
        if piq_data.is_active is not None:
            piq.is_active = piq_data.is_active
        if piq_data.extra_data is not None:
            piq.extra_data = piq_data.extra_data
        
        db.commit()
        db.refresh(piq)
        
        return PIQResponse(
            id=str(piq.id),
            question=piq.question,
            word_limit=piq.word_limit,
            is_active=piq.is_active,
            created_at=piq.created_at,
            extra_data=piq.extra_data or {}
        )
    except ValueError:
        raise HTTPException(
            status_code=400,
            detail="Invalid PIQ ID format"
        )
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail=f"Error updating PIQ: {str(e)}"
        )

@router.delete("/{piq_id}")
async def delete_standalone_piq(
    piq_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Delete a standalone PIQ and all related data (cascade delete)
    """
    # Check if user has admin privileges
    user_roles = [role.role for role in current_user.roles]
    if not any(role in [UserRole.SUPERUSER, UserRole.STAFF] for role in user_roles):
        raise HTTPException(
            status_code=403,
            detail="Not authorized to delete PIQs"
        )
    
    try:
        # Convert string to UUID
        piq_uuid = uuid.UUID(piq_id)
        
        # Find the PIQ
        statement = select(PIQ).where(PIQ.id == piq_uuid)
        piq = db.exec(statement).first()
        
        if not piq:
            raise HTTPException(
                status_code=404,
                detail="PIQ not found"
            )
        
        # Ensure it's a standalone PIQ
        if piq.university_id is not None or piq.program_id is not None:
            raise HTTPException(
                status_code=400,
                detail="Cannot delete non-standalone PIQ through this endpoint"
            )
        
        # Store info for response
        deleted_info = {
            "id": str(piq.id),
            "question": piq.question,
            "message": "Standalone PIQ and all related data deleted successfully"
        }
        
        # Delete the PIQ (cascade delete will handle related data)
        db.delete(piq)
        db.commit()
        
        return deleted_info
    except ValueError:
        raise HTTPException(
            status_code=400,
            detail="Invalid PIQ ID format"
        )
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail=f"Error deleting PIQ: {str(e)}"
        )