from fastapi import APIRouter

from app.api.routes import (
    items,
    login,
    private,
    university,
    users,
    utils,
    education,
    works,
    interests,
    user_interests,
    activity,
    user_activity,
    chat_message_history,
    highschool,
    recommendations,
    subscription,
    uni_dashboard,
    essay_genie,
    sat_questions, 
    sat_attempts,
    counselor,
)

from app.core.config import settings

api_router = APIRouter()
# Added comments router here, coz we'll eventually have Routers in Alphabetical order
api_router.include_router(counselor.comments.router)
api_router.include_router(counselor.counselor_students.router)
api_router.include_router(counselor.tasks.router)
api_router.include_router(counselor.task_categories.router)
api_router.include_router(counselor.task_types.router)

api_router.include_router(login.router)
api_router.include_router(users.router)

api_router.include_router(utils.router)

api_router.include_router(items.router)
api_router.include_router(education.router)
api_router.include_router(works.router)

api_router.include_router(interests.router)
api_router.include_router(user_interests.router)

api_router.include_router(activity.router)
api_router.include_router(user_activity.router)
api_router.include_router(chat_message_history.router)

api_router.include_router(highschool.router)

api_router.include_router(university.router)
api_router.include_router(recommendations.router)
api_router.include_router(uni_dashboard.router)
api_router.include_router(subscription.router)
api_router.include_router(essay_genie.router)
api_router.include_router(sat_questions.router)
api_router.include_router(sat_attempts.router)


if settings.ENVIRONMENT == "local":
    api_router.include_router(private.router)
