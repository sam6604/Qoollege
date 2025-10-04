from app.models.education import EducationPublic
from app.models.user import UserBase
from app.models.user_interest import UserInterestPublic
from app.models.work import Work


class UserPublicComplete(UserBase):
    about: str | None = None  # Add about field here
    date_of_birth: str | None = None
    phone_number: str | None = None
    gender: str | None = None
    state: str | None = None  # New field added
    current_grade: int | None = None  # Student's current grade (9-12)
    preference: str | None = None  # New field added
    educations: list[EducationPublic] = []
    user_interests: list[UserInterestPublic] = []
    works: list[Work] = []
