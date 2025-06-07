import uuid
from datetime import datetime, timezone
from typing import Annotated, Any

from fastapi import APIRouter, Depends, HTTPException, Body, BackgroundTasks, Query
from sqlalchemy.orm import Session
from sqlmodel import col, delete, func, select

from app import crud
from app.api.deps import (
    CurrentUser,
    SessionDep,
    get_current_active_superuser,
    get_current_user,
    get_db,
)
from app.api.routes.recommendations import trigger_recommendation_engine
from app.core.config import settings
from app.core.security import get_password_hash, verify_password
from app.models.user import (
    Item,
    Message,
    UpdatePassword,
    User,
    UserCreate,
    UserGridResponse,
    UserPublic,
    UserRegister,
    UsersPublic,
    UserUpdate,
    UserUpdateMe,
    UserRoleActionRequest,
)
from app.models.user_role import UserRole
from app.models.usersmodel import UserPublicComplete
from app.utils import generate_new_account_email, send_email

router = APIRouter(prefix="/users", tags=["users"])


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

    user = crud.create_user(session=session, user_create=user_in)
    if settings.emails_enabled and user_in.email:
        email_data = generate_new_account_email(
            email_to=user_in.email, username=user_in.email, password=user_in.password
        )
        send_email(
            email_to=user_in.email,
            subject=email_data.subject,
            html_content=email_data.html_content,
        )
    return user


@router.patch("/me", response_model=UserPublic)
def update_user_me(
    *, session: SessionDep, user_in: UserUpdateMe, current_user: CurrentUser
) -> Any:
    """
    Update own user.
    """
    if user_in.first_name and not user_in.first_name.isalpha():
        raise HTTPException(
            status_code=400, detail="First name must be alphabetic characters"
        )
    if user_in.last_name and not user_in.last_name.isalpha():
        raise HTTPException(
            status_code=400, detail="Last name must be alphabetic characters"
        )        
    if user_in.phone_number and not user_in.phone_number.isdigit():
        raise HTTPException(
            status_code=400, detail="Phone number must be numeric characters"
        )    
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


@router.get("/me", response_model=UserPublic)
def read_user_me(session: SessionDep,current_user: CurrentUser) -> Any:
    """
    Get current user.
    """
    user = session.exec(select(User).where(User.id == current_user.id)).first()
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")

    return user



@router.get("/complete", response_model=UserPublicComplete)
def read_user_complete(session: SessionDep,current_user: CurrentUser) -> Any:
    """
    Get current user.
    """
    print(current_user)
    user = session.exec(select(User).where(User.id == current_user.id)).first()
    print(user)
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")

    return user

@router.delete("/me", response_model=Message)
def delete_user_me(session: SessionDep, current_user: CurrentUser) -> Any:
    """
    Delete own user.
    """
    if "SUPERUSER" in [role.role for role in current_user.roles]:
        raise HTTPException(
            status_code=403, detail="Super users are not allowed to delete themselves"
        )
    statement = delete(Item).where(col(Item.owner_id) == current_user.id)
    session.exec(statement)  # type: ignore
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
    if user_in.first_name and not user_in.first_name.isalpha():
        raise HTTPException(
            status_code=400, detail="First name must be alphabetic characters"
        )
    if user_in.last_name and not user_in.last_name.isalpha():
        raise HTTPException(
            status_code=400, detail="Last name must be alphabetic characters"
        )        
            
    user_create = UserCreate.model_validate(user_in)
    user = crud.create_user(session=session, user_create=user_create)
    return user

