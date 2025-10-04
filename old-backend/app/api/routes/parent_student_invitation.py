import secrets
from datetime import datetime, timedelta, timezone
from typing import Any
from uuid import UUID

from fastapi import APIRouter, Body, Depends, HTTPException
from fastapi.security import OAuth2PasswordBearer
from sqlmodel import Session, func, select

from app.api.deps import get_current_user, get_db
from app.core.config import settings
from app.models.parent_invitation import (
    InvitationStatus,
    ParentStudentInvitation,
    RoleType,
)
from app.models.parent_student import ParentStudent, RelationshipType
from app.models.user import User
from app.schemas.parent_student_invitation import (
    AcceptInvitationRequest,
    AcceptInvitationResponse,
    AcceptInvitationResponseData,
    CheckInvitationResponse,
    CheckInvitationResponseData,
    InvitationRequest,
    InvitationResponse,
    InvitationResponseData,
    InvitationSenderInfo,
    PaginationInfo,
    ReceivedInvitationItem,
    ReceivedInvitationSenderInfo,
    ReceivedInvitationsResponse,
    ReceivedInvitationsResponseData,
    RejectInvitationRequest,
    RejectInvitationResponse,
    RelationshipItem,
    RelationshipsResponse,
    RelationshipsResponseData,
    RelationshipUserInfo,
    RemoveRelationshipResponse,
    SentInvitationItem,
    SentInvitationsResponse,
    SentInvitationsResponseData,
    UpdatePrimaryContactResponse,
    UpdatePrimaryContactResponseData,
)
from app.services.email import email_service
from app.utilities import generate_accepted_email, generate_invitation_email

router = APIRouter(prefix="/parent-student", tags=["Parent Invitations"])

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="token")


@router.post("/invitations/send", response_model=InvitationResponse, status_code=201)
def send_invitation(
    *,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    req: InvitationRequest = Body(...),
) -> Any:
    """
    Send an invitation to link a parent and student account.
    """
    # Validate recipient_role
    if req.recipient_role not in [RoleType.PARENT, RoleType.STUDENT]:
        raise HTTPException(
            status_code=400,
            detail={
                "error": "validation_error",
                "message": "recipient_role must be either 'parent' or 'student'",
                "field": "recipient_role",
            },
        )

    # Prevent self-invitation
    if req.recipient_email.lower() == current_user.email.lower():
        raise HTTPException(
            status_code=400,
            detail={"error": "invalid_request", "message": "Cannot invite yourself"},
        )

    # Fetch recipient user from DB
    recipient_user = db.exec(
        select(User).where(User.email == req.recipient_email)
    ).first()

    if not recipient_user:
        raise HTTPException(
            status_code=404,
            detail={"error": "user_not_found", "message": "Recipient user not found"},
        )

    # Check for existing relationship using SQLModel ORM
    existing_relationship = db.exec(
        select(ParentStudent).where(
            (
                (ParentStudent.parent_id == current_user.id)
                & (ParentStudent.student_id == recipient_user.id)
            )
            | (
                (ParentStudent.student_id == current_user.id)
                & (ParentStudent.parent_id == recipient_user.id)
            )
        )
    ).first()

    if existing_relationship:
        raise HTTPException(
            status_code=409,
            detail={
                "error": "relationship_exists",
                "message": "A relationship between these users already exists",
            },
        )

    # Check for pending invitation using SQLModel ORM
    pending_invitation = db.exec(
        select(ParentStudentInvitation).where(
            ParentStudentInvitation.sender_id == current_user.id,
            ParentStudentInvitation.recipient_email == req.recipient_email,
            ParentStudentInvitation.status == InvitationStatus.PENDING,
        )
    ).first()

    if pending_invitation:
        raise HTTPException(
            status_code=409,
            detail={
                "error": "invitation_pending",
                "message": "A pending invitation already exists for this email",
            },
        )

    # Generate secure, unique invitation code
    invitation_code = secrets.token_urlsafe(12)
    expires_at = datetime.now(tz=timezone.utc) + timedelta(days=7)

    # Create invitation using SQLModel ORM
    invitation = ParentStudentInvitation(
        sender_id=current_user.id,
        sender_role=current_user.roles[0].role,
        recipient_email=req.recipient_email,
        recipient_first_name=req.recipient_first_name,
        recipient_last_name=req.recipient_last_name,
        recipient_role=req.recipient_role,
        invitation_code=invitation_code,
        status=InvitationStatus.PENDING,
        created_at=datetime.now(tz=timezone.utc),
        expires_at=expires_at,
    )

    db.add(invitation)
    db.commit()
    db.refresh(invitation)
    if settings.emails_enabled and req.recipient_email:
        try:
            email_data = generate_invitation_email(
                email_to=req.recipient_first_name,
                username=current_user.first_name,
                is_parent=req.recipient_role == RoleType.PARENT,
                token=invitation.invitation_code,
            )

            email_service.send_email(
                to=req.recipient_email,
                subject=email_data.subject,
                html_content=email_data.html_content,
            )
        except Exception:
            raise HTTPException(status_code=500, detail="Invalid Email address")
    return InvitationResponse(
        success=True,
        message="Invitation sent successfully",
        data=InvitationResponseData(
            invitation_id=str(invitation.id),
            invitation_code=invitation.invitation_code,
            recipient_email=invitation.recipient_email,
            recipient_role=invitation.recipient_role,
            expires_at=invitation.expires_at.isoformat(),
            status=invitation.status,
        ),
    )


