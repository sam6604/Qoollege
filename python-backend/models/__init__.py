
from sqlalchemy import MetaData
from sqlmodel import SQLModel

from app.models.user import User  
from app.models.activity import Activity  
from app.models.chat_messeage_history import ChatMessage
from app.models.education import Education
from app.models.highschool import HighSchool
from app.models.interest import Interest
from app.models.recommendation import Recommendation
from app.models.user_activity import UserActivity
from app.models.user_interest import UserInterest
from app.models.work import Work
from app.models.usersmodel import UserPublicComplete
from app.models.university import University, Program, Athletics, Extracurricular
from app.models.piq_essay import PIQ, PIQSubmission, PIQDraft, UserContextQNA
from app.models.sat_question import SATQuestion
from app.models.sat_attempt import SATAttempt
from app.models.counselor import *
