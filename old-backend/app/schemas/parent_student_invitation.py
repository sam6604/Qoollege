from fastapi import APIRouter
from fastapi.security import OAuth2PasswordBearer
from pydantic import BaseModel, EmailStr

from app.models.parent_invitation import (
    InvitationStatus,
    RoleType,
)

router = APIRouter(prefix="/parent-student", tags=["Parent Invitations"])

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="token")


# Pydantic models remain the same
class InvitationRequest(BaseModel):
    recipient_email: EmailStr
    recipient_first_name: str
    recipient_last_name: str
    recipient_role: RoleType


class InvitationResponseData(BaseModel):
    invitation_id: str
    invitation_code: str
    recipient_email: EmailStr
    recipient_role: RoleType
    expires_at: str
    status: InvitationStatus


class InvitationResponse(BaseModel):
    success: bool
    message: str
    data: InvitationResponseData


class InvitationSenderInfo(BaseModel):
    first_name: str | None
    last_name: str | None
    email: EmailStr
    role: RoleType


class CheckInvitationResponseData(BaseModel):
    invitation_id: str
    invitation_code: str
    sender: InvitationSenderInfo
    recipient_email: EmailStr
    recipient_first_name: str
    recipient_last_name: str
    recipient_role: RoleType
    created_at: str
    expires_at: str
    status: InvitationStatus


class CheckInvitationResponse(BaseModel):
    success: bool
    data: CheckInvitationResponseData


class AcceptInvitationRequest(BaseModel):
    invitation_code: str


class AcceptInvitationResponseData(BaseModel):
    relationship_id: str
    parent: dict
    student: dict
    is_primary: bool
    created_at: str


class AcceptInvitationResponse(BaseModel):
    success: bool
    message: str
    data: AcceptInvitationResponseData


class RejectInvitationRequest(BaseModel):
    invitation_code: str


class RejectInvitationResponse(BaseModel):
    success: bool
    message: str


class SentInvitationItem(BaseModel):
    invitation_id: str
    invitation_code: str
    recipient_email: EmailStr
    recipient_first_name: str
    recipient_last_name: str
    recipient_role: RoleType
    status: InvitationStatus
    created_at: str
    expires_at: str


class PaginationInfo(BaseModel):
    page: int
    limit: int
    total: int
    total_pages: int


class SentInvitationsResponseData(BaseModel):
    invitations: list[SentInvitationItem]
    pagination: PaginationInfo


class SentInvitationsResponse(BaseModel):
    success: bool
    data: SentInvitationsResponseData


class ReceivedInvitationSenderInfo(BaseModel):
    first_name: str | None
    last_name: str | None
    email: EmailStr
    role: RoleType


class ReceivedInvitationItem(BaseModel):
    invitation_id: str
    invitation_code: str
    sender: ReceivedInvitationSenderInfo
    recipient_role: RoleType
    status: InvitationStatus
    created_at: str
    expires_at: str


class ReceivedInvitationsResponseData(BaseModel):
    invitations: list[ReceivedInvitationItem]
    pagination: PaginationInfo


class ReceivedInvitationsResponse(BaseModel):
    success: bool
    data: ReceivedInvitationsResponseData


class RelationshipUserInfo(BaseModel):
    id: str
    first_name: str | None
    last_name: str | None
    email: EmailStr
    invitation_status: InvitationStatus


class RelationshipItem(BaseModel):
    relationship_id: str
    parent: RelationshipUserInfo
    student: RelationshipUserInfo
    is_primary: bool
    created_at: str


class RelationshipsResponseData(BaseModel):
    relationships: list[RelationshipItem]
    pagination: PaginationInfo


class RelationshipsResponse(BaseModel):
    success: bool
    data: RelationshipsResponseData


class RemoveRelationshipResponse(BaseModel):
    success: bool
    message: str


class UpdatePrimaryContactResponseData(BaseModel):
    relationship_id: str
    is_primary: bool


class UpdatePrimaryContactResponse(BaseModel):
    success: bool
    message: str
    data: UpdatePrimaryContactResponseData
