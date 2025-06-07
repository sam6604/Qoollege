from typing import Optional
from app.models.user import UserBase
from app.models.education import EducationPublic
from app.models.user_activity import UserActivity
from app.models.user_interest import UserInterestPublic
from app.models.work import Work


class UserPublicComplete(UserBase):
    about: Optional[str] = None  # Add about field here
    date_of_birth: Optional[str] = None
    phone_number: Optional[str] = None
    gender: Optional[str] = None
    state: Optional[str] = None # New field added
    preference: Optional[str] = None # New field added
    educations: list[EducationPublic] = []
    user_interests: list[UserInterestPublic] = []
    user_activities: list[UserActivity] = []
    works: list[Work] = []
   