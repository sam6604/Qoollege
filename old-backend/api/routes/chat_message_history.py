from typing import Any
from uuid import UUID

from fastapi import APIRouter, HTTPException
from sqlmodel import func, select

from app.api.deps import CurrentUser, SessionDep
from app.constants.user_role import UserRole
from app.models.chat_messeage_history import (
    ChatMessage,
    ChatMessageCreate,
    ChatMessagePublic,
    ChatMessagesPublic,
)

MonthlyLimit = 100

router = APIRouter(prefix="/chat-messages", tags=["Chat Messages"])


@router.get("/", response_model=ChatMessagesPublic)
def read_chat_messages(
    session: SessionDep,
    current_user: CurrentUser,
    user_id: UUID | None = None,
    skip: int = 0,
    limit: int = 100,
) -> Any:
    """
    Retrieve chat messages. If user_id is provided and the current user has appropriate permissions,
    retrieves messages for that user. Otherwise, retrieves current user's messages.
    """
    # Use provided user_id only if current user has appropriate permissions
    target_user_id = current_user.id
    if user_id and any(
        role.role in [UserRole.SUPERUSER, UserRole.STAFF] for role in current_user.roles
    ):
        target_user_id = user_id

    count_statement = (
        select(func.count())
        .select_from(ChatMessage)
        .where(ChatMessage.user_id == target_user_id)
    )
    count = session.exec(count_statement).one()

    month_count_statement = (
        select(func.count())
        .select_from(ChatMessage)
        .where(ChatMessage.user_id == target_user_id)
        .where(ChatMessage.sender == "user")
        .where(
            func.DATE_PART("month", ChatMessage.created_at)
            == func.DATE_PART("month", func.NOW())
        )
    )

    month_count = session.exec(month_count_statement).one()

    statement = (
        select(ChatMessage)
        .where(ChatMessage.user_id == target_user_id)
        .order_by(ChatMessage.created_at.desc())
        .offset(skip)
        .limit(limit)
    )
    chat_messages = session.exec(statement).all()

    return ChatMessagesPublic(data=chat_messages, count=count, month_count=month_count)


def read_month_count(session: SessionDep, current_user: CurrentUser) -> Any:
    """
    Retrieve the count of chat messages for the current month.
    """
    statement = (
        select(func.count())
        .select_from(ChatMessage)
        .where(ChatMessage.user_id == current_user.id)
        .where(ChatMessage.sender == "user")
        .where(
            func.DATE_PART("month", ChatMessage.created_at)
            == func.DATE_PART("month", func.NOW())
        )
    )
    month_count = session.exec(statement).one()
    return month_count


@router.get("/status/", response_model=dict)
def read_status(session: SessionDep, current_user: CurrentUser) -> Any:
    """
    Retrieve the monthly limit status.
    """
    month_count = read_month_count(session=session, current_user=current_user)
    return {
        "used": month_count,
        "limit": MonthlyLimit,
        "exceeded": month_count > MonthlyLimit,
    }


@router.post("/", response_model=ChatMessagePublic)
def create_chat_message(
    *,
    session: SessionDep,
    current_user: CurrentUser,
    chat_message_in: ChatMessageCreate,
) -> Any:
    """
    Create new chat message.
    """

    new_message = ChatMessage(
        **chat_message_in.model_dump(), user_id=current_user.id
    )  # ✅ Renamed local variable
    session.add(new_message)
    try:
        session.commit()
    except Exception:
        session.rollback()
        raise HTTPException(status_code=500, detail="Failed to create chat message")
    session.refresh(new_message)
    return ChatMessagePublic.model_validate(
        new_message
    )  # ✅ Return the correctly named instance


@router.post("/bulk", response_model=ChatMessagesPublic)
def create_bulk_chat_messages(
    *, session: SessionDep, current_user: CurrentUser, messages: list[ChatMessageCreate]
) -> Any:
    """
    Create new chat messages in bulk.
    """
    month_count = read_month_count(session=session, current_user=current_user)

    if month_count > MonthlyLimit:
        raise HTTPException(status_code=429, detail="Monthly limit exceeded")

    new_messages = [
        ChatMessage(**message.model_dump(), user_id=current_user.id) for message in messages
    ]
    session.add_all(new_messages)
    try:
        session.commit()
    except Exception:
        session.rollback()
        raise HTTPException(status_code=500, detail="Failed to create chat messages")

    user_messages = [message for message in new_messages if message.sender == "user"]

    count_statement = (
        select(func.count())
        .select_from(ChatMessage)
        .where(ChatMessage.user_id == current_user.id)
    )
    count = session.exec(count_statement).one()

    return ChatMessagesPublic(
        data=new_messages, count=count, month_count=month_count + len(user_messages)
    )


@router.delete("/", response_model=dict)
def clear_chat_messages(
    session: SessionDep,
    current_user: CurrentUser,
    user_id: UUID | None = None,
) -> Any:
    """
    Clear all chat messages for a user. If user_id is provided and the current user has 
    appropriate permissions, clears messages for that user. Otherwise, clears current user's messages.
    """
    # Use provided user_id only if current user has appropriate permissions
    target_user_id = current_user.id
    if user_id and any(
        role.role in [UserRole.SUPERUSER, UserRole.STAFF] for role in current_user.roles
    ):
        target_user_id = user_id

    # Get count of messages to be deleted
    count_statement = (
        select(func.count())
        .select_from(ChatMessage)
        .where(ChatMessage.user_id == target_user_id)
    )
    deleted_count = session.exec(count_statement).one()

    # Delete all chat messages for the target user
    delete_statement = select(ChatMessage).where(ChatMessage.user_id == target_user_id)
    messages_to_delete = session.exec(delete_statement).all()
    
    for message in messages_to_delete:
        session.delete(message)
    
    try:
        session.commit()
    except Exception:
        session.rollback()
        raise HTTPException(status_code=500, detail="Failed to clear chat messages")

    return {
        "message": f"Successfully cleared {deleted_count} chat messages",
        "deleted_count": deleted_count
    }
