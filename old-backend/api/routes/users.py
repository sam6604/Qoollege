import uuid
from datetime import datetime, timezone
from typing import Annotated, Any

from fastapi import APIRouter, BackgroundTasks, Body, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlmodel import func, select

from app import crud
from app.api.deps import (
    CurrentUser,
    SessionDep,
    get_current_active_superuser,
    get_current_user,
    get_db,
)
from app.api.routes.recommendations import trigger_recommendation_engine
from app.constants.user_role import UserRole as UserRoleConstants
from app.core.config import settings
from app.core.security import get_password_hash, verify_password
from app.cruds.user import user as user_crud
from app.models.user import (
    Message,
    UpdateGrade,
    UpdatePassword,
    User,
    UserGridResponse,
    UserPublic,
    UserRoleActionRequest,
    UsersPublic,
    UserUpdateMe,
)
from app.models.user_role import UserRole
from app.models.usersmodel import UserPublicComplete
from app.schemas.user import UserCreate, UserRegister, UserRoleSelection, UserUpdate
from app.services.email import email_service
from app.utilities import generate_new_account_email

router = APIRouter(prefix="/users", tags=["Users"])


@router.get(
    "/",
    dependencies=[Depends(get_current_active_superuser)],
    response_model=UsersPublic,
)
def read_users(session: SessionDep, skip: int = 0, limit: int = 100) -> Any:
    """
    Retrieve users.
    """

    count_statement = select(func.count()).select_from(User)
    count = session.exec(count_statement).one()

    statement = select(User).offset(skip).limit(limit)
    users = session.exec(statement).all()

    return UsersPublic(data=users, count=count)


@router.post(
    "/", dependencies=[Depends(get_current_active_superuser)], response_model=UserPublic
)
def create_user(*, session: SessionDep, user_in: UserCreate) -> Any:
    """
    Create new user.
    """
    user = crud.get_user_by_email(session=session, email=user_in.email)
    if user:
        raise HTTPException(
            status_code=400,
            detail="The user with this email already exists in the system.",
        )

    user = user_crud.create_with_role(session, user_in)

    if settings.emails_enabled and user_in.email:
        try:
            email_data = generate_new_account_email(
                email_to=user_in.email,
                username=user_in.email,
                password=user_in.password,
            )

            email_service.send_email(
                to=user_in.email,
                subject=email_data.subject,
                html_content=email_data.html_content,
            )
        except Exception:
            raise HTTPException(status_code=500, detail="Invalid Email address")
    return user


@router.post("/user/role-selection")
def user_role_selection(
    *,
    session: SessionDep,
    req: UserRoleSelection = Body(...),
    current_user: CurrentUser,
) -> Any:
    """
    Assign or unassign a role to a user.
    """

    if req.role not in (UserRoleConstants.STUDENT, UserRoleConstants.PARENT):
        raise HTTPException(status_code=400, detail="Invalid role")

    user = session.exec(select(User).where(User.id == current_user.id)).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    # 2️⃣ Fetch all existing role records
    role_rows = session.exec(
        select(UserRole).where(UserRole.user_id == current_user.id)
    ).all()

    # A: Already has this role → error
    if any(r.role == req.role for r in role_rows):
        raise HTTPException(status_code=400, detail="Role already assigned")

    # B: Has a placeholder with NULL → update it
    null_row = next((r for r in role_rows if r.role is None or r.role == ""), None)
    if null_row:
        null_row.role = req.role
        session.add(null_row)
    else:
        # C: Truly new assignment → create
        session.add(UserRole(user_id=current_user.id, role=req.role))

    session.commit()
    session.refresh(user)
    return user


