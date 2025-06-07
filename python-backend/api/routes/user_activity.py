from typing import List
import uuid
from fastapi import APIRouter, HTTPException
from sqlmodel import select, delete
from app.api.deps import SessionDep, CurrentUser
from app.models.activity import Activity
from app.models.user_activity import ActivityResponse, UserActivity

router = APIRouter(prefix="/user-activity", tags=["user-activity"])

@router.post("/select", response_model=List[ActivityResponse])

def select_activities(
    activity_ids: List[uuid.UUID], session: SessionDep, current_user: CurrentUser
):
    """
    user can select activities. Returns the selected activities.
    """
    activities = session.exec(select(Activity).where(Activity.id.in_(activity_ids))).all()
    if not activities:
        raise HTTPException(status_code=404, detail="No valid activities found")

    for activity in activities:
        user_activity = UserActivity(user_id=current_user.id, id=activity.id)
        session.add(user_activity)

    session.commit()
    # # session.refresh(user_interest)  # Ensure the DB changes are reflected
    # print("Returning interests:", interests)  # Debugging log
    return activities

@router.get("/me", response_model=List[Activity])
def get_user_activities(session: SessionDep, current_user: CurrentUser):
    """
    Returns the activities selected by the current user.
    """
    statement = (
        select(Activity)
        .join(UserActivity, )
        .where(UserActivity.user_id == current_user.id)
    )
    return session.exec(statement).all()


@router.delete("/unselect", response_model=List[ActivityResponse])
def unselect_activity(
    activity_ids: List[uuid.UUID], session: SessionDep, current_user: CurrentUser
):
    """
    User can unselect activity. Returns the deleted activities.
    """
    # Fetch the activities before deleting
    deleted_activities = session.exec(
        select(Activity)
        .join(UserActivity)
        .where(UserActivity.user_id == current_user.id)
        .where(UserActivity.id.in_(activity_ids))  # Corrected condition
     ).all()

    if not deleted_activities:
        raise HTTPException(status_code=404, detail="No matching activity found")

    # Perform deletion
    session.exec(
        delete(UserActivity)
        .where(UserActivity.user_id == current_user.id)
        .where(UserActivity.id.in_(activity_ids))
   )
    session.commit()

    return deleted_activities  # Now returning deleted interests instead of remaining ones