@router.get("/grid", response_model=UserGridResponse)
def read_users_grid(
    role: str = "all",
    name: str = Query(None, description="Search users by first name"),  # <<< Added filter param
    skip: int = 0, limit: int = 100,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
) -> Any:
    
    accepted_roles = ["STAFF", "SUPERUSER"]
    if not any(role.role in accepted_roles for role in current_user.roles):
        raise HTTPException(status_code=403, detail="You are not authorized to access this resource")

    if role == "all":
        statement = select(User, UserRole.role).join(UserRole, isouter=True)
        count_statement = select(func.count()).select_from(User)
    elif role not in ["STAFF", "STUDENT", "PARENT", "SUPERUSER"]:
        raise HTTPException(status_code=400, detail="Invalid role")
    else:
        statement = select(User, UserRole.role).join(UserRole, isouter=True)\
            .where(User.roles.any(func.lower(UserRole.role) == role.lower()))
        count_statement = select(func.count()).select_from(User)\
            .where(User.roles.any(func.lower(UserRole.role) == role.lower()))

    #  Apply first_name filter if present
    if name:
        name_filter = f"%{name.lower()}%"
        statement = statement.where(func.lower(User.first_name).ilike(name_filter) | func.lower(User.last_name).ilike(name_filter))
        count_statement = count_statement.where(func.lower(User.first_name).ilike(name_filter) | func.lower(User.last_name).ilike(name_filter))

    #  Apply pagination at the end (once only)
    statement = statement.offset(skip).limit(limit)

    #  Execute queries
    count = db.execute(count_statement).scalar()
    users = db.execute(statement).all()

    users_list = []
    for user, role in users:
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
            "stripe_customer_id": user.stripe_customer_id,
            "stripe_subscription_status": user.stripe_subscription_status,
            "is_active": user.is_active,
            "roles": set([r.role for r in user.roles])
        }
        if user_dict["id"] not in [u["id"] for u in users_list]:
            users_list.append(user_dict)

    #  Return paginated response
    return UserGridResponse(
        data=users_list,
        count=len(users_list),
        page=(skip // limit) + 1,
        total_pages=(count + limit - 1) // limit,
        total_count=count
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
    if "SUPERUSER" not in [role.role for role in current_user.roles]:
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
    if user_in.first_name and not user_in.first_name.isalpha():
        raise HTTPException(
            status_code=400, detail="First name must be alphabetic characters"
        )
    if user_in.phone_number and not user_in.phone_number.isdigit():
        raise HTTPException(
            status_code=400, detail="Phone number must be numeric characters"
        ) 
    if user_in.last_name and not user_in.last_name.isalpha():
        raise HTTPException(
            status_code=400, detail="Last name must be alphabetic characters"
        )    
    db_user = crud.update_user(session=session, db_user=db_user, user_in=user_in)
    return db_user


@router.delete("/{user_id}", dependencies=[Depends(get_current_active_superuser)])
def delete_user(
    session: SessionDep, current_user: CurrentUser, user_id: uuid.UUID
) -> Message:
    """
    Delete a user.
    """
    user = session.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if user == current_user:
        raise HTTPException(
            status_code=403, detail="Super users are not allowed to delete themselves"
        )
    statement = delete(Item).where(col(Item.owner_id) == user_id)
    session.exec(statement)  # type: ignore
    session.delete(user)
    session.commit()
    return Message(message="User deleted successfully")

@router.post("/role/action", response_model=UserPublic)
def user_role_action(
    request: UserRoleActionRequest,
    session : Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    """
    Assign or unassign a role to a user.
    """

    user_id = request.user_id
    role = request.role
    action = request.action

    if "SUPERUSER" not in [role.role for role in current_user.roles]:
        raise HTTPException(status_code=403, detail="Not authorized")
    if role == "SUPERUSER":
        raise HTTPException(status_code=400, detail="Operation not allowed on SUPERUSER role")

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
    
    user.submitted_at = datetime.now(timezone.utc) # Setting the submit_date to current UTC time

    session.add(user)
    session.commit()
    session.refresh(user)
    return {"message": "Submit data updated successfully", "user": user}

@router.post("/users/state", response_model=User, response_model_exclude={"hashed_password"})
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

@router.post("/users/preference", response_model=User, response_model_exclude={"hashed_password"})
def update_user_preference(
    session: SessionDep, 
    current_user: CurrentUser, 
    background_tasks: BackgroundTasks,
    new_preference: Annotated[str, Body()]  # Form is used to get the value from the form data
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

@router.get("/users/preferences")
def read_user_preference(session: SessionDep, current_user: CurrentUser):
    user = session.exec(select(User).where(User.id == current_user.id)).first()
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")
    
    return user.preference
