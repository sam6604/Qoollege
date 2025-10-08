import uuid
from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, Query
from sqlmodel import Session, case, func, select

from app.api.deps import get_db, staff_or_superuser
from app.constants.university_status import UniversityStatus
from app.constants.user_role import UserRole as UserRoleConstants
from app.models.university import University
from app.models.user import User
from app.models.user_role import UserRole

router = APIRouter(
    prefix="/university/dashboard",
    tags=["Admin University Dashboard"],
    dependencies=[Depends(staff_or_superuser)],
)


# 1. University Summary
@router.get("/summary")
def get_university_summary(session: Session = Depends(get_db)):
    total_scraped = session.exec(select(func.count()).select_from(University)).one()
    total_assigned = session.exec(
        select(func.count()).where(University.assigned_to.is_not(None))
    ).one()
    requested_for_approval = session.exec(
        select(func.count()).where(
            University.status == UniversityStatus.PENDING_APPROVAL
        )
    ).one()
    published_universities = session.exec(
        select(func.count()).where(University.status == UniversityStatus.PUBLISHED)
    ).one()
    return {
        "total_scraped": total_scraped,
        "total_assigned": total_assigned,
        "requested_for_approval": requested_for_approval,
        "published_universities": published_universities,
    }


# 2. User Assignment Table
@router.get("/user-assignment-table")
def get_user_assignment_table(session: Session = Depends(get_db)):
    users = session.exec(
        select(User).where(User.roles.any(UserRole.role == UserRoleConstants.STAFF))
    ).all()
    result = []
    for user in users:
        assigned = session.exec(
            select(func.count()).where(University.assigned_to == user.id)
        ).one()
        in_review = session.exec(
            select(func.count()).where(
                University.assigned_to == user.id,
                University.status == UniversityStatus.PENDING_APPROVAL,
            )
        ).one()
        published = session.exec(
            select(func.count()).where(
                University.assigned_to == user.id,
                University.status == UniversityStatus.PUBLISHED,
            )
        ).one()
        result.append(
            {
                "validator": f"{user.first_name} {user.last_name}"
                if user.first_name and user.last_name
                else "Unnamed User",
                "assigned": assigned,
                "in_review": in_review,
                "published": published,
            }
        )
    return result


# 3. Assignment Heatmap
@router.get("/assignment-heatmap")
def get_assignment_heatmap(
    start_date: str | None = Query(None, description="Start date in YYYY-MM-DD format"),
    end_date: str | None = Query(None, description="End date in YYYY-MM-DD format"),
    session: Session = Depends(get_db),
):
    users = session.exec(
        select(User).where(User.roles.any(UserRole.role == UserRoleConstants.STAFF))
    ).all()

    # Parse dates if provided, otherwise use defaults
    if start_date:
        start_date = datetime.strptime(start_date, "%Y-%m-%d")
    else:
        start_date = datetime.now() - timedelta(days=14)

    if end_date:
        end_date = datetime.strptime(end_date, "%Y-%m-%d")
    else:
        end_date = datetime.now()

    # Ensure end_date is not before start_date
    if end_date < start_date:
        end_date = start_date + timedelta(days=14)

    days = (end_date - start_date).days + 1
    result = []
    for user in users:
        daily = []
        for i in range(days):
            day = start_date + timedelta(days=i)
            next_day = day + timedelta(days=1)
            count = session.exec(
                select(func.count()).where(
                    University.assigned_to == user.id,
                    University.created_at >= day,
                    University.created_at < next_day,
                )
            ).one()
            daily.append(count)
        result.append(
            {
                "validator": f"{user.first_name} {user.last_name}"
                if user.first_name and user.last_name
                else "Unnamed User",
                "daily": daily,
            }
        )
    return result


# 4. State-Level Breakdown
@router.get("/state-level-breakdown")
def get_state_level_breakdown(session: Session = Depends(get_db)):
    query = select(
        University.state,
        func.count().label("total_scraped"),
        func.sum(
            case((University.status == UniversityStatus.PUBLISHED, 1), else_=0)
        ).label("published"),
    ).group_by(University.state)

    results = session.exec(query).all()
    return [
        {"state": state, "total_scraped": total, "published": published}
        for state, total, published in results
    ]


