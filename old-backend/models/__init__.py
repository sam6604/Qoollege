from sqlalchemy import MetaData
from sqlmodel import SQLModel

from app.models.chat_messeage_history import ChatMessage
from app.models.counselor import *
from app.models.education import Education
from app.models.highschool import HighSchool
from app.models.interest import Interest
from app.models.parent_invitation import ParentStudentInvitation
from app.models.parent_student import ParentStudent
from app.models.piq_essay import PIQ, PIQDraft, PIQSubmission, UserContextQNA
from app.models.pricing_rules import PricingRule
from app.models.question import Difficulty, Question, QuestionStatus, Subject, TestType
from app.models.recommendation import Recommendation
from app.models.test import Test, TestVisibility
from app.models.test_question import TestQuestion
from app.models.test_response import TestResponse
from app.models.university import Athletics, Extracurricular, Program, University, UniversityExtraData
from app.models.user import User
from app.models.user_interest import UserInterest
from app.models.user_role import UserRole
from app.models.user_test import UserTest, UserTestStatus
from app.models.usersmodel import UserPublicComplete
from app.models.work import Work