@router.get(
    "/invitations/check/{invitation_code}", response_model=CheckInvitationResponse
)
def check_invitation(
    invitation_code: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    # Use SQLModel ORM to find invitation
    invitation = db.exec(
        select(ParentStudentInvitation).where(
            ParentStudentInvitation.invitation_code == invitation_code
        )
    ).first()

    if not invitation:
        raise HTTPException(
            status_code=404,
            detail={
                "error": "invitation_not_found",
                "message": "Invalid invitation code",
            },
        )

    # Check expiration
    if invitation.expires_at.astimezone(timezone.utc) < datetime.now(tz=timezone.utc):
        raise HTTPException(
            status_code=410,
            detail={
                "error": "invitation_expired",
                "message": "This invitation has expired",
            },
        )

    # Check if already processed
    if invitation.status in [
        InvitationStatus.ACCEPTED,
        InvitationStatus.REJECTED,
        InvitationStatus.EXPIRED,
    ]:
        raise HTTPException(
            status_code=409,
            detail={
                "error": "invitation_processed",
                "message": "This invitation has already been accepted or rejected",
            },
        )

    # Get sender using SQLModel ORM
    sender = db.get(User, invitation.sender_id)
    sender_info = InvitationSenderInfo(
        first_name=sender.first_name if sender else "",
        last_name=sender.last_name if sender else "",
        email=sender.email if sender else "",
        role=RoleType(sender.roles[0].role.lower())
        if sender and sender.roles
        else RoleType.PARENT,
    )

    return CheckInvitationResponse(
        success=True,
        data=CheckInvitationResponseData(
            invitation_id=str(invitation.id),
            invitation_code=invitation.invitation_code,
            sender=sender_info,
            recipient_email=invitation.recipient_email,
            recipient_first_name=invitation.recipient_first_name,
            recipient_last_name=invitation.recipient_last_name,
            recipient_role=invitation.recipient_role,
            created_at=invitation.created_at.isoformat(),
            expires_at=invitation.expires_at.isoformat(),
            status=invitation.status,
        ),
    )


@router.post("/invitations/accept", response_model=AcceptInvitationResponse)
def accept_invitation(
    req: AcceptInvitationRequest = Body(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    # Find invitation using SQLModel ORM
    invitation = db.exec(
        select(ParentStudentInvitation).where(
            ParentStudentInvitation.invitation_code == req.invitation_code
        )
    ).first()

    if not invitation:
        raise HTTPException(
            status_code=404,
            detail={
                "error": "invitation_not_found",
                "message": "Invalid invitation code",
            },
        )

    if invitation.expires_at.astimezone(timezone.utc) < datetime.now(tz=timezone.utc):
        raise HTTPException(
            status_code=410,
            detail={
                "error": "invitation_expired",
                "message": "This invitation has expired",
            },
        )

    if invitation.status in [
        InvitationStatus.ACCEPTED,
        InvitationStatus.REJECTED,
        InvitationStatus.EXPIRED,
    ]:
        raise HTTPException(
            status_code=409,
            detail={
                "error": "invitation_already_processed",
                "message": "This invitation has already been processed",
            },
        )

    # Verify recipient
    if current_user.email.lower() != invitation.recipient_email.lower():
        raise HTTPException(
            status_code=403,
            detail={
                "error": "unauthorized",
                "message": "This invitation is not for your email address",
            },
        )

    # Create parent-student relationship using SQLModel ORM
    is_primary = False

    # Determine parent and student IDs
    if invitation.recipient_role == RoleType.PARENT:
        parent_id = current_user.id
        student_id = invitation.sender_id
    else:
        parent_id = invitation.sender_id
        student_id = current_user.id

    # Create relationship
    relationship = ParentStudent(
        parent_id=parent_id,
        student_id=student_id,
        relationship_type=RelationshipType.PARENT,
        relationship_invitation_id=invitation.id,
        is_primary=is_primary,
        created_at=datetime.now(tz=timezone.utc),
    )

    db.add(relationship)

    # Update invitation status
    invitation.status = InvitationStatus.ACCEPTED
    invitation.accepted_at = datetime.now(
        tz=timezone.utc
    )  # Changed from accepted_at to accepted_at
    db.commit()
    db.refresh(relationship)
    db.refresh(invitation)
    if settings.emails_enabled and invitation.recipient_email:
        try:
            email_data = generate_accepted_email(
                email_to=invitation.recipient_first_name,
                username=current_user.first_name,
            )

            email_service.send_email(
                to=invitation.recipient_email,
                subject=email_data.subject,
                html_content=email_data.html_content,
            )
        except Exception:
            raise HTTPException(status_code=500, detail="Invalid Email address")

    # Fetch parent and student info using SQLModel ORM
    parent = db.get(User, parent_id)
    student = db.get(User, student_id)

    parent_info = (
        {
            "id": str(parent.id),
            "first_name": parent.first_name,
            "last_name": parent.last_name,
            "email": parent.email,
        }
        if parent
        else {}
    )

    student_info = (
        {
            "id": str(student.id),
            "first_name": student.first_name,
            "last_name": student.last_name,
            "email": student.email,
        }
        if student
        else {}
    )

    return AcceptInvitationResponse(
        success=True,
        message="Invitation accepted successfully",
        data=AcceptInvitationResponseData(
            relationship_id=str(relationship.id),
            parent=parent_info,
            student=student_info,
            is_primary=relationship.is_primary,
            created_at=relationship.created_at.isoformat(),
        ),
    )


@router.post("/invitations/reject", response_model=RejectInvitationResponse)
def reject_invitation(
    req: RejectInvitationRequest = Body(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    # Find invitation using SQLModel ORM
    invitation = db.exec(
        select(ParentStudentInvitation).where(
            ParentStudentInvitation.invitation_code == req.invitation_code
        )
    ).first()

    if not invitation:
        raise HTTPException(
            status_code=404,
            detail={
                "error": "invitation_not_found",
                "message": "Invalid invitation code",
            },
        )

    if invitation.expires_at.astimezone(timezone.utc) < datetime.now(tz=timezone.utc):
        raise HTTPException(
            status_code=410,
            detail={
                "error": "invitation_expired",
                "message": "This invitation has expired",
            },
        )

    if invitation.status in [
        InvitationStatus.ACCEPTED,
        InvitationStatus.REJECTED,
        InvitationStatus.EXPIRED,
    ]:
        raise HTTPException(
            status_code=409,
            detail={
                "error": "invitation_already_processed",
                "message": "This invitation has already been processed",
            },
        )

    if current_user.email.lower() != invitation.recipient_email.lower():
        raise HTTPException(
            status_code=403,
            detail={
                "error": "unauthorized",
                "message": "This invitation is not for your email address",
            },
        )

    # Update invitation status using SQLModel ORM
    invitation.status = InvitationStatus.REJECTED
    invitation.rejected_at = datetime.now(tz=timezone.utc)  # Changed from accepted_at

    db.commit()
    db.refresh(invitation)

    return RejectInvitationResponse(
        success=True, message="Invitation rejected successfully"
    )


@router.get("/invitations/sent", response_model=SentInvitationsResponse)
def list_sent_invitations(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    status: str | None = None,
    page: int = 1,
    limit: int = 20,
) -> Any:
    """
    List invitations sent by the current user.
    """
    limit = min(max(limit, 1), 100)
    page = max(page, 1)

    # Base query using SQLModel ORM
    query = select(ParentStudentInvitation).where(
        ParentStudentInvitation.sender_id == current_user.id
    )

    count_query = select(func.count()).where(
        ParentStudentInvitation.sender_id == current_user.id
    )

    # Apply status filter if provided
    if status:
        try:
            status_enum = InvitationStatus(status)
            query = query.where(ParentStudentInvitation.status == status_enum)
            count_query = count_query.where(
                ParentStudentInvitation.status == status_enum
            )
        except ValueError:
            raise HTTPException(
                status_code=400,
                detail={
                    "error": "invalid_status",
                    "message": f"Invalid status: {status}",
                },
            )

    # Get total count
    total_count = db.exec(count_query).one()
    total_pages = (total_count + limit - 1) // limit

    # Get paginated results
    invitations = db.exec(query.offset((page - 1) * limit).limit(limit)).all()

    # Build response items
    invitation_items = [
        SentInvitationItem(
            invitation_id=str(inv.id),
            invitation_code=inv.invitation_code,
            recipient_email=inv.recipient_email,
            recipient_first_name=inv.recipient_first_name,
            recipient_last_name=inv.recipient_last_name,
            recipient_role=inv.recipient_role,
            status=inv.status,
            created_at=inv.created_at.isoformat(),
            expires_at=inv.expires_at.isoformat(),
        )
        for inv in invitations
    ]

    return SentInvitationsResponse(
        success=True,
        data=SentInvitationsResponseData(
            invitations=invitation_items,
            pagination=PaginationInfo(
                page=page, limit=limit, total=total_count, total_pages=total_pages
            ),
        ),
    )


@router.get("/invitations/received", response_model=ReceivedInvitationsResponse)
def list_received_invitations(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    status: str | None = None,
    page: int = 1,
    limit: int = 20,
) -> Any:
    """
    List invitations received by the current user.
    """
    limit = min(max(limit, 1), 100)
    page = max(page, 1)

    # Base query using SQLModel ORM
    query = select(ParentStudentInvitation).where(
        ParentStudentInvitation.recipient_email == current_user.email
    )

    count_query = select(func.count()).where(
        ParentStudentInvitation.recipient_email == current_user.email
    )

    # Apply status filter if provided
    if status:
        try:
            status_enum = InvitationStatus(status)
            query = query.where(ParentStudentInvitation.status == status_enum)
            count_query = count_query.where(
                ParentStudentInvitation.status == status_enum
            )
        except ValueError:
            raise HTTPException(
                status_code=400,
                detail={
                    "error": "invalid_status",
                    "message": f"Invalid status: {status}",
                },
            )

    # Get total count
    total_count = db.exec(count_query).one()
    total_pages = (total_count + limit - 1) // limit

    # Get paginated results
    invitations = db.exec(query.offset((page - 1) * limit).limit(limit)).all()

    # Build response items with sender information
    invitation_items = []
    for inv in invitations:
        sender = db.get(User, inv.sender_id)
        role_value = (
            RoleType(sender.roles[0].role.lower())
            if sender and getattr(sender, "roles", None) and len(sender.roles) > 0
            else RoleType.PARENT
        )

        sender_info = ReceivedInvitationSenderInfo(
            first_name=sender.first_name if sender else "",
            last_name=sender.last_name if sender else "",
            email=sender.email if sender else "",
            role=role_value,
        )

        invitation_items.append(
            ReceivedInvitationItem(
                invitation_id=str(inv.id),
                invitation_code=inv.invitation_code,
                sender=sender_info,
                recipient_role=inv.recipient_role,
                status=inv.status,
                created_at=inv.created_at.isoformat(),
                expires_at=inv.expires_at.isoformat(),
            )
        )

    return ReceivedInvitationsResponse(
        success=True,
        data=ReceivedInvitationsResponseData(
            invitations=invitation_items,
            pagination=PaginationInfo(
                page=page, limit=limit, total=total_count, total_pages=total_pages
            ),
        ),
    )


@router.get("/relationships", response_model=RelationshipsResponse)
def list_relationships(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    page: int = 1,
    limit: int = 20,
) -> Any:
    """
    Get all parent-student relationships for the current user.
    """
    limit = min(max(limit, 1), 100)
    page = max(page, 1)

    # Query relationships using SQLModel ORM
    query = select(ParentStudent).where(
        (ParentStudent.parent_id == current_user.id)
        | (ParentStudent.student_id == current_user.id)
    )

    count_query = select(func.count()).where(
        (ParentStudent.parent_id == current_user.id)
        | (ParentStudent.student_id == current_user.id)
    )

    # Get total count
    total_count = db.exec(count_query).one()
    total_pages = (total_count + limit - 1) // limit

    # Get paginated results
    relationships = db.exec(query.offset((page - 1) * limit).limit(limit)).all()

    # Build response items
    items = []
    for rel in relationships:
        parent = db.get(User, rel.parent_id)
        student = db.get(User, rel.student_id)

        # Fetch invitation status if available
        invitation_status = InvitationStatus.PENDING
        if getattr(rel, "relationship_invitation_id", None):
            invitation = db.exec(
                select(ParentStudentInvitation).where(
                    ParentStudentInvitation.id == rel.relationship_invitation_id
                )
            ).first()
            if invitation:
                invitation_status = invitation.status

        parent_info = (
            RelationshipUserInfo(
                id=str(parent.id),
                first_name=parent.first_name,
                last_name=parent.last_name,
                email=parent.email,
                invitation_status=invitation_status,
            )
            if parent
            else RelationshipUserInfo(
                id="",
                first_name="",
                last_name="",
                email="",
                invitation_status=InvitationStatus.PENDING,
            )
        )

        student_info = (
            RelationshipUserInfo(
                id=str(student.id),
                first_name=student.first_name,
                last_name=student.last_name,
                email=student.email,
                invitation_status=invitation_status,
            )
            if student
            else RelationshipUserInfo(
                id="",
                first_name="",
                last_name="",
                email="",
                invitation_status=InvitationStatus.PENDING,
            )
        )

        items.append(
            RelationshipItem(
                relationship_id=str(rel.id),
                parent=parent_info,
                student=student_info,
                is_primary=rel.is_primary,
                created_at=rel.created_at.isoformat() if rel.created_at else "",
            )
        )

    return RelationshipsResponse(
        success=True,
        data=RelationshipsResponseData(
            relationships=items,
            pagination=PaginationInfo(
                page=page, limit=limit, total=total_count, total_pages=total_pages
            ),
        ),
    )


@router.delete(
    "/relationships/{relationship_id}", response_model=RemoveRelationshipResponse
)
def remove_relationship(
    relationship_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    """
    Remove a parent-student relationship. Only the parent or student in the relationship can perform this action.
    """
    # Get relationship using SQLModel ORM
    relationship = db.get(ParentStudent, relationship_id)

    if not relationship:
        raise HTTPException(
            status_code=404,
            detail={
                "error": "relationship_not_found",
                "message": "Relationship not found",
            },
        )

    # Check authorization - either parent or student can remove the relationship
    if current_user.id not in [relationship.parent_id, relationship.student_id]:
        raise HTTPException(
            status_code=403,
            detail={
                "error": "unauthorized",
                "message": "You are not authorized to remove this relationship",
            },
        )
    # Delete relationship using SQLModel ORM
    # Also delete associated invitation if exists
    if getattr(relationship, "relationship_invitation_id", None):
        invitation = db.exec(
            select(ParentStudentInvitation).where(
                ParentStudentInvitation.id == relationship.relationship_invitation_id
            )
        ).first()
        if invitation:
            db.delete(invitation)
    db.delete(relationship)
    db.commit()

    return RemoveRelationshipResponse(
        success=True, message="Relationship removed successfully"
    )


@router.put(
    "/relationships/{relationship_id}/primary",
    response_model=UpdatePrimaryContactResponse,
)
def update_primary_contact(
    relationship_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    """
    Set a parent as the primary contact for a student. Only the parent in the relationship can perform this action.
    """
    # Get relationship using SQLModel ORM
    relationship = db.get(ParentStudent, relationship_id)

    if not relationship:
        raise HTTPException(
            status_code=404,
            detail={
                "error": "relationship_not_found",
                "message": "Relationship not found",
            },
        )

    # Check authorization - only parent can update primary contact
    if current_user.id != relationship.parent_id:
        raise HTTPException(
            status_code=403,
            detail={
                "error": "unauthorized",
                "message": "You are not authorized to update primary contact for this relationship",
            },
        )

    # Update all relationships for this student using SQLModel ORM
    # First, set all relationships to non-primary

    # Then set the specific relationship to primary
    relationship = db.get(ParentStudent, relationship_id)
    if not relationship:
        raise HTTPException(
            status_code=404,
            detail={
                "error": "relationship_not_found",
                "message": "Relationship not found",
            },
        )
    relationship.is_primary = True
    db.add(relationship)
    db.commit()
    db.refresh(relationship)

    return UpdatePrimaryContactResponse(
        success=True,
        message="Primary contact updated successfully",
        data=UpdatePrimaryContactResponseData(
            relationship_id=str(relationship.id), is_primary=relationship.is_primary
        ),
    )