# 5. State Metrics (same as above, for bar chart)
@router.get("/state-metrics")
def get_state_metrics(session: Session = Depends(get_db)):
    return get_state_level_breakdown(session)


# 6. Daily Run-Rate (Overall)
@router.get("/daily-run-rate")
def get_daily_run_rate(days: int = Query(30), session: Session = Depends(get_db)):
    today = datetime.now().date()
    result = []
    for i in range(days):
        day = today - timedelta(days=days - i - 1)
        next_day = day + timedelta(days=1)
        scraped = session.exec(
            select(func.count()).where(
                University.created_at >= day, University.created_at < next_day
            )
        ).one()
        published = session.exec(
            select(func.count()).where(
                University.status == UniversityStatus.PUBLISHED,
                University.updated_at >= day,
                University.updated_at < next_day,
            )
        ).one()
        result.append({"date": str(day), "scraped": scraped, "published": published})
    return result


# 7. Validator Daily Publish Rate
@router.get("/validator-daily-publish-rate")
def get_validator_daily_publish_rate(
    user_id: uuid.UUID = Query(..., description="User ID to filter by"),
    start_date: str | None = Query(None, description="Start date in YYYY-MM-DD format"),
    end_date: str | None = Query(None, description="End date in YYYY-MM-DD format"),
    session: Session = Depends(get_db),
):
    user = session.exec(select(User).where(User.id == user_id)).one()

    # Parse dates if provided, otherwise use defaults
    if start_date:
        start_date = datetime.strptime(start_date, "%Y-%m-%d")
    else:
        start_date = datetime.now() - timedelta(days=14)

    if end_date:
        end_date = datetime.strptime(end_date, "%Y-%m-%d")
    else:
        end_date = datetime.now()

    # Ensure end_date is not before start_date
    if end_date < start_date:
        end_date = start_date + timedelta(days=14)

    days = (end_date - start_date).days + 1
    result = []
    daily = []
    for i in range(days):
        day = start_date + timedelta(days=i)
        next_day = day + timedelta(days=1)
        count = session.exec(
            select(func.count()).where(
                University.assigned_to == user.id,
                University.status == UniversityStatus.PUBLISHED,
                University.updated_at >= day,
                University.updated_at < next_day,
            )
        ).one()
        daily.append(count)
        result.append(
            {
                "validator": f"{user.first_name} {user.last_name}"
                if user.first_name and user.last_name
                else "Unnamed User",
                "daily": daily,
            }
        )
    return result


# 8. Daily Averages
@router.get("/daily-averages")
def get_daily_averages(days: int = Query(7), session: Session = Depends(get_db)):
    today = datetime.now().date()
    new_university_total = 0
    published_university_total = 0
    for i in range(days):
        day = today - timedelta(days=days - i - 1)
        next_day = day + timedelta(days=1)
        new_university_total += session.exec(
            select(func.count()).where(
                University.created_at >= day, University.created_at < next_day
            )
        ).one()
        published_university_total += session.exec(
            select(func.count()).where(
                University.status == UniversityStatus.PUBLISHED,
                University.updated_at >= day,
                University.updated_at < next_day,
            )
        ).one()
    return {
        "new_university_daily_avg": new_university_total // days,
        "published_university_daily_avg": published_university_total // days,
    }


# 9. Publish Rate
@router.get("/publish-rate")
def get_publish_rate(days: int = Query(7), session: Session = Depends(get_db)):
    today = datetime.now().date()
    scraped_total = 0
    published_total = 0
    for i in range(days):
        day = today - timedelta(days=days - i - 1)
        next_day = day + timedelta(days=1)
        scraped_total += session.exec(
            select(func.count()).where(
                University.created_at >= day, University.created_at < next_day
            )
        ).one()
        published_total += session.exec(
            select(func.count()).where(
                University.status == UniversityStatus.PUBLISHED,
                University.updated_at >= day,
                University.updated_at < next_day,
            )
        ).one()
    publish_rate = (published_total / scraped_total * 100) if scraped_total else 0
    status = "Moderate"
    if publish_rate > 80:
        status = "Good"
    elif publish_rate < 50:
        status = "Low"
    return {"publish_rate": round(publish_rate, 2), "status": status}
