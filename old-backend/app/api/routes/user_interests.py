import uuid

from fastapi import APIRouter, HTTPException
from sqlmodel import delete, select

from app.api.deps import CurrentUser, SessionDep
from app.models.interest import Interest
from app.models.user_interest import InterestResponse, UserInterest

router = APIRouter(prefix="/user-interest", tags=["User Interest"])


# @router.post("/select", response_model=List[Interest])
@router.post("/select", response_model=list[InterestResponse])
def select_interests(
    interest_ids: list[uuid.UUID], session: SessionDep, current_user: CurrentUser
):
    """
    User can select interests.
    """
    interests = session.exec(
        select(Interest).where(Interest.id.in_(interest_ids))
    ).all()
    if not interests:
        raise HTTPException(status_code=404, detail="No valid interests found")

    for interest in interests:
        user_interest = UserInterest(user_id=current_user.id, interest_id=interest.id)
        session.add(user_interest)

    session.commit()
    # # session.refresh(user_interest)  # Ensure the DB changes are reflected
    # Commented debug log removed
    return interests


@router.get("/me", response_model=list[Interest])
def get_user_interests(session: SessionDep, current_user: CurrentUser):
    """
    Get the logged-in user's selected interests.
    """
    statement = (
        select(Interest)
        .join(
            UserInterest,
        )
        .where(UserInterest.user_id == current_user.id)
    )
    return session.exec(statement).all()


@router.delete("/unselect", response_model=list[InterestResponse])
def unselect_interests(
    interest_ids: list[uuid.UUID], session: SessionDep, current_user: CurrentUser
):
    """
    User can unselect interests. Returns the deleted interests.
    """
    # Fetch the interests before deleting
    deleted_interests = session.exec(
        select(Interest)
        .join(UserInterest)
        .where(UserInterest.user_id == current_user.id)
        .where(UserInterest.interest_id.in_(interest_ids))  # Corrected condition
    ).all()

    if not deleted_interests:
        raise HTTPException(status_code=404, detail="No matching interests found")

    # Perform deletion
    session.exec(
        delete(UserInterest)
        .where(UserInterest.user_id == current_user.id)
        .where(UserInterest.interest_id.in_(interest_ids))
    )
    session.commit()

    return (
        deleted_interests  # Now returning deleted interests instead of remaining ones
    )
