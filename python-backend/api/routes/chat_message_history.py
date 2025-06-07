import uuid
from typing import Annotated, Any

from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, func, select

from app.api.deps import CurrentUser, SessionDep, get_db
from app.models.chat_messeage_history import ChatMessage, ChatMessageCreate, ChatMessagePublic, ChatMessagesPublic
from app.models.user import Message

MonthlyLimit = 100

router = APIRouter(prefix="/ChatMessages", tags=["ChatMessages"])

@router.get("/", response_model=ChatMessagesPublic)
def read_ChatMessages(
    session: SessionDep, current_user: CurrentUser, skip: int = 0, limit: int = 100
) -> Any:
    """
    Retrieve only the current user's chat messages.
    """
    count_statement = (
        select(func.count())
        .select_from(ChatMessage)
        .where(ChatMessage.user_id == current_user.id)
    )
    count = session.exec(count_statement).one()

    month_count_statement = (
        select(func.count())
        .select_from(ChatMessage)
        .where(ChatMessage.user_id == current_user.id)
        .where(ChatMessage.sender == "user")
        .where(func.DATE_PART("month", ChatMessage.created_at) == func.DATE_PART("month", func.NOW()))
    )

    month_count = session.exec(month_count_statement).one()

    statement = (
        select(ChatMessage)
        .where(ChatMessage.user_id == current_user.id)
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
        .where(func.DATE_PART("month", ChatMessage.created_at) == func.DATE_PART("month", func.NOW()))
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
def create_ChatMessage(
    *, session: SessionDep, current_user: CurrentUser, ChatMessage_in: ChatMessageCreate
) -> Any:
    """
    Create new chat message.
    """

    new_message = ChatMessage(**ChatMessage_in.dict(), user_id=current_user.id)  # ✅ Renamed local variable
    session.add(new_message)
    try:
        session.commit()
    except Exception:
        session.rollback()
        raise HTTPException(status_code=500, detail="Failed to create chat message")
    session.refresh(new_message)
    return ChatMessagePublic.from_orm(new_message)  # ✅ Return the correctly named instance

@router.post("/bulk", response_model=ChatMessagesPublic)
def create_bulk_ChatMessages(
    *, session: SessionDep, current_user: CurrentUser, messages: list[ChatMessageCreate]
) -> Any:
    """
    Create new chat messages in bulk.
    """
    month_count = read_month_count(session=session, current_user=current_user)

    if month_count > MonthlyLimit:
        raise HTTPException(status_code=429, detail="Monthly limit exceeded")

    new_messages = [ChatMessage(**message.dict(), user_id=current_user.id) for message in messages]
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
    
    return ChatMessagesPublic(data=new_messages, count=count, month_count=month_count + len(user_messages))