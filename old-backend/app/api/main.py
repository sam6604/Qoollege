from fastapi import APIRouter

from app.api.routes import (
    admin_piqs,
    chat_message_history,
    counselor,
    education,
    essay_genie,
    flat_fee_pricing_rules,
    highschool,
    interests,
    login,
    parent_student_invitation,
    pricing_rules,
    private,
    questions,
    recommendations,
    subscription,
    test_analytics,
    test_data,
    test_scoring,
    test_stats,
    tests,
    themes,
    uni_dashboard,
    university,
    user_interests,
    users,
    utils,
    works,
)
from app.core.config import settings

api_router = APIRouter()

api_router.include_router(admin_piqs.router)
api_router.include_router(chat_message_history.router)
api_router.include_router(counselor.comments.router)
api_router.include_router(counselor.counselor_students.router)
api_router.include_router(counselor.default_tasks.router)
api_router.include_router(counselor.task_categories.router)
api_router.include_router(counselor.task_types.router)
api_router.include_router(counselor.tasks.router)
api_router.include_router(education.router)
api_router.include_router(essay_genie.router)
api_router.include_router(flat_fee_pricing_rules.router)
api_router.include_router(highschool.router)
api_router.include_router(interests.router)
api_router.include_router(login.router)
api_router.include_router(parent_student_invitation.router)
api_router.include_router(pricing_rules.router)
api_router.include_router(questions.router)
api_router.include_router(recommendations.router)
api_router.include_router(subscription.router)
api_router.include_router(test_analytics.router)
api_router.include_router(test_data.router)
api_router.include_router(test_scoring.router)
api_router.include_router(test_stats.router)
api_router.include_router(tests.router)
api_router.include_router(uni_dashboard.router)
api_router.include_router(university.router)
api_router.include_router(user_interests.router)
api_router.include_router(users.router)
api_router.include_router(utils.router)
api_router.include_router(works.router)
api_router.include_router(themes.router)


if settings.ENVIRONMENT == "local":
    api_router.include_router(private.router)