@router.patch("/me", response_model=UserPublic)
def update_user_me(
    *, session: SessionDep, user_in: UserUpdateMe, current_user: CurrentUser
) -> Any:
    """
    Update own user.
    """
    if user_in.first_name in [None, ""]:
        raise HTTPException(status_code=400, detail="Invalid first name.")
    if user_in.last_name in [None, ""]:
        raise HTTPException(status_code=400, detail="Invalid last name.")
    if user_in.phone_number and not user_in.phone_number.isdigit():
        raise HTTPException(
            status_code=400, detail="Phone number must be numeric characters"
        )
    if user_in.phone_number:
        existing_user = session.exec(
            select(User).where(
                User.phone_number == user_in.phone_number,
                User.id != current_user.id,  # Exclude current user
            )
        ).first()
        if existing_user:
            raise HTTPException(status_code=400, detail="Phone number already exists")
    user_data = user_in.model_dump(exclude_unset=True)
    if user_in.onboarding:
        current_user.state = "basic"  # Set your target state

    current_user.sqlmodel_update(user_data)
    session.add(current_user)
    session.commit()
    session.refresh(current_user)
    return current_user


@router.patch("/me/password", response_model=Message)
def update_password_me(
    *, session: SessionDep, body: UpdatePassword, current_user: CurrentUser
) -> Any:
    """
    Update own password.
    """
    if not verify_password(body.current_password, current_user.hashed_password):
        raise HTTPException(status_code=400, detail="Incorrect password")
    if body.current_password == body.new_password:
        raise HTTPException(
            status_code=400, detail="New password cannot be the same as the current one"
        )
    hashed_password = get_password_hash(body.new_password)
    current_user.hashed_password = hashed_password
    session.add(current_user)
    session.commit()
    return Message(message="Password updated successfully")


@router.patch("/me/grade", response_model=UserPublic)
def update_grade_me(
    *, session: SessionDep, body: UpdateGrade, current_user: CurrentUser
) -> Any:
    """
    Update own grade.
    """
    current_user.current_grade = body.current_grade
    session.add(current_user)
    session.commit()
    session.refresh(current_user)
    return current_user


@router.get("/me", response_model=UserPublic)
def read_user_me(session: SessionDep, current_user: CurrentUser) -> Any:
    """
    Get current user.
    """
    user = session.exec(select(User).where(User.id == current_user.id)).first()
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")

    return user


@router.get("/complete", response_model=UserPublicComplete)
def read_user_complete(session: SessionDep, current_user: CurrentUser) -> Any:
    """
    Get current user.
    """
    user = user_crud.get(session, current_user.id)
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")

    return user


@router.delete("/me", response_model=Message)
def delete_user_me(session: SessionDep, current_user: CurrentUser) -> Any:
    """
    Delete own user.
    """
    if UserRoleConstants.SUPERUSER in [role.role for role in current_user.roles]:
        raise HTTPException(
            status_code=403, detail="Super users are not allowed to delete themselves"
        )
    session.delete(current_user)
    session.commit()
    return Message(message="User deleted successfully")


@router.post("/signup", response_model=UserPublic)
def register_user(session: SessionDep, user_in: UserRegister) -> Any:
    """
    Create new user without the need to be logged in.
    """
    user = crud.get_user_by_email(session=session, email=user_in.email)
    if user:
        raise HTTPException(
            status_code=400,
            detail="The user with this email already exists in the system",
        )
    if user_in.first_name in [None, ""]:
        raise HTTPException(status_code=400, detail="Invalid first name.")
    if user_in.last_name in [None, ""]:
        raise HTTPException(status_code=400, detail="Invalid last name.")

    user_create = UserCreate.model_validate(user_in)
    user = user_crud.create_with_role(session, user_create)
    if settings.emails_enabled and user_in.email:
        try:
            email_data = generate_new_account_email(
                email_to=user_in.email,
                username=user_in.email,
                password=user_in.password,
            )
            email_service.send_email(
                to=user_in.email,
                subject=email_data.subject,
                html_content=email_data.html_content,
            )
        except Exception:
            raise HTTPException(status_code=500, detail="Invalid Email address")
    return user


@router.get("/grid", response_model=UserGridResponse)
def read_users_grid(
    role: str = "all",
    name: str = Query(
        None, description="Search users by first name, last name, or email"
    ),  # <<< Added filter param
    skip: int = 0,
    limit: int = 100,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Any:
    accepted_roles = [UserRoleConstants.STAFF, UserRoleConstants.SUPERUSER]
    if not any(role.role in accepted_roles for role in current_user.roles):
        raise HTTPException(
            status_code=403, detail="You are not authorized to access this resource"
        )

    if role == "all":
        statement = select(User, UserRole.role).join(UserRole, isouter=True)
        count_statement = select(func.count()).select_from(User)
    elif role not in [
        UserRoleConstants.STAFF,
        UserRoleConstants.STUDENT,
        UserRoleConstants.PARENT,
        UserRoleConstants.SUPERUSER,
    ]:
        raise HTTPException(status_code=400, detail="Invalid role")
    else:
        statement = (
            select(User, UserRole.role)
            .join(UserRole, isouter=True)
            .where(User.roles.any(func.lower(UserRole.role) == role.lower()))
        )
        count_statement = (
            select(func.count())
            .select_from(User)
            .where(User.roles.any(func.lower(UserRole.role) == role.lower()))
        )

    #  Apply name/email filter if present
    if name:
        name_filter = f"%{name.lower()}%"
        statement = statement.where(
            func.lower(User.first_name).ilike(name_filter)
            | func.lower(User.last_name).ilike(name_filter)
            | func.lower(User.email).ilike(name_filter)
        )
        count_statement = count_statement.where(
            func.lower(User.first_name).ilike(name_filter)
            | func.lower(User.last_name).ilike(name_filter)
            | func.lower(User.email).ilike(name_filter)
        )

    #  Order by submitted_at (newest first) and apply pagination
    statement = statement.order_by(User.submitted_at.desc()).offset(skip).limit(limit)

    #  Execute queries
    count = db.execute(count_statement).scalar()
    users = db.execute(statement).all()

    # Import models for counts
    from app.models.recommendation import Recommendation
    from app.models.chat_messeage_history import ChatMessage
    from app.models.piq_essay import PIQSubmission

    # Get all user IDs from the current page
    user_ids = [user.id for user, _ in users]
    
    # Fetch all counts in 3 efficient queries instead of N queries per user
    recommendations_counts = dict(db.execute(
        select(Recommendation.user_id, func.count(Recommendation.id))
        .where(Recommendation.user_id.in_(user_ids))
        .group_by(Recommendation.user_id)
    ).all())
    
    ollie_conversations_counts = dict(db.execute(
        select(ChatMessage.user_id, func.count(ChatMessage.id))
        .where(
            ChatMessage.user_id.in_(user_ids), 
            ChatMessage.sender == "user",
            ChatMessage.user_id.is_not(None)  # Exclude null user_ids
        )
        .group_by(ChatMessage.user_id)
    ).all())
    
    essay_submissions_counts = dict(db.execute(
        select(PIQSubmission.user_id, func.count(PIQSubmission.id))
        .where(PIQSubmission.user_id.in_(user_ids))
        .group_by(PIQSubmission.user_id)
    ).all())
    

    users_list = list()
    for user, role in users:
        # Get counts from the pre-fetched dictionaries
        recommendations_count = recommendations_counts.get(user.id, 0)
        ollie_conversations_count = ollie_conversations_counts.get(user.id, 0)
        essay_submissions_count = essay_submissions_counts.get(user.id, 0)
        
        user_dict = {
            "id": user.id,
            "first_name": user.first_name,
            "last_name": user.last_name,
            "email": user.email,
            "parent_email": user.parent_email,
            "about": user.about,
            "date_of_birth": user.date_of_birth,
            "phone_number": user.phone_number,
            "google_id": user.google_id,
            "gender": user.gender,
            "state": user.state,
            "current_grade": user.current_grade,
            "stripe_customer_id": user.stripe_customer_id,
            "stripe_subscription_status": user.stripe_subscription_status,
            "is_active": user.is_active,
            "submitted_at": user.submitted_at,
            "roles": [r.role for r in user.roles],
            "recommendations_count": recommendations_count,
            "ollie_conversations_count": ollie_conversations_count,
            "essay_submissions_count": essay_submissions_count,
        }
        if user_dict["id"] not in [u["id"] for u in users_list]:
            users_list.append(user_dict)

    #  Return paginated response
    return UserGridResponse(
        data=users_list,
        count=len(users_list),
        page=(skip // limit) + 1,
        total_pages=(count + limit - 1) // limit,
        total_count=count,
    )


@router.get("/{user_id}", response_model=UserPublic)
def read_user_by_id(
    user_id: uuid.UUID, session: SessionDep, current_user: CurrentUser
) -> Any:
    """
    Get a specific user by id.
    """
    user = session.get(User, user_id)
    if user == current_user:
        return user
    if UserRoleConstants.SUPERUSER not in [role.role for role in current_user.roles]:
        raise HTTPException(
            status_code=403,
            detail="The user doesn't have enough privileges",
        )
    return user


@router.patch(
    "/{user_id}",
    dependencies=[Depends(get_current_active_superuser)],
    response_model=UserPublic,
)
def update_user(
    *,
    session: SessionDep,
    user_id: uuid.UUID,
    user_in: UserUpdate,
) -> Any:
    """
    Update a user.
    """

    db_user = session.get(User, user_id)
    if not db_user:
        raise HTTPException(
            status_code=404,
            detail="The user with this id does not exist in the system",
        )
    if user_in.email:
        existing_user = crud.get_user_by_email(session=session, email=user_in.email)
        if existing_user and existing_user.id != user_id:
            raise HTTPException(
                status_code=409, detail="User with this email already exists"
            )
    if user_in.first_name in [None, ""]:
        raise HTTPException(status_code=400, detail="Invalid first name.")
    if user_in.phone_number and not user_in.phone_number.isdigit():
        raise HTTPException(
            status_code=400, detail="Phone number must be numeric characters"
        )
    if user_in.phone_number:
        existing_user = session.exec(
            select(User).where(
                User.phone_number == user_in.phone_number,
                User.id != user_id,  # Exclude current user
            )
        ).first()
        if existing_user:
            raise HTTPException(status_code=400, detail="Phone number already exists")
    if user_in.last_name in [None, ""]:
        raise HTTPException(status_code=400, detail="Invalid last name.")
    db_user = crud.update_user(session=session, db_user=db_user, user_in=user_in)
    return db_user


@router.patch(
    "/{user_id}/grade",
    dependencies=[Depends(get_current_active_superuser)],
    response_model=UserPublic,
)
def update_user_grade(
    *,
    session: SessionDep,
    user_id: uuid.UUID,
    body: UpdateGrade,
) -> Any:
    """
    Update a user's grade (admin only).
    """
    db_user = session.get(User, user_id)
    if not db_user:
        raise HTTPException(
            status_code=404,
            detail="The user with this id does not exist in the system",
        )

    db_user.current_grade = body.current_grade
    session.add(db_user)
    session.commit()
    session.refresh(db_user)
    return db_user


@router.delete("/{user_id}", dependencies=[Depends(get_current_active_superuser)])
def delete_user(
    session: SessionDep, current_user: CurrentUser, user_id: uuid.UUID
) -> Message:
    """
    Delete a user and all associated data.
    """
    user = session.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if user == current_user:
        raise HTTPException(
            status_code=403, detail="Super users are not allowed to delete themselves"
        )
    
    try:
        # Handle University relationships - assign to current user (who is deleting)
        from app.models.university import University
        
        # Update assigned universities - assign to current user
        assigned_unis = session.exec(
            select(University).where(University.assigned_to == user_id)
        ).all()
        for uni in assigned_unis:
            uni.assigned_to = current_user.id
            session.add(uni)
        
        # Update approved universities - assign to current user  
        approved_unis = session.exec(
            select(University).where(University.approved_by == user_id)
        ).all()
        for uni in approved_unis:
            uni.approved_by = current_user.id
            session.add(uni)
        
        # Update created universities - assign to current user
        created_unis = session.exec(
            select(University).where(University.created_by == user_id)
        ).all()
        for uni in created_unis:
            uni.created_by = current_user.id
            session.add(uni)
        
        # Update updated universities - assign to current user
        updated_unis = session.exec(
            select(University).where(University.updated_by == user_id)
        ).all()
        for uni in updated_unis:
            uni.updated_by = current_user.id
            session.add(uni)
        
        # Handle Task relationships - DELETE tasks
        from app.models.counselor.task import Task
        
        # Delete assigned tasks
        assigned_tasks = session.exec(
            select(Task).where(Task.assigned_to == user_id)
        ).all()
        for task in assigned_tasks:
            session.delete(task)
        
        # Delete created tasks
        created_tasks = session.exec(
            select(Task).where(Task.assigned_by == user_id)
        ).all()
        for task in created_tasks:
            session.delete(task)
        
        # Handle Test relationships - DELETE tests
        from app.models.test import Test
        
        # Delete created tests (using correct field name: created_by)
        created_tests = session.exec(
            select(Test).where(Test.created_by == user_id)
        ).all()
        for test in created_tests:
            session.delete(test)
        
        # Handle Comment relationships  
        from app.models.counselor.comment import Comment
        
        # Delete comments (as they're meaningless without author)
        comments = session.exec(
            select(Comment).where(Comment.author_id == user_id)
        ).all()
        for comment in comments:
            session.delete(comment)
        
        # Handle Recommendation relationships - DELETE recommendations and related data
        from app.models.recommendation import Recommendation, RecommendedUniversity
        
        # First delete all RecommendedUniversity records for this user's recommendations
        user_recommendations = session.exec(
            select(Recommendation).where(Recommendation.user_id == user_id)
        ).all()
        for recommendation in user_recommendations:
            # Delete all RecommendedUniversity records for this recommendation
            recommended_unis = session.exec(
                select(RecommendedUniversity).where(RecommendedUniversity.recommendation_id == recommendation.id)
            ).all()
            for recommended_uni in recommended_unis:
                session.delete(recommended_uni)
            
            # Delete the recommendation itself
            session.delete(recommendation)
        
        # Handle ParentStudent relationships
        from app.models.parent_student import ParentStudent
        
        # Delete parent relationships
        parent_rels = session.exec(
            select(ParentStudent).where(ParentStudent.parent_id == user_id)
        ).all()
        for rel in parent_rels:
            session.delete(rel)
        
        # Delete student relationships
        student_rels = session.exec(
            select(ParentStudent).where(ParentStudent.student_id == user_id)
        ).all()
        for rel in student_rels:
            session.delete(rel)
        
        # Handle PIQ-related data - Delete UserContextQNA records
        from app.models.piq_essay import PIQSubmission, UserContextQNA
        
        # Find all PIQSubmissions for this user
        user_piq_submissions = session.exec(
            select(PIQSubmission).where(PIQSubmission.user_id == user_id)
        ).all()
        
        # Delete all UserContextQNA records for these submissions
        for submission in user_piq_submissions:
            user_context_qnas = session.exec(
                select(UserContextQNA).where(UserContextQNA.piq_submission_id == submission.id)
            ).all()
            for qna in user_context_qnas:
                session.delete(qna)
        
        # Now delete the user - relationships with cascade_delete=True will be handled automatically
        session.delete(user)
        session.commit()
        
        return Message(message="User deleted successfully")
        
    except Exception as e:
        session.rollback()
        raise HTTPException(
            status_code=500, 
            detail=f"Failed to delete user: {str(e)}"
        )


@router.post("/role/action", response_model=UserPublic)
def user_role_action(
    request: UserRoleActionRequest,
    session: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    """
    Assign or unassign a role to a user.
    """

    user_id = request.user_id
    role = request.role
    action = request.action

    if UserRoleConstants.SUPERUSER not in [role.role for role in current_user.roles]:
        raise HTTPException(status_code=403, detail="Not authorized")
    if role == UserRoleConstants.SUPERUSER:
        raise HTTPException(
            status_code=400, detail="Operation not allowed on SUPERUSER role"
        )

    user = session.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    if action == "assign":
        if role in [r.role for r in user.roles]:
            raise HTTPException(status_code=400, detail="User already has this role")
        else:
            role_obj = UserRole(role=role, user_id=user.id)
            session.add(role_obj)

    elif action == "unassign":
        role_obj = session.query(UserRole).filter_by(user_id=user.id, role=role).first()
        if not role_obj:
            raise HTTPException(status_code=400, detail="User does not have this role")
        session.delete(role_obj)

    else:
        raise HTTPException(status_code=400, detail="Invalid action")

    session.commit()
    session.refresh(user)

    return user


@router.post("/users/submit")
def submit_user_data(session: SessionDep, current_user: CurrentUser):
    user = session.exec(select(User).where(User.id == current_user.id)).first()
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")

    user.submitted_at = datetime.now(
        timezone.utc
    )  # Setting the submit_date to current UTC time

    session.add(user)
    session.commit()
    session.refresh(user)
    return {"message": "Submit data updated successfully", "user": user}


@router.post(
    "/users/state", response_model=User, response_model_exclude={"hashed_password"}
)
def update_user_state(session: SessionDep, current_user: CurrentUser, new_state: str):
    user = session.exec(select(User).where(User.id == current_user.id)).first()
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")

    # Directly assign the new state
    user.state = new_state

    session.add(user)
    session.commit()
    session.refresh(user)

    return user


@router.post(
    "/users/preference", response_model=User, response_model_exclude={"hashed_password"}
)
def update_user_preference(
    session: SessionDep,
    current_user: CurrentUser,
    background_tasks: BackgroundTasks,
    new_preference: Annotated[
        str, Body()
    ],  # Form is used to get the value from the form data
):
    user = session.exec(select(User).where(User.id == current_user.id)).first()
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")

    # Update user preference
    user.preference = new_preference

    session.add(user)
    session.commit()
    session.refresh(user)

    # Simulate a long running task
    # check if the task is running in the background
    trigger_recommendation_engine(background_tasks, user.id, session)

    return user


@router.get("/debug/counts")
def debug_counts(db: Session = Depends(get_db)) -> Any:
    """Debug endpoint to check if data exists in tables"""
    from app.models.recommendation import Recommendation
    from app.models.chat_messeage_history import ChatMessage
    from app.models.piq_essay import PIQSubmission
    
    # Get sample data
    total_recommendations = db.execute(select(func.count(Recommendation.id))).scalar()
    total_chats = db.execute(select(func.count(ChatMessage.id))).scalar() 
    total_essays = db.execute(select(func.count(PIQSubmission.id))).scalar()
    
    # Get sample records
    sample_recommendation = db.execute(select(Recommendation).limit(1)).first()
    sample_chat = db.execute(select(ChatMessage).limit(1)).first()
    sample_essay = db.execute(select(PIQSubmission).limit(1)).first()
    
    return {
        "totals": {
            "recommendations": total_recommendations,
            "chats": total_chats, 
            "essays": total_essays
        },
        "samples": {
            "recommendation": {
                "id": str(sample_recommendation[0].id) if sample_recommendation else None,
                "user_id": str(sample_recommendation[0].user_id) if sample_recommendation else None
            } if sample_recommendation else None,
            "chat": {
                "id": str(sample_chat[0].id) if sample_chat else None,
                "user_id": str(sample_chat[0].user_id) if sample_chat else None,
                "sender": sample_chat[0].sender if sample_chat else None
            } if sample_chat else None,
            "essay": {
                "id": str(sample_essay[0].id) if sample_essay else None,
                "user_id": str(sample_essay[0].user_id) if sample_essay else None
            } if sample_essay else None
        }
    }


@router.get("/users/preferences")
def read_user_preference(session: SessionDep, current_user: CurrentUser):
    user = session.exec(select(User).where(User.id == current_user.id)).first()
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")

    return user.preference


@router.get("/admin/preferences/{user_id}")
def read_user_preferences_admin(session: SessionDep, current_user: CurrentUser, user_id: uuid.UUID):
    """
    Retrieve user preferences for a specific user (Admin only).
    """
    import json
    
    # Check if user has admin privileges
    user_roles = [role.role for role in current_user.roles]
    if UserRoleConstants.SUPERUSER not in user_roles and UserRoleConstants.STAFF not in user_roles:
        raise HTTPException(status_code=403, detail="Not enough permissions")

    user = session.exec(select(User).where(User.id == user_id)).first()
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")

    # Parse preference string as JSON if it exists
    if user.preference:
        try:
            return json.loads(user.preference)
        except json.JSONDecodeError:
            # If it's not valid JSON, return as is
            return {"raw_preference": user.preference}
    return {}
