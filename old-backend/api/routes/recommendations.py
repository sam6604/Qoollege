import json
import uuid
from collections import defaultdict
from datetime import datetime, timezone
from typing import List, Optional, Dict, Any

from fastapi import APIRouter, BackgroundTasks, HTTPException
from pydantic import BaseModel, Field
from sqlmodel import select, text, func

from app.api.deps import CurrentUser, SessionDep
from app.constants.recommendation_status import (
    RecommendationStatus, 
    get_user_message,
    is_error_status,
    is_success_status
)
from app.constants.user_role import UserRole
from app.core.db import engine
from app.models.education import Education
from app.models.recommendation import Recommendation, RecommendedUniversity
from app.models.user import User
from app.support.recommendation_v2_optimized import generate_optimized_recommendations
from app.support.recommendation_playground import (
    PlaygroundDataProvider,
    PlaygroundDataRequest
)
from app.uni_utils import transform_university_data
from app.core.logging import get_logger

router = APIRouter(prefix="/recommendations", tags=["Recommendations"])
logger = get_logger("recommendations_routes")


# Response Models for API Documentation
class StatusDetails(BaseModel):
    """Status details with user-friendly information."""
    title: str = Field(..., description="Display title for the status")
    message: str = Field(..., description="User-friendly description of the status")
    action: Optional[str] = Field(None, description="Suggested action for the user")


class University(BaseModel):
    """University information in recommendation response."""
    id: str = Field(..., description="University unique identifier")
    name: str = Field(..., description="University name")
    state: Optional[str] = Field(None, description="State where university is located")
    academics: Dict[str, Any] = Field(..., description="Academic information")
    admissions: Dict[str, Any] = Field(..., description="Admissions information")
    website: str = Field(..., description="University website URL")


class RecommendationMetadata(BaseModel):
    """Metadata about the recommendation response."""
    created_at: Optional[str] = Field(None, description="ISO datetime when recommendation was created")
    recommendation_count: int = Field(..., description="Number of recommendations returned")
    requires_user_action: bool = Field(..., description="Whether user action is required")


class RecommendedUniversityResponse(BaseModel):
    """Individual university recommendation."""
    recommendation_id: str = Field(..., description="Recommendation unique identifier")
    university_id: str = Field(..., description="University unique identifier")
    user_score: float = Field(..., description="Personalized score for this university", ge=0, le=100)
    classification: str = Field(..., description="University classification", 
                                pattern="^(Match|Safety|Target|Reach)$")
    extra_data: Dict[str, Any] = Field(..., description="Additional recommendation data including scores and matches")
    university: University = Field(..., description="University details")


class RecommendationResponse(BaseModel):
    """Complete recommendation response."""
    status: str = Field(..., description="Current recommendation status")
    status_details: StatusDetails = Field(..., description="User-friendly status information")
    is_error: bool = Field(..., description="Whether the status represents an error")
    recommendations: List[RecommendedUniversityResponse] = Field(..., description="List of university recommendations")
    metadata: RecommendationMetadata = Field(..., description="Response metadata")


class NoRecommendationsResponse(BaseModel):
    """Response when no recommendations exist."""
    status: str = Field(..., description="Status indicating no recommendations", pattern="^none$")
    recommendations: List[Any] = Field(default=[], description="Empty recommendations list")


def _validate_user_access(current_user: CurrentUser) -> None:
    """Validate user has proper active account and role to access recommendations."""
    # Check if user has active account (subscription or one-time purchase)
    if not current_user.has_active_account():
        logger.warning(f"User {current_user.id} attempted access without active account")
        raise HTTPException(
            status_code=403,
            detail="You need to have an active subscription or purchase to access recommendations."
        )
    
    if UserRole.STUDENT not in [role.role for role in current_user.roles]:
        logger.warning(f"User {current_user.id} attempted access without student role")
        raise HTTPException(
            status_code=403, 
            detail="You are not authorized to access recommendations."
        )


def _ensure_utc_timezone(dt: datetime) -> datetime:
    """Ensure datetime has UTC timezone."""
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


def _build_error_response(
    status: str,
    status_enum: RecommendationStatus = None,
    created_at: datetime = None
) -> dict:
    """Build standardized error response."""
    if status_enum:
        status_details = get_user_message(status_enum)
        is_error = is_error_status(status_enum)
    else:
        status_details = {
            "title": "Unknown Status",
            "message": "An unexpected status occurred.",
            "action": "Please contact support if this persists."
        }
        is_error = False
    
    return {
        "status": status,
        "status_details": status_details,
        "is_error": is_error,
        "recommendations": [],
        "metadata": {
            "created_at": created_at.isoformat() if created_at else None,
            "recommendation_count": 0,
            "requires_user_action": status_details.get("action") is not None
        }
    }


def _get_latest_recommendation(session: SessionDep, user_id: str) -> Recommendation:
    """Get the latest recommendation for a user, excluding cancelled ones."""
    return session.exec(
        select(Recommendation)
        .where(Recommendation.user_id == user_id)
        .where(Recommendation.status != RecommendationStatus.CANCELLED)
        .order_by(Recommendation.created_at.desc())
    ).first()


def _get_successful_recommendation(session: SessionDep, user_id: str) -> Recommendation:
    """Get the latest successful recommendation for a user."""
    return session.exec(
        select(Recommendation)
        .where(Recommendation.user_id == user_id)
        .where(Recommendation.status.in_([
            RecommendationStatus.COMPLETED,
            RecommendationStatus.COMPLETED_WITH_ENRICHMENT
        ]))
        .order_by(Recommendation.created_at.desc())
    ).first()


def _determine_data_source(
    latest_recommendation: Recommendation,
    session: SessionDep,
    user_id: str
) -> tuple[Recommendation, RecommendationStatus]:
    """Determine which recommendation to use for data and return status enum."""
    current_status = latest_recommendation.status
    
    try:
        status_enum = RecommendationStatus(current_status)
        
        # If current recommendation has error, find last successful one for data
        if is_error_status(status_enum):
            successful_recommendation = _get_successful_recommendation(session, user_id)
            if successful_recommendation:
                return successful_recommendation, status_enum
            else:
                # No successful recommendation found
                return None, status_enum
        else:
            # Use latest recommendation for data
            return latest_recommendation, status_enum
            
    except ValueError:
        logger.warning(f"Unknown status {current_status} for user {user_id}")
        return latest_recommendation, None


def _get_university_recommendations(session: SessionDep, recommendation_id: str) -> list:
    """Get university recommendations for a specific recommendation."""
    return session.exec(
        select(RecommendedUniversity)
        .where(RecommendedUniversity.recommendation_id == recommendation_id)
    ).all()


def _fetch_universities_batch(university_ids: list[str]) -> dict[str, dict]:
    """Batch fetch university data and return as a map."""
    with engine.connect() as connection:
        result = connection.execute(
            text("SELECT * FROM universities WHERE id = ANY(:university_ids)"),
            {"university_ids": university_ids}
        )
        universities_data = transform_university_data(result.fetchall())
    
    return {str(uni["id"]): uni for uni in universities_data}


def _process_university_recommendations(
    university_recommendations: list,
    university_map: dict[str, dict],
    user_id: str
) -> list[dict]:
    """Process university recommendations with university data."""
    processed_recommendations = []
    
    for rec in university_recommendations:
        university_data = university_map.get(str(rec.university_id))
        
        if not university_data:
            logger.warning(f"University {rec.university_id} not found for user {user_id}")
            continue
        
        try:
            recommendation_data = rec.model_dump()
            # Convert UUIDs to strings for response model validation
            if 'recommendation_id' in recommendation_data:
                recommendation_data['recommendation_id'] = str(recommendation_data['recommendation_id'])
            if 'university_id' in recommendation_data:
                recommendation_data['university_id'] = str(recommendation_data['university_id'])
                
            recommendation_with_university = {
                **recommendation_data,
                "university": {
                    key: university_data[key]
                    for key in ["id", "name", "academics", "admissions", "website"]
                    if key in university_data
                }
            }
            
            # Add state if available
            state = university_data.get("location", {}).get("state")
            if state:
                recommendation_with_university["university"]["state"] = state
            
            processed_recommendations.append(recommendation_with_university)
            
        except Exception as e:
            logger.error(f"Error processing university {rec.university_id} for user {user_id}: {e}")
            continue
    
    return processed_recommendations


def _build_success_response(
    current_status: str,
    status_enum: RecommendationStatus,
    processed_recommendations: list[dict],
    created_at: datetime
) -> dict:
    """Build successful response with recommendations."""
    if status_enum:
        status_details = get_user_message(status_enum)
        is_error = is_error_status(status_enum)
    else:
        status_details = {
            "title": "Recommendations Ready",
            "message": "Your recommendations are available.",
            "action": None
        }
        is_error = False
    
    return {
        "status": current_status,
        "status_details": status_details,
        "is_error": is_error,
        "recommendations": processed_recommendations,
        "metadata": {
            "created_at": created_at.isoformat(),
            "recommendation_count": len(processed_recommendations),
            "requires_user_action": status_details.get("action") is not None
        }
    }


def _save_error_recommendation(user_id: str, error_status: RecommendationStatus, session: SessionDep, error_message: str = None) -> None:
    """Save an error recommendation to provide user feedback"""
    try:
        error_rec = Recommendation(
            user_id=user_id,
            status=error_status,
            total_count=0
        )
        session.add(error_rec)
        session.commit()
        logger.info(f"Saved error recommendation with status {error_status} for user {user_id}" + 
                   (f": {error_message}" if error_message else ""))
    except Exception as e:
        logger.error(f"Failed to save error recommendation for user {user_id}: {e}")
        session.rollback()


def trigger_recommendation_engine(
    background_tasks: BackgroundTasks,
    user_id: str,
    session: SessionDep,
):
    """Trigger the recommendation engine as a background task"""
    try:
        logger.info(f"Triggering recommendation engine for user {user_id}")
        background_tasks.add_task(recommend_universities, user_id, session)
        return {"message": "Recommendation engine triggered successfully."}
    except Exception as e:
        logger.error(f"Failed to trigger recommendation engine for user {user_id}: {e}")
        raise HTTPException(
            status_code=500, detail="Failed to trigger recommendation engine"
        )


def recommend_universities(
    user_id: str,
    session: SessionDep,
) -> None:
    """Background task to generate university recommendations for a user"""

    try:
        logger.info(f"Starting recommendation generation for user {user_id}")

        # Cancel any existing incomplete recommendations
        try:
            existing_recommendations = session.exec(
                select(Recommendation)
                .where(Recommendation.user_id == user_id)
                .where(
                    ~Recommendation.status.in_(
                        [
                            RecommendationStatus.COMPLETED,
                            RecommendationStatus.COMPLETED_WITH_ENRICHMENT,
                            RecommendationStatus.CANCELLED,
                        ]
                    )
                )
            ).all()

            cancelled_count = 0
            for rec in existing_recommendations:
                rec.status = RecommendationStatus.CANCELLED
                session.add(rec)
                cancelled_count += 1

            if cancelled_count > 0:
                session.commit()
                logger.info(
                    f"Cancelled {cancelled_count} existing incomplete recommendations for user {user_id}"
                )
        except Exception as e:
            logger.error(
                f"Error cancelling existing recommendations for user {user_id}: {e}"
            )
            session.rollback()
            _save_error_recommendation(user_id, RecommendationStatus.ERROR_DATABASE_CONNECTION, session, str(e))
            return

        # Validate education data  
        try:
            education = session.exec(
                select(Education)
                .where(Education.owner_id == user_id)
                .order_by(Education.graduation_year.desc())
            ).first()

            if not education:
                logger.warning(f"No education record found for user {user_id}")
                _save_error_recommendation(user_id, RecommendationStatus.ERROR_EDUCATION_NOT_FOUND, session)
                return

            if education.cgpa is None:
                logger.warning(f"CGPA not found for user {user_id}")
                _save_error_recommendation(user_id, RecommendationStatus.ERROR_CGPA_NOT_FOUND, session)
                return

            logger.info(
                f"Education data validated for user {user_id}: CGPA={education.cgpa}, SAT={education.sat}, ACT={education.act}"
            )
        except Exception as e:
            logger.error(f"Error validating education data for user {user_id}: {e}")
            _save_error_recommendation(user_id, RecommendationStatus.ERROR_PREFERENCES_INVALID, session, str(e))
            return

        # Prepare student academic profile
        academic_profile = {
            "SAT": education.sat or 0,
            "ACT": education.act or 0,
            "GPA": education.cgpa,
        }

        # Validate and parse student preferences
        try:
            student_preferences_raw = session.exec(
                select(User)
                .where(User.id == user_id)
                .with_only_columns(User.preference)
            ).first()

            if not student_preferences_raw:
                logger.warning(f"No preferences found for user {user_id}")
                _save_error_recommendation(user_id, RecommendationStatus.ERROR_PREFERENCES_INVALID, session)
                return

            try:
                student_preferences = json.loads(student_preferences_raw)
            except json.JSONDecodeError as e:
                logger.error(f"Invalid JSON in preferences for user {user_id}: {e}")
                _save_error_recommendation(user_id, RecommendationStatus.ERROR_PREFERENCES_INVALID, session, str(e))
                return

            # Validate major field
            major_list = student_preferences.get("academics", {}).get("major", [])
            if not major_list or len(major_list) == 0:
                logger.warning(f"No major specified for user {user_id}")
                _save_error_recommendation(user_id, RecommendationStatus.ERROR_MAJOR_NOT_FOUND, session)
                return

            logger.info(
                f"Student preferences validated for user {user_id}: majors={major_list}"
            )
        except Exception as e:
            logger.error(
                f"Error validating student preferences for user {user_id}: {e}"
            )
            _save_error_recommendation(user_id, RecommendationStatus.ERROR_PREFERENCES_INVALID, session, str(e))
            return

        # Call recommendation engine
        try:
            logger.info(f"Calling recommendation engine for user {user_id}")
            response = generate_optimized_recommendations(
                academic_profile, student_preferences, user_id, session
            )

            if response is None:
                logger.error(f"Recommendation engine returned None for user {user_id}")
                _save_error_recommendation(user_id, RecommendationStatus.ERROR_RECOMMENDATION_ENGINE, session, "Engine returned None")
                return

            if not isinstance(response, dict):
                logger.error(
                    f"Invalid response format from recommendation engine for user {user_id}: {type(response)}"
                )
                _save_error_recommendation(user_id, RecommendationStatus.ERROR_INVALID_RESPONSE_FORMAT, session, f"Invalid response type: {type(response)}")
                return

            response_status = response.get("status")
            if response_status not in ["success", "error"]:
                logger.error(
                    f"Recommendation engine failed for user {user_id}: status={response_status}, error={response.get('error')}"
                )
                _save_error_recommendation(user_id, RecommendationStatus.ERROR_INVALID_RESPONSE_FORMAT, session, f"Invalid status: {response_status}")
                return

            if response_status == "error":
                error_msg = response.get('error', 'Unknown engine error')
                logger.error(f"Recommendation engine failed for user {user_id}: {error_msg}")
                _save_error_recommendation(user_id, RecommendationStatus.ERROR_RECOMMENDATION_ENGINE, session, error_msg)
                return

            logger.info(
                f"Optimized recommendation engine completed successfully for user {user_id}"
            )
        except TimeoutError as e:
            logger.error(f"Recommendation engine timeout for user {user_id}: {e}")
            _save_error_recommendation(user_id, RecommendationStatus.ERROR_EXTERNAL_API_FAILURE, session, "Processing timeout - please try again")
            return
        except Exception as e:
            logger.error(f"Error calling recommendation engine for user {user_id}: {e}")
            _save_error_recommendation(user_id, RecommendationStatus.ERROR_RECOMMENDATION_ENGINE, session, str(e))
            return

    except Exception as e:
        logger.critical(
            f"Critical error in recommendation generation for user {user_id}: {e}"
        )
        try:
            _save_error_recommendation(user_id, RecommendationStatus.ERROR_RECOMMENDATION_ENGINE, session, str(e))
        except Exception as save_error:
            logger.error(f"Failed to save critical error for user {user_id}: {save_error}")

@router.get(
    "/get-latest-recommendation",
    response_model=RecommendationResponse,
    responses={
        200: {
            "description": "Recommendation response with current status and data",
            "model": RecommendationResponse,
            "content": {
                "application/json": {
                    "examples": {
                        "success_with_recommendations": {
                            "summary": "Successful recommendations",
                            "value": {
                                "status": "COMPLETED_WITH_ENRICHMENT",
                                "status_details": {
                                    "title": "Enhanced Recommendations Ready",
                                    "message": "Your recommendations are ready with personalized insights and suggestions.",
                                    "action": None
                                },
                                "is_error": False,
                                "recommendations": [
                                    {
                                        "recommendation_id": "rec-123",
                                        "university_id": "uni-456",
                                        "user_score": 85.5,
                                        "classification": "Target",
                                        "extra_data": {
                                            "academic_score": 88,
                                            "preferences_score": 75,
                                            "activities_score": 65,
                                            "major_match": True,
                                            "location_match": True
                                        },
                                        "university": {
                                            "id": "uni-456",
                                            "name": "Stanford University",
                                            "state": "CA",
                                            "academics": {"majors": ["CS", "Engineering"]},
                                            "admissions": {"acceptance_rate": 4.8},
                                            "website": "https://stanford.edu"
                                        }
                                    }
                                ],
                                "metadata": {
                                    "created_at": "2024-01-15T10:30:00Z",
                                    "recommendation_count": 6,
                                    "requires_user_action": False
                                }
                            }
                        },
                        "error_missing_gpa": {
                            "summary": "Error - Missing GPA",
                            "value": {
                                "status": "ERROR_CGPA_NOT_FOUND",
                                "status_details": {
                                    "title": "GPA Required",
                                    "message": "Your GPA is needed to match you with suitable universities.",
                                    "action": "Please add your current GPA in the education section."
                                },
                                "is_error": True,
                                "recommendations": [],
                                "metadata": {
                                    "created_at": "2024-01-15T10:30:00Z",
                                    "recommendation_count": 0,
                                    "requires_user_action": True
                                }
                            }
                        },
                        "no_recommendations": {
                            "summary": "No recommendations found",
                            "value": {
                                "status": "none",
                                "recommendations": []
                            }
                        }
                    }
                }
            }
        },
        403: {
            "description": "Access denied - insufficient permissions or inactive account",
            "content": {
                "application/json": {
                    "examples": {
                        "inactive_account": {
                            "summary": "Inactive account",
                            "value": {
                                "detail": "You need to have an active subscription or purchase to access recommendations."
                            }
                        },
                        "unauthorized_role": {
                            "summary": "Unauthorized user role",
                            "value": {
                                "detail": "You are not authorized to access recommendations."
                            }
                        }
                    }
                }
            }
        },
        500: {
            "description": "Internal server error",
            "content": {
                "application/json": {
                    "example": {
                        "detail": "Internal server error while retrieving recommendations"
                    }
                }
            }
        }
    },
    summary="Get Latest University Recommendations",
    description="""
## Get Latest University Recommendations

Retrieves the most recent university recommendations for the authenticated user with intelligent fallback logic.

### Authentication & Authorization
- **Required**: Bearer token authentication
- **Required**: Active account (active subscription OR one-time purchase)  
- **Required**: Student role

### Response Logic
1. **Primary**: Returns the latest recommendation if successful
2. **Fallback**: If the latest recommendation has an error status, searches for the latest successful recommendation for data
3. **Status Source**: Always returns status from the most recent recommendation
4. **Data Source**: Uses data from the most recent successful recommendation when current one has errors

### Possible Status Values

#### Success States
- `NEW` - Starting recommendations process
- `PROCESSING` - Analyzing universities that match your profile  
- `COMPLETED` - University recommendations are ready to view
- `COMPLETED_WITH_ENRICHMENT` - Enhanced recommendations with personalized insights

#### Warning States (Partial Success)
- `WARNING_ENRICHMENT_FAILED` - Recommendations generated but couldn't add insights
- `WARNING_LIMITED_RESULTS` - Fewer universities found than usual
- `WARNING_INCOMPLETE_DATA` - Recommendations based on incomplete profile data

#### Error States - Data Issues  
- `ERROR_EDUCATION_NOT_FOUND` - Education details missing from profile
- `ERROR_CGPA_NOT_FOUND` - GPA is required but not provided
- `ERROR_MAJOR_NOT_FOUND` - No majors selected in preferences
- `ERROR_PREFERENCES_INVALID` - Some preferences couldn't be processed
- `ERROR_TEST_SCORES_INVALID` - SAT or ACT scores appear invalid

#### Error States - Processing Issues
- `ERROR_NO_MATCHING_UNIVERSITIES` - No universities match criteria
- `ERROR_INVALID_RESPONSE_FORMAT` - Issue processing recommendations  
- `ERROR_DATABASE_CONNECTION` - Trouble accessing university data
- `ERROR_EXTERNAL_API_FAILURE` - Recommendation service temporarily unavailable
- `ERROR_RECOMMENDATION_ENGINE` - Unexpected error during generation

#### Error States - Business Logic
- `ERROR_SUBSCRIPTION_INACTIVE` - Active subscription needed
- `ERROR_USER_NOT_AUTHORIZED` - No permission to access recommendations
- `ERROR_RATE_LIMIT_EXCEEDED` - Too many requests recently
- `ERROR_CONCURRENT_REQUEST` - Request already being processed

#### System States  
- `CANCELLED` - Recommendation request was cancelled
- `EXPIRED` - Recommendations have expired
- `PENDING_RETRY` - Retrying recommendation request

### Response Structure
The API returns comprehensive information including:
- **Status Information**: Current status with user-friendly messages
- **University Recommendations**: Detailed university matches with scores
- **Classification**: Safety, Target, Reach, or Match categorization
- **Metadata**: Creation timestamp, count, and action requirements

### Fallback Behavior
When the latest recommendation has an error status, the API intelligently falls back to the last successful recommendation for data while preserving the current status. This ensures users always see their best available recommendations rather than empty results.
""",
    tags=["Recommendations"]
)
def get_latest_recommendation(current_user: CurrentUser, session: SessionDep):
    """Get the latest recommendation for the current user."""
    try:
        logger.info(f"Getting latest recommendation for user {current_user.id}")
        
        # Validate access
        _validate_user_access(current_user)
        
        # Get latest recommendation
        latest_recommendation = _get_latest_recommendation(session, current_user.id)
        
        if not latest_recommendation:
            logger.info(f"No recommendations found for user {current_user.id}")
            return {
                "status": "none",
                "status_details": {
                    "title": "No Recommendations Yet",
                    "message": "You don't have any recommendations yet.",
                    "action": "Please wait while we generate your recommendations."
                },
                "is_error": False,
                "recommendations": [],
                "metadata": {
                    "created_at": None,
                    "recommendation_count": 0,
                    "requires_user_action": False
                }
            }
        
        logger.info(
            f"Found recommendation {latest_recommendation.id} with status {latest_recommendation.status}"
        )
        
        # Process timestamps and determine data source
        created_at = _ensure_utc_timezone(latest_recommendation.created_at)
        current_status = latest_recommendation.status
        
        data_source_recommendation, status_enum = _determine_data_source(
            latest_recommendation, session, current_user.id
        )
        
        # Handle case where no successful recommendation found
        if data_source_recommendation is None:
            logger.info("No successful recommendations found, returning error")
            return _build_error_response(status_enum.value, status_enum, created_at)
        
        # Get university recommendations
        university_recommendations = _get_university_recommendations(
            session, data_source_recommendation.id
        )
        
        if not university_recommendations:
            logger.warning(f"No universities found for recommendation {data_source_recommendation.id}")
            return _build_error_response(current_status, status_enum, created_at)
        
        logger.info(f"Found {len(university_recommendations)} university recommendations")
        
        # Batch fetch universities and process recommendations
        university_ids = [rec.university_id for rec in university_recommendations]
        university_map = _fetch_universities_batch(university_ids)
        
        processed_recommendations = _process_university_recommendations(
            university_recommendations, university_map, current_user.id
        )
        
        # Build and return final response
        response = _build_success_response(
            current_status, status_enum, processed_recommendations, created_at
        )
        
        logger.info(
            f"Returning {len(processed_recommendations)} recommendations for user {current_user.id}"
        )
        return response
        
    except HTTPException:
        raise
    except Exception as e:
        logger.critical(f"Critical error for user {current_user.id}: {e}")
        raise HTTPException(
            status_code=500,
            detail="Internal server error while retrieving recommendations"
        )


def _build_university_recommendations(
    university_recommendations: list, university_map: dict, target_user_id: str
) -> list:
    """Helper function to build university recommendation response with error handling"""
    if not university_recommendations:
        return []
    
    processed_recommendations = []

    try:
        for rec in university_recommendations:
            university_id_str = str(rec.university_id)
            university_data = university_map.get(university_id_str)

            if not university_data:
                logger.warning(
                    f"University {university_id_str} not found in university data for user {target_user_id}"
                )
                continue

            try:
                recommendation_data = rec.model_dump()
                # Convert UUIDs to strings for response model validation
                recommendation_data['recommendation_id'] = str(recommendation_data['recommendation_id'])
                recommendation_data['university_id'] = university_id_str
                    
                # Build university data more efficiently
                university_info = {
                    "id": university_data.get("id"),
                    "name": university_data.get("name", "Unknown University"),
                    "academics": university_data.get("academics", {}),
                    "admissions": university_data.get("admissions", {}),
                    "website": university_data.get("website", "")
                }

                # Add state information safely
                location = university_data.get("location", {})
                if isinstance(location, dict) and location.get("state"):
                    university_info["state"] = location["state"]

                recommendation_with_university = {
                    **recommendation_data,
                    "university": university_info
                }

                processed_recommendations.append(recommendation_with_university)

            except Exception as e:
                logger.error(
                    f"Error processing individual university {university_id_str} for user {target_user_id}: {e}"
                )
                continue

        logger.info(
            f"Successfully built {len(processed_recommendations)} university recommendations for user {target_user_id}"
        )
        return processed_recommendations

    except Exception as e:
        logger.error(
            f"Error building university recommendations for user {target_user_id}: {e}"
        )
        return []


## @Author: Muntakimur Rahaman
## @Description: Admin feature to get recommendations per user
@router.get(
    "/admin/recommendation-per-user",
    summary="Get User Recommendations (Admin Only)",
    description="""
## Get Recommendations for Specific User (Admin Only)

Retrieves the latest completed recommendations for any user. This is an admin-only endpoint.

### Authentication & Authorization
- **Required**: Bearer token authentication
- **Required**: SUPERUSER or STAFF role
- **Forbidden**: Regular users cannot access this endpoint

### Parameters
- **user_id**: UUID of the target user to fetch recommendations for

### Response
Returns the most recent recommendations (any status except cancelled) for the specified user, including:
- Recommendation metadata (ID, status, creation timestamp)  
- University recommendations with full details
- Total count of recommendations

### Error Cases
- **403 Forbidden**: User lacks SUPERUSER/STAFF role
- **404 Not Found**: Target user doesn't exist
- **200 with empty results**: User has no active recommendations
""",
    responses={
        200: {
            "description": "User recommendations retrieved successfully",
            "content": {
                "application/json": {
                    "examples": {
                        "success": {
                            "summary": "Successful admin request",
                            "value": {
                                "status": "success",
                                "user_id": "12345678-1234-1234-1234-123456789012",
                                "recommendation_id": "rec-987654321",
                                "recommendation_status": "COMPLETED_WITH_ENRICHMENT",
                                "recommendation_created_at": "2024-01-15T10:30:00",
                                "total_recommendations": 8,
                                "recommendations": [
                                    {
                                        "recommendation_id": "rec-987654321",
                                        "university_id": "uni-123",
                                        "user_score": 92.5,
                                        "classification": "Target",
                                        "university": {
                                            "id": "uni-123",
                                            "name": "Harvard University",
                                            "state": "MA"
                                        }
                                    }
                                ]
                            }
                        },
                        "no_recommendations": {
                            "summary": "User has no active recommendations",
                            "value": {
                                "status": "success",
                                "message": "No active recommendations found for this user",
                                "recommendations": []
                            }
                        }
                    }
                }
            }
        },
        403: {
            "description": "Insufficient permissions - requires SUPERUSER or STAFF role",
            "content": {
                "application/json": {
                    "example": {
                        "detail": "Not authorized to access this endpoint. Requires SUPERUSER or STAFF role."
                    }
                }
            }
        },
        404: {
            "description": "Target user not found",
            "content": {
                "application/json": {
                    "example": {
                        "detail": "User not found."
                    }
                }
            }
        }
    },
    tags=["Admin", "Recommendations"]
)
def recommend_per_user(
    current_user: CurrentUser, user_id: uuid.UUID, session: SessionDep
):
    """Get recommendations for a specific user - Admin only endpoint"""
    try:
        logger.info(
            f"Admin user {current_user.id} requesting recommendations for user {user_id}"
        )

        # Authorization check - Enhanced with better logging
        authorized_roles = [UserRole.SUPERUSER, UserRole.STAFF]
        user_roles = [role.role for role in current_user.roles]

        if not any(role in authorized_roles for role in user_roles):
            logger.warning(
                f"Unauthorized access attempt by user {current_user.id} (roles: {user_roles}) to admin recommendation endpoint"
            )
            raise HTTPException(
                status_code=403,
                detail="Not authorized to access this endpoint. Requires SUPERUSER or STAFF role.",
            )

        logger.info(f"Authorization successful for admin user {current_user.id}")

        # Validate target user exists (lightweight check)
        try:
            user_exists = session.exec(
                select(User.id).where(User.id == user_id)
            ).first()
            if not user_exists:
                logger.warning(
                    f"Target user {user_id} not found for admin request by {current_user.id}"
                )
                raise HTTPException(status_code=404, detail="User not found.")

            logger.info(f"Target user {user_id} validated for admin request")
        except HTTPException:
            raise
        except Exception as e:
            logger.error(f"Error validating target user {user_id}: {e}")
            raise HTTPException(status_code=500, detail="Error validating user")

        # Get the latest recommendation (excluding only cancelled ones) - this also checks if any exist
        try:
            latest_recommendation = session.exec(
                select(Recommendation)
                .where(Recommendation.user_id == user_id)
                .where(Recommendation.status != RecommendationStatus.CANCELLED)
                .order_by(Recommendation.created_at.desc())
            ).first()

            if not latest_recommendation:
                logger.info(f"No active recommendations found for user {user_id}")
                return {
                    "status": "success", 
                    "message": "No active recommendations found for this user",
                    "recommendations": [],
                }

            logger.info(
                f"Found latest recommendation {latest_recommendation.id} for user {user_id} with status {latest_recommendation.status}"
            )
        except Exception as e:
            logger.error(
                f"Error querying latest recommendations for user {user_id}: {e}"
            )
            raise HTTPException(
                status_code=500, detail="Error retrieving latest recommendations"
            )


        # Get recommended universities
        try:
            university_recommendations = session.exec(
                select(RecommendedUniversity)
                .where(RecommendedUniversity.recommendation_id == latest_recommendation.id)
                .order_by(RecommendedUniversity.user_score.desc())  # Order by score for better UX
            ).all()

            if not university_recommendations:
                logger.warning(
                    f"No university recommendations found for recommendation {latest_recommendation.id}"
                )
                return {
                    "status": "success",
                    "message": "No university recommendations found",
                    "recommendations": [],
                }

            logger.info(
                f"Found {len(university_recommendations)} university recommendations for user {user_id}"
            )
        except Exception as e:
            logger.error(
                f"Error querying recommended universities for user {user_id}: {e}"
            )
            raise HTTPException(
                status_code=500, detail="Error retrieving university recommendations"
            )

        # Batch fetch only the universities we need
        university_map = {}
        if university_recommendations:
            try:
                university_ids = [str(rec.university_id) for rec in university_recommendations]
                university_map = _fetch_universities_batch(university_ids)
                logger.info(f"Loaded {len(university_map)} specific universities for admin request")
            except Exception as e:
                logger.error(f"Error loading university data for admin request: {e}")
                # Continue with empty map - will be handled gracefully in _build_university_recommendations

        # Build recommendation response
        if not university_recommendations:
            logger.info(f"No university recommendations to process for user {user_id}")
            recommendations = []
        else:
            recommendations = _build_university_recommendations(
                university_recommendations, university_map, str(user_id)
            )

        # Prepare response with additional metadata for admin
        response = {
            "status": "success",
            "user_id": str(user_id),
            "recommendation_id": str(latest_recommendation.id),
            "recommendation_status": latest_recommendation.status,
            "recommendation_created_at": latest_recommendation.created_at.isoformat(),
            "total_recommendations": len(recommendations),
            "recommendations": recommendations,
        }

        logger.info(
            f"Successfully returned {len(recommendations)} recommendations for user {user_id} to admin {current_user.id}"
        )
        return response

    except HTTPException:
        # Re-raise HTTP exceptions as-is
        raise
    except Exception as e:
        logger.critical(
            f"Critical error in admin recommend_per_user for user {user_id} by admin {current_user.id}: {e}"
        )
        raise HTTPException(
            status_code=500,
            detail="Internal server error while retrieving user recommendations",
        )


@router.get(
    "/admin/all-recommendations-per-user",
    summary="Get All User Recommendations (Admin Only)",
    description="""
## Get All Recommendations for Specific User (Admin Only)

Retrieves ALL recommendations for a user, ordered by creation date (newest first).
Each recommendation includes its metadata and associated universities.

### Authentication & Authorization
- **Required**: Bearer token authentication
- **Required**: SUPERUSER or STAFF role

### Parameters
- **user_id**: UUID of the target user to fetch recommendations for

### Response
Returns all recommendations for the specified user, including:
- Recommendation metadata (ID, status, creation timestamp)
- University recommendations with full details for each recommendation
- Ordered by creation date (newest first)
""",
    responses={
        200: {
            "description": "All user recommendations retrieved successfully",
            "content": {
                "application/json": {
                    "examples": {
                        "success": {
                            "summary": "Successful admin request",
                            "value": {
                                "status": "success",
                                "user_id": "12345678-1234-1234-1234-123456789012",
                                "total_recommendations": 3,
                                "recommendations": [
                                    {
                                        "recommendation_id": "rec-123",
                                        "status": "COMPLETED_WITH_ENRICHMENT",
                                        "created_at": "2024-01-15T10:30:00",
                                        "university_count": 8,
                                        "universities": [
                                            {
                                                "university_id": "uni-123",
                                                "user_score": 92.5,
                                                "classification": "Target",
                                                "university": {
                                                    "id": "uni-123",
                                                    "name": "Harvard University",
                                                    "state": "MA"
                                                }
                                            }
                                        ]
                                    }
                                ]
                            }
                        }
                    }
                }
            }
        }
    },
    tags=["Admin", "Recommendations"]
)
def get_all_recommendations_per_user(
    current_user: CurrentUser, user_id: uuid.UUID, session: SessionDep
):
    """Get all recommendations for a specific user - Admin only endpoint"""
    try:
        logger.info(
            f"Admin user {current_user.id} requesting all recommendations for user {user_id}"
        )

        # Authorization check
        authorized_roles = [UserRole.SUPERUSER, UserRole.STAFF]
        user_roles = [role.role for role in current_user.roles]

        if not any(role in authorized_roles for role in user_roles):
            logger.warning(
                f"Unauthorized access attempt by user {current_user.id} (roles: {user_roles}) to admin recommendation endpoint"
            )
            raise HTTPException(
                status_code=403,
                detail="Not authorized to access this endpoint. Requires SUPERUSER or STAFF role.",
            )

        # Validate target user exists (lightweight check)
        try:
            user_exists = session.exec(
                select(User.id).where(User.id == user_id)
            ).first()
            if not user_exists:
                logger.warning(
                    f"Target user {user_id} not found for admin request by {current_user.id}"
                )
                raise HTTPException(status_code=404, detail="User not found.")
        except HTTPException:
            raise
        except Exception as e:
            logger.error(f"Error validating target user {user_id}: {e}")
            raise HTTPException(status_code=500, detail="Error validating user")

        # Get all recommendations with their universities in a single optimized query
        try:
            # Fetch recommendations with eager loading (limit to last 50 for performance)
            recommendations = session.exec(
                select(Recommendation)
                .where(Recommendation.user_id == user_id)
                .order_by(Recommendation.created_at.desc())
                .limit(50)
            ).all()

            if not recommendations:
                logger.info(f"No recommendations found for user {user_id}")
                return {
                    "status": "success",
                    "user_id": str(user_id),
                    "total_recommendations": 0,
                    "recommendations": [],
                }

            logger.info(f"Found {len(recommendations)} recommendations for user {user_id}")
            
            # Get all recommendation IDs for batch fetching
            recommendation_ids = [rec.id for rec in recommendations]
            
            # Batch fetch ALL university recommendations for all recommendations at once
            all_university_recommendations = session.exec(
                select(RecommendedUniversity)
                .where(RecommendedUniversity.recommendation_id.in_(recommendation_ids))
                .order_by(RecommendedUniversity.recommendation_id, RecommendedUniversity.user_score.desc())
            ).all()
            
            # Group university recommendations by recommendation_id (optimized)
            universities_by_recommendation = defaultdict(list)
            all_university_ids = set()
            
            for uni_rec in all_university_recommendations:
                universities_by_recommendation[uni_rec.recommendation_id].append(uni_rec)
                all_university_ids.add(str(uni_rec.university_id))
            
            # Batch fetch ALL university data at once
            university_map = {}
            if all_university_ids:
                university_map = _fetch_universities_batch(list(all_university_ids))
            
            logger.info(f"Batch loaded {len(university_map)} universities for all recommendations")
            
        except Exception as e:
            logger.error(f"Error querying recommendations for user {user_id}: {e}")
            raise HTTPException(
                status_code=500, detail="Error retrieving recommendations"
            )

        # Pre-compute status details to avoid repeated enum conversions
        status_cache = {}
        def get_cached_status_details(status_str):
            if status_str not in status_cache:
                try:
                    status_enum = RecommendationStatus(status_str)
                    status_message = get_user_message(status_enum)
                    status_cache[status_str] = {
                        "message": status_message,
                        "is_success": is_success_status(status_enum),
                        "is_error": is_error_status(status_enum)
                    }
                except (ValueError, AttributeError):
                    status_cache[status_str] = {
                        "message": {
                            "title": status_str.replace('_', ' ').title(),
                            "message": f"Status: {status_str}",
                            "action": None
                        },
                        "is_success": False,
                        "is_error": status_str.upper().startswith('ERROR')
                    }
            return status_cache[status_str]

        # Process each recommendation (now much faster with pre-loaded data)
        processed_recommendations = []
        for recommendation in recommendations:
            try:
                # Get universities for this recommendation from pre-loaded data
                university_recommendations = universities_by_recommendation.get(recommendation.id, [])
                
                # Build university data using pre-loaded university map
                universities_data = []
                if university_recommendations:
                    universities_data = _build_university_recommendations(
                        university_recommendations, university_map, str(user_id)
                    )

                # Get cached status details (much faster)
                cached_status = get_cached_status_details(recommendation.status)
                status_message = cached_status["message"]
                is_success = cached_status["is_success"]
                is_error = cached_status["is_error"]
                
                # Build recommendation entry
                recommendation_entry = {
                    "recommendation_id": str(recommendation.id),
                    "status": recommendation.status,
                    "status_details": {
                        "title": status_message.get("title", "Unknown Status"),
                        "message": status_message.get("message", "No description available"),
                        "action": status_message.get("action"),
                        "is_success": is_success,
                        "is_error": is_error
                    },
                    "created_at": recommendation.created_at.isoformat(),
                    "university_count": len(universities_data),
                    "universities": universities_data
                }

                processed_recommendations.append(recommendation_entry)

            except Exception as e:
                logger.error(f"Error processing recommendation {recommendation.id}: {e}")
                # Continue with other recommendations even if one fails
                continue

        response = {
            "status": "success",
            "user_id": str(user_id),
            "total_recommendations": len(processed_recommendations),
            "recommendations": processed_recommendations,
        }

        logger.info(
            f"Successfully returned {len(processed_recommendations)} recommendations for user {user_id} to admin {current_user.id}"
        )
        return response

    except HTTPException:
        raise
    except Exception as e:
        logger.critical(
            f"Critical error in admin get_all_recommendations_per_user for user {user_id} by admin {current_user.id}: {e}"
        )
        raise HTTPException(
            status_code=500,
            detail="Internal server error while retrieving all user recommendations",
        )


@router.post(
    "/admin/trigger",
    summary="Manually Trigger User Recommendations (Admin Only)",
    description="""
## Manually Trigger University Recommendations for Any User (Admin Only)

Creates a new recommendation request for a specified user with proper safeguards.

### Authentication & Authorization
- **Required**: Bearer token authentication
- **Required**: SUPERUSER or STAFF role

### Parameters
- **user_id**: UUID of the target user to trigger recommendations for

### Safeguards
- **Cooldown Period**: Cannot trigger if last recommendation was created within 5 minutes
- **In-Progress Check**: Cannot trigger if there's already a recommendation being processed
- **Data Validation**: Ensures target user has required profile data (education, preferences)

### Response
Returns the trigger status and any applicable restrictions.

### Error Cases
- **403 Forbidden**: User lacks SUPERUSER/STAFF role
- **404 Not Found**: Target user doesn't exist
- **429 Too Many Requests**: Recent recommendation exists (within 5 minutes) 
- **409 Conflict**: Recommendation already in progress
- **400 Bad Request**: Missing required profile data for target user
""",
    responses={
        200: {
            "description": "Recommendation successfully triggered",
            "content": {
                "application/json": {
                    "example": {
                        "status": "success",
                        "message": "New recommendation request has been triggered successfully for user.",
                        "user_id": "12345678-1234-1234-1234-123456789012",
                        "triggered_at": "2024-01-15T10:30:00Z"
                    }
                }
            }
        },
        400: {
            "description": "Missing required profile data",
            "content": {
                "application/json": {
                    "example": {
                        "detail": "Target user needs to complete their education profile before generating recommendations."
                    }
                }
            }
        },
        403: {
            "description": "Insufficient permissions",
            "content": {
                "application/json": {
                    "example": {
                        "detail": "Not authorized to access this endpoint. Requires SUPERUSER or STAFF role."
                    }
                }
            }
        },
        404: {
            "description": "Target user not found",
            "content": {
                "application/json": {
                    "example": {
                        "detail": "Target user not found."
                    }
                }
            }
        },
        409: {
            "description": "Recommendation already in progress",
            "content": {
                "application/json": {
                    "example": {
                        "detail": "A recommendation request is already being processed for this user. Please wait for it to complete."
                    }
                }
            }
        },
        429: {
            "description": "Too many requests - cooldown period active",
            "content": {
                "application/json": {
                    "example": {
                        "detail": "Please wait 3 more minutes before requesting new recommendations for this user."
                    }
                }
            }
        }
    },
    tags=["Admin", "Recommendations"]
)
def trigger_manual_recommendation(
    current_user: CurrentUser, 
    user_id: uuid.UUID,
    session: SessionDep,
    background_tasks: BackgroundTasks
):
    """Manually trigger a new recommendation for a specified user with safeguards (Admin only)."""
    try:
        logger.info(f"Admin user {current_user.id} requesting manual recommendation trigger for user {user_id}")
        
        # Authorization check - Enhanced with better logging
        authorized_roles = [UserRole.SUPERUSER, UserRole.STAFF]
        user_roles = [role.role for role in current_user.roles]

        if not any(role in authorized_roles for role in user_roles):
            logger.warning(
                f"Unauthorized access attempt by user {current_user.id} (roles: {user_roles}) to admin trigger endpoint"
            )
            raise HTTPException(
                status_code=403,
                detail="Not authorized to access this endpoint. Requires SUPERUSER or STAFF role.",
            )

        logger.info(f"Authorization successful for admin user {current_user.id}")

        # Validate target user exists (lightweight check)
        try:
            user_exists = session.exec(
                select(User.id).where(User.id == user_id)
            ).first()
            if not user_exists:
                logger.warning(
                    f"Target user {user_id} not found for admin trigger request by {current_user.id}"
                )
                raise HTTPException(status_code=404, detail="Target user not found.")

            logger.info(f"Target user {user_id} validated for admin trigger request")
        except HTTPException:
            raise
        except Exception as e:
            logger.error(f"Error validating target user {user_id}: {e}")
            raise HTTPException(status_code=500, detail="Error validating user")
        
        # Check for recent or in-progress recommendations for target user
        latest_recommendation = _get_latest_recommendation(session, user_id)
        
        if latest_recommendation:
            # Check if there's a recommendation in progress
            processing_statuses = [
                RecommendationStatus.NEW,
                RecommendationStatus.PROCESSING,
                RecommendationStatus.PENDING_RETRY
            ]
            
            if latest_recommendation.status in [status.value for status in processing_statuses]:
                logger.warning(f"Admin {current_user.id} attempted to trigger while recommendation {latest_recommendation.id} is in progress for user {user_id}")
                raise HTTPException(
                    status_code=409,
                    detail="A recommendation request is already being processed for this user. Please wait for it to complete."
                )
            
            # Check 5-minute cooldown period
            from datetime import datetime, timezone, timedelta
            time_diff = datetime.now(timezone.utc) - latest_recommendation.created_at.replace(tzinfo=timezone.utc)
            cooldown_minutes = 5
            
            if time_diff < timedelta(minutes=cooldown_minutes):
                remaining_minutes = cooldown_minutes - int(time_diff.total_seconds() / 60)
                logger.warning(f"Admin {current_user.id} attempted to trigger within cooldown period for user {user_id}. {remaining_minutes} minutes remaining.")
                raise HTTPException(
                    status_code=429,
                    detail=f"Please wait {remaining_minutes} more minutes before requesting new recommendations for this user."
                )
        
        # Validate that target user has required profile data
        education = session.exec(
            select(Education)
            .where(Education.owner_id == user_id)
            .order_by(Education.graduation_year.desc())
        ).first()
        
        if not education or not education.cgpa:
            logger.warning(f"Admin {current_user.id} attempted to trigger for user {user_id} without complete education profile")
            raise HTTPException(
                status_code=400,
                detail="Target user needs to complete their education profile before generating recommendations."
            )
        
        # Validate target user preferences
        user_preferences = session.exec(
            select(User.preference).where(User.id == user_id)
        ).first()
        
        if not user_preferences:
            logger.warning(f"Admin {current_user.id} attempted to trigger for user {user_id} without preferences")
            raise HTTPException(
                status_code=400,
                detail="Target user needs to set their preferences before generating recommendations."
            )
        
        try:
            preferences_data = json.loads(user_preferences)
            major_list = preferences_data.get("academics", {}).get("major", [])
            if not major_list:
                raise HTTPException(
                    status_code=400,
                    detail="Target user needs to select at least one major in their preferences."
                )
        except json.JSONDecodeError:
            raise HTTPException(
                status_code=400,
                detail="Target user has invalid preferences format."
            )
        
        # All checks passed - trigger the recommendation engine for target user
        trigger_recommendation_engine(background_tasks, user_id, session)
        
        logger.info(f"Manual recommendation successfully triggered by admin {current_user.id} for user {user_id}")
        
        return {
            "status": "success",
            "message": "New recommendation request has been triggered successfully for user.",
            "user_id": str(user_id),
            "triggered_at": datetime.now(timezone.utc).isoformat()
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.critical(f"Critical error in admin manual recommendation trigger for user {user_id} by admin {current_user.id}: {e}")
        raise HTTPException(
            status_code=500,
            detail="Internal server error while triggering recommendations"
        )


@router.get(
    "/admin/all-recommendations",
    summary="Get All Recommendations Across All Users (Super Admin Only)",
    description="""
## Get All Recommendations System-Wide (Super Admin Only)

Retrieves ALL recommendations across all users in the system, sorted by creation date (newest first).
Each recommendation includes its metadata, user information, and associated universities.
Supports search functionality with proper pagination.

### Authentication & Authorization
- **Required**: Bearer token authentication
- **Required**: SUPERUSER role (only super admin, not staff)

### Query Parameters
- **limit** (optional): Maximum number of recommendations to return (default: 50, max: 200)
- **offset** (optional): Number of recommendations to skip for pagination (default: 0)
- **search** (optional): Search term to filter recommendations by user name, email, status, or university name

### Search Functionality
When search parameter is provided, the backend will:
- Filter recommendations matching the search term across user names, emails, status, and university names
- Return proper pagination information for the filtered results
- Maintain consistent response structure

### Response
Returns recommendations system-wide, including:
- Recommendation metadata (ID, status, creation timestamp)  
- User information (ID, name, email) for each recommendation
- University recommendations with full details for each recommendation
- Proper pagination metadata (total count reflects search results when searching)
- Ordered by creation date (newest first)

### Use Cases
- System-wide monitoring and analysis
- User support and troubleshooting  
- Performance and usage analytics
- Quality assurance and testing
- Searching for specific users or recommendation patterns
""",
    responses={
        200: {
            "description": "All system recommendations retrieved successfully",
            "content": {
                "application/json": {
                    "examples": {
                        "success": {
                            "summary": "Successful super admin request",
                            "value": {
                                "status": "success",
                                "total_recommendations": 150,
                                "returned_count": 50,
                                "offset": 0,
                                "limit": 50,
                                "recommendations": [
                                    {
                                        "recommendation_id": "rec-123",
                                        "status": "COMPLETED_WITH_ENRICHMENT",
                                        "created_at": "2024-01-15T10:30:00",
                                        "user": {
                                            "id": "12345678-1234-1234-1234-123456789012",
                                            "first_name": "John",
                                            "last_name": "Doe",
                                            "email": "john.doe@example.com"
                                        },
                                        "university_count": 8,
                                        "universities": [
                                            {
                                                "university_id": "uni-123",
                                                "user_score": 92.5,
                                                "classification": "Target",
                                                "university": {
                                                    "id": "uni-123",
                                                    "name": "Harvard University",
                                                    "state": "MA"
                                                }
                                            }
                                        ]
                                    }
                                ]
                            }
                        }
                    }
                }
            }
        },
        403: {
            "description": "Insufficient permissions - requires SUPERUSER role",
            "content": {
                "application/json": {
                    "example": {
                        "detail": "Not authorized to access this endpoint. Requires SUPERUSER role."
                    }
                }
            }
        }
    },
    tags=["Admin", "Recommendations"]
)
def get_all_system_recommendations(
    current_user: CurrentUser,
    session: SessionDep,
    limit: int = 50,
    offset: int = 0,
    search: str = ""
):
    """Get all recommendations across all users - Super Admin only endpoint"""
    try:
        search = search.strip()
        logger.info(f"Super admin user {current_user.id} requesting all system recommendations (limit={limit}, offset={offset}, search='{search}')")
        
        # Authorization check - Only SUPERUSER, not STAFF
        user_roles = [role.role for role in current_user.roles]
        
        if UserRole.SUPERUSER not in user_roles:
            logger.warning(
                f"Unauthorized access attempt by user {current_user.id} (roles: {user_roles}) to all-recommendations endpoint"
            )
            raise HTTPException(
                status_code=403,
                detail="Not authorized to access this endpoint. Requires SUPERUSER role.",
            )

        # Validate and limit pagination parameters
        limit = max(1, min(limit, 200))  # Between 1 and 200
        offset = max(0, offset)  # Non-negative

        logger.info(f"Authorization successful for super admin user {current_user.id}")

        # Build the base query
        base_query = select(Recommendation, User).join(User, Recommendation.user_id == User.id)
        count_query = select(func.count(Recommendation.id)).join(User, Recommendation.user_id == User.id)

        # Add search filters if search term is provided
        if search:
            search_lower = f"%{search.lower()}%"
            search_filter = (
                User.first_name.ilike(search_lower) |
                User.last_name.ilike(search_lower) |
                User.email.ilike(search_lower) |
                Recommendation.status.ilike(search_lower)
            )
            base_query = base_query.where(search_filter)
            count_query = count_query.where(search_filter)

        # Get total count for pagination (filtered or unfiltered)
        try:
            total_recommendations = session.exec(count_query).one()
            logger.info(f"{'Filtered' if search else 'Total'} recommendations: {total_recommendations}")
        except Exception as e:
            logger.error(f"Error getting recommendation count: {e}")
            total_recommendations = 0

        # Execute the main query with pagination
        try:
            recommendations_with_users = session.exec(
                base_query
                .order_by(Recommendation.created_at.desc())
                .limit(limit)
                .offset(offset)
            ).all()

            if not recommendations_with_users:
                logger.info(f"No recommendations found {'with search criteria' if search else 'in system'} (offset={offset}, limit={limit})")
                return {
                    "status": "success",
                    "total_recommendations": total_recommendations,
                    "returned_count": 0,
                    "offset": offset,
                    "limit": limit,
                    "search": search,
                    "recommendations": [],
                }

            logger.info(f"Found {len(recommendations_with_users)} recommendations in system")
            
            # Extract recommendations and build user map
            recommendations = []
            user_map = {}
            recommendation_ids = []
            
            for rec, user in recommendations_with_users:
                recommendations.append(rec)
                user_map[str(rec.user_id)] = {
                    "id": str(user.id),
                    "first_name": user.first_name,
                    "last_name": user.last_name,
                    "email": user.email
                }
                recommendation_ids.append(rec.id)
            
            # Batch fetch ALL university recommendations for all recommendations at once
            all_university_recommendations = session.exec(
                select(RecommendedUniversity)
                .where(RecommendedUniversity.recommendation_id.in_(recommendation_ids))
                .order_by(RecommendedUniversity.recommendation_id, RecommendedUniversity.user_score.desc())
            ).all()
            
            # Group university recommendations by recommendation_id and collect university IDs
            universities_by_recommendation = defaultdict(list)
            all_university_ids = set()
            
            for uni_rec in all_university_recommendations:
                universities_by_recommendation[uni_rec.recommendation_id].append(uni_rec)
                all_university_ids.add(str(uni_rec.university_id))
            
            # Batch fetch ALL university data at once
            university_map = {}
            if all_university_ids:
                university_map = _fetch_universities_batch(list(all_university_ids))
            
            logger.info(f"Batch loaded {len(university_map)} universities for all recommendations")
            
        except Exception as e:
            logger.error(f"Error querying system recommendations: {e}")
            raise HTTPException(
                status_code=500, detail="Error retrieving system recommendations"
            )

        # Pre-compute status details to avoid repeated enum conversions
        status_cache = {}
        def get_cached_status_details(status_str):
            if status_str not in status_cache:
                try:
                    status_enum = RecommendationStatus(status_str)
                    status_message = get_user_message(status_enum)
                    status_cache[status_str] = {
                        "message": status_message,
                        "is_success": is_success_status(status_enum),
                        "is_error": is_error_status(status_enum)
                    }
                except (ValueError, AttributeError):
                    status_cache[status_str] = {
                        "message": {
                            "title": status_str.replace('_', ' ').title(),
                            "message": f"Status: {status_str}",
                            "action": None
                        },
                        "is_success": False,
                        "is_error": status_str.upper().startswith('ERROR')
                    }
            return status_cache[status_str]

        # Process each recommendation
        processed_recommendations = []
        for recommendation in recommendations:
            try:
                # Get user info for this recommendation
                user_info = user_map.get(str(recommendation.user_id), {
                    "id": str(recommendation.user_id),
                    "first_name": "Unknown",
                    "last_name": "User",
                    "email": "unknown@example.com"
                })
                
                # Get universities for this recommendation from pre-loaded data
                university_recommendations = universities_by_recommendation.get(recommendation.id, [])
                
                # Build university data using pre-loaded university map
                universities_data = []
                if university_recommendations:
                    universities_data = _build_university_recommendations(
                        university_recommendations, university_map, str(recommendation.user_id)
                    )

                # Get cached status details
                cached_status = get_cached_status_details(recommendation.status)
                status_message = cached_status["message"]
                is_success = cached_status["is_success"]
                is_error = cached_status["is_error"]
                
                # Build recommendation entry
                recommendation_entry = {
                    "recommendation_id": str(recommendation.id),
                    "status": recommendation.status,
                    "status_details": {
                        "title": status_message.get("title", "Unknown Status"),
                        "message": status_message.get("message", "No description available"),
                        "action": status_message.get("action"),
                        "is_success": is_success,
                        "is_error": is_error
                    },
                    "created_at": recommendation.created_at.isoformat(),
                    "user": user_info,
                    "university_count": len(universities_data),
                    "universities": universities_data
                }

                processed_recommendations.append(recommendation_entry)

            except Exception as e:
                logger.error(f"Error processing recommendation {recommendation.id}: {e}")
                # Continue with other recommendations even if one fails
                continue

        response = {
            "status": "success",
            "total_recommendations": total_recommendations,
            "returned_count": len(processed_recommendations),
            "offset": offset,
            "limit": limit,
            "search": search,
            "recommendations": processed_recommendations,
        }

        logger.info(
            f"Successfully returned {len(processed_recommendations)} system recommendations to super admin {current_user.id}"
        )
        return response

    except HTTPException:
        raise
    except Exception as e:
        logger.critical(
            f"Critical error in get_all_system_recommendations by admin {current_user.id}: {e}"
        )
        raise HTTPException(
            status_code=500,
            detail="Internal server error while retrieving system recommendations",
        )


@router.get(
    "/admin/status-stats",
    summary="Get Recommendation Status Statistics (Super Admin Only)",
    description="""
## Get System-Wide Recommendation Status Statistics (Super Admin Only)

Retrieves comprehensive statistics about recommendation statuses across all users.

### Authentication & Authorization
- **Required**: Bearer token authentication
- **Required**: SUPERUSER role (only super admin, not staff)

### Query Parameters
- **hours** (optional): Number of hours to look back for time-based stats (default: 24)

### Response
Returns status statistics including:
- Total counts by status across all recommendations
- Time-based counts (last 24 hours by default)
- Status distribution percentages

### Use Cases
- System monitoring and health checks
- Performance analytics and trending
- Operational dashboards and alerts
""",
    responses={
        200: {
            "description": "Status statistics retrieved successfully",
            "content": {
                "application/json": {
                    "examples": {
                        "success": {
                            "summary": "Successful status stats request",
                            "value": {
                                "status": "success",
                                "total_recommendations": 1250,
                                "status_counts_all": {
                                    "COMPLETED": 850,
                                    "COMPLETED_WITH_ENRICHMENT": 200,
                                    "ERROR_EDUCATION_NOT_FOUND": 45,
                                    "ERROR_CGPA_NOT_FOUND": 30,
                                    "PROCESSING": 15,
                                    "NEW": 5
                                },
                                "status_counts_recent": {
                                    "COMPLETED": 12,
                                    "ERROR_EDUCATION_NOT_FOUND": 3,
                                    "NEW": 2
                                },
                                "recent_hours": 24
                            }
                        }
                    }
                }
            }
        },
        403: {
            "description": "Insufficient permissions - requires SUPERUSER role",
            "content": {
                "application/json": {
                    "example": {
                        "detail": "Not authorized to access this endpoint. Requires SUPERUSER role."
                    }
                }
            }
        }
    },
    tags=["Admin", "Recommendations"]
)
def get_recommendation_status_stats(
    current_user: CurrentUser,
    session: SessionDep,
    hours: int = 24
):
    """Get comprehensive recommendation status statistics - Super Admin only endpoint"""
    try:
        logger.info(f"Super admin user {current_user.id} requesting status statistics (last {hours} hours)")
        
        # Authorization check - Only SUPERUSER, not STAFF
        user_roles = [role.role for role in current_user.roles]
        
        if UserRole.SUPERUSER not in user_roles:
            logger.warning(
                f"Unauthorized access attempt by user {current_user.id} (roles: {user_roles}) to status-stats endpoint"
            )
            raise HTTPException(
                status_code=403,
                detail="Not authorized to access this endpoint. Requires SUPERUSER role.",
            )

        # Validate hours parameter
        hours = max(1, min(hours, 168))  # Between 1 hour and 1 week

        logger.info(f"Authorization successful for super admin user {current_user.id}")

        # Get all recommendation statuses and creation times
        try:
            all_recommendations = session.exec(
                select(Recommendation.status, Recommendation.created_at)
                .order_by(Recommendation.created_at.desc())
            ).all()
            
            logger.info(f"Retrieved {len(all_recommendations)} recommendations for status analysis")
        except Exception as e:
            logger.error(f"Error querying all recommendations for stats: {e}")
            raise HTTPException(
                status_code=500, detail="Error retrieving recommendation data for statistics"
            )

        # Calculate all-time status counts
        status_counts_all = {}
        for status, _ in all_recommendations:
            status_counts_all[status] = status_counts_all.get(status, 0) + 1

        # Calculate recent status counts (within specified hours)
        from datetime import datetime, timezone, timedelta
        cutoff_time = datetime.now(timezone.utc) - timedelta(hours=hours)
        status_counts_recent = {}
        
        for status, created_at in all_recommendations:
            # Ensure created_at has timezone info
            if created_at.tzinfo is None:
                created_at = created_at.replace(tzinfo=timezone.utc)
                
            if created_at >= cutoff_time:
                status_counts_recent[status] = status_counts_recent.get(status, 0) + 1

        response = {
            "status": "success",
            "total_recommendations": len(all_recommendations),
            "status_counts_all": status_counts_all,
            "status_counts_recent": status_counts_recent,
            "recent_hours": hours
        }

        logger.info(
            f"Successfully returned status statistics to super admin {current_user.id}: "
            f"{len(status_counts_all)} unique statuses, {sum(status_counts_recent.values())} recent"
        )
        return response

    except HTTPException:
        raise
    except Exception as e:
        logger.critical(
            f"Critical error in get_recommendation_status_stats by admin {current_user.id}: {e}"
        )
        raise HTTPException(
            status_code=500,
            detail="Internal server error while retrieving status statistics",
        )


@router.delete(
    "/admin/delete/{recommendation_id}",
    summary="Delete Recommendation (Super Admin Only)",
    description="""
## Delete a Specific Recommendation (Super Admin Only)

Deletes a recommendation and all its associated university recommendations.

### Authentication & Authorization
- **Required**: Bearer token authentication
- **Required**: SUPERUSER role (only super admin, not staff)

### Parameters
- **recommendation_id**: UUID of the recommendation to delete

### Restrictions
- **Cannot delete completed recommendations**: COMPLETED, COMPLETED_WITH_ENRICHMENT
- **Cannot delete processing recommendations**: NEW, PROCESSING, PENDING_RETRY
- **Can delete**: ERROR states, WARNING states, CANCELLED, EXPIRED

### Response
Returns confirmation of deletion with details about what was deleted.

### Error Cases
- **403 Forbidden**: User lacks SUPERUSER role
- **404 Not Found**: Recommendation doesn't exist
- **400 Bad Request**: Recommendation cannot be deleted (completed or processing)
""",
    responses={
        200: {
            "description": "Recommendation deleted successfully",
            "content": {
                "application/json": {
                    "example": {
                        "status": "success",
                        "message": "Recommendation deleted successfully.",
                        "recommendation_id": "12345678-1234-1234-1234-123456789012",
                        "deleted_universities_count": 8,
                        "recommendation_status": "ERROR_EDUCATION_NOT_FOUND"
                    }
                }
            }
        },
        400: {
            "description": "Cannot delete recommendation",
            "content": {
                "application/json": {
                    "examples": {
                        "completed": {
                            "summary": "Cannot delete completed recommendation",
                            "value": {
                                "detail": "Cannot delete completed recommendations. This recommendation has status: COMPLETED"
                            }
                        },
                        "processing": {
                            "summary": "Cannot delete processing recommendation", 
                            "value": {
                                "detail": "Cannot delete recommendations that are currently being processed. Status: PROCESSING"
                            }
                        }
                    }
                }
            }
        },
        403: {
            "description": "Insufficient permissions",
            "content": {
                "application/json": {
                    "example": {
                        "detail": "Not authorized to delete recommendations. Requires SUPERUSER role."
                    }
                }
            }
        },
        404: {
            "description": "Recommendation not found",
            "content": {
                "application/json": {
                    "example": {
                        "detail": "Recommendation not found."
                    }
                }
            }
        }
    },
    tags=["Admin", "Recommendations"]
)
def delete_recommendation(
    current_user: CurrentUser,
    recommendation_id: uuid.UUID,
    session: SessionDep
):
    """Delete a specific recommendation - Super Admin only endpoint."""
    try:
        logger.info(f"Super admin user {current_user.id} requesting deletion of recommendation {recommendation_id}")
        
        # Authorization check - Only SUPERUSER, not STAFF
        user_roles = [role.role for role in current_user.roles]
        
        if UserRole.SUPERUSER not in user_roles:
            logger.warning(
                f"Unauthorized delete attempt by user {current_user.id} (roles: {user_roles}). SUPERUSER required."
            )
            raise HTTPException(
                status_code=403,
                detail="Not authorized to delete recommendations. Requires SUPERUSER role.",
            )

        logger.info(f"Authorization successful for super admin user {current_user.id}")

        # Find the recommendation
        try:
            recommendation = session.exec(
                select(Recommendation).where(Recommendation.id == recommendation_id)
            ).first()
            
            if not recommendation:
                logger.warning(f"Recommendation {recommendation_id} not found for deletion by admin {current_user.id}")
                raise HTTPException(status_code=404, detail="Recommendation not found.")

            logger.info(f"Found recommendation {recommendation_id} with status {recommendation.status}")
        except HTTPException:
            raise
        except Exception as e:
            logger.error(f"Error finding recommendation {recommendation_id}: {e}")
            raise HTTPException(status_code=500, detail="Error finding recommendation")

        # Check if recommendation can be deleted
        protected_statuses = [
            RecommendationStatus.COMPLETED.value,
            RecommendationStatus.COMPLETED_WITH_ENRICHMENT.value,
            RecommendationStatus.NEW.value,
            RecommendationStatus.PROCESSING.value,
            RecommendationStatus.PENDING_RETRY.value
        ]
        
        if recommendation.status in protected_statuses:
            # Determine the type of protection
            if recommendation.status in [RecommendationStatus.COMPLETED.value, RecommendationStatus.COMPLETED_WITH_ENRICHMENT.value]:
                error_msg = f"Cannot delete completed recommendations. This recommendation has status: {recommendation.status}"
            else:
                error_msg = f"Cannot delete recommendations that are currently being processed. Status: {recommendation.status}"
            
            logger.warning(f"Admin {current_user.id} attempted to delete protected recommendation {recommendation_id} with status {recommendation.status}")
            raise HTTPException(status_code=400, detail=error_msg)

        # Count associated university recommendations before deletion
        university_recommendations_count = session.exec(
            select(func.count(RecommendedUniversity.id))
            .where(RecommendedUniversity.recommendation_id == recommendation_id)
        ).one()

        # Delete associated university recommendations first
        try:
            university_recommendations = session.exec(
                select(RecommendedUniversity)
                .where(RecommendedUniversity.recommendation_id == recommendation_id)
            ).all()
            
            for uni_rec in university_recommendations:
                session.delete(uni_rec)
                
            logger.info(f"Deleted {len(university_recommendations)} university recommendations for recommendation {recommendation_id}")
        except Exception as e:
            logger.error(f"Error deleting university recommendations for {recommendation_id}: {e}")
            session.rollback()
            raise HTTPException(status_code=500, detail="Error deleting associated university recommendations")

        # Delete the main recommendation
        try:
            deleted_status = recommendation.status
            session.delete(recommendation)
            session.commit()
            
            logger.info(f"Successfully deleted recommendation {recommendation_id} with status {deleted_status} by admin {current_user.id}")
        except Exception as e:
            logger.error(f"Error deleting recommendation {recommendation_id}: {e}")
            session.rollback()
            raise HTTPException(status_code=500, detail="Error deleting recommendation")

        return {
            "status": "success",
            "message": "Recommendation deleted successfully.",
            "recommendation_id": str(recommendation_id),
            "deleted_universities_count": university_recommendations_count,
            "recommendation_status": deleted_status
        }

    except HTTPException:
        raise
    except Exception as e:
        logger.critical(f"Critical error in delete recommendation {recommendation_id} by admin {current_user.id}: {e}")
        raise HTTPException(
            status_code=500,
            detail="Internal server error while deleting recommendation"
        )


# Playground API Models
class PlaygroundDatasetFilter(BaseModel):
    """Dataset filter for playground analysis."""
    type: str = Field(..., description="Filter type: 'state', 'group', or 'wildcard'")
    value: str = Field(..., description="Filter value (state code, group name, or search text)")


class PlaygroundAcademicProfile(BaseModel):
    """Academic profile for playground analysis."""
    gpa: Optional[float] = Field(None, description="Student GPA")
    sat_composite: Optional[int] = Field(None, description="SAT composite score")
    sat_math: Optional[int] = Field(None, description="SAT math score")
    sat_verbal: Optional[int] = Field(None, description="SAT verbal score")
    act_composite: Optional[int] = Field(None, description="ACT composite score")
    class_rank_percentile: Optional[int] = Field(None, description="Class rank percentile")


class PlaygroundStudentPreferences(BaseModel):
    """Student preferences for playground analysis."""
    majors: List[str] = Field(default=[], description="Preferred majors")
    preferred_states: List[str] = Field(default=[], description="Preferred states")
    school_size_preferences: List[str] = Field(default=[], description="Preferred school sizes")
    athletics_interests: List[str] = Field(default=[], description="Athletics interests")
    extracurricular_interests: List[str] = Field(default=[], description="Extracurricular interests")


class PlaygroundAnalysisRequest(BaseModel):
    """Request for playground recommendation analysis."""
    academic_profile: PlaygroundAcademicProfile = Field(..., description="Student's academic profile")
    preferences: PlaygroundStudentPreferences = Field(..., description="Student's preferences")
    dataset_filter: PlaygroundDatasetFilter = Field(..., description="Dataset filter configuration")
    max_universities: int = Field(default=50, description="Maximum number of universities to analyze", ge=1, le=500)


class PlaygroundAnalysisResponse(BaseModel):
    """Response from playground recommendation analysis."""
    request_id: str = Field(..., description="Unique request identifier")
    summary: Dict[str, Any] = Field(..., description="Analysis summary")
    processing_time_seconds: float = Field(..., description="Processing time in seconds")
    universities: List[Dict[str, Any]] = Field(..., description="University analysis results")


@router.post(
    "/playground/analyze",
    response_model=PlaygroundAnalysisResponse,
    summary="Playground Recommendation Analysis",
    description="""
## Playground Recommendation Analysis

A comprehensive analysis tool that shows detailed match/no-match information for ALL universities
in a filtered dataset, not just recommended ones. Perfect for understanding why universities
are or aren't being recommended.

### Key Features
- **Shows ALL universities**: Not just matches, but every university in the filtered dataset
- **Detailed match analysis**: Explains exactly what matches and what doesn't for each criteria
- **Dataset filtering**: Filter by state, university group, or wildcard text search
- **Comprehensive scoring**: Shows detailed scoring breakdown for each match criteria
- **Recommendation reasoning**: Explains why each university is recommended or not

### Authentication & Authorization
- **Required**: Bearer token authentication
- **Required**: Active account (active subscription OR one-time purchase)
- **Required**: Student role

### Dataset Filtering Options

#### By State
```json
{
  "type": "state",
  "value": "FL"
}
```

#### By University Group
```json
{
  "type": "group",
  "value": "R1"  // Options: R1, R2, R3, M1, M2, M3, liberal_arts, hbcu, ivy_league
}
```

#### By Wildcard Search
```json
{
  "type": "wildcard",
  "value": "florida tech"  // Searches university names, cities, etc.
}
```

### Analysis Criteria

For each university, the analysis covers:
- **Academic Requirements**: GPA, SAT, ACT requirements vs student credentials
- **Major Availability**: Available programs vs student interests
- **Location Preferences**: State/region matching
- **School Size**: Enrollment vs size preferences
- **Athletics**: Available sports vs student interests
- **Budget**: Tuition costs vs student budget

### Response Structure

The response includes:
- **Summary**: Overall statistics and common mismatch reasons
- **University Details**: Complete analysis for each university including:
  - Match status for each criteria (PERFECT_MATCH, STRONG_MATCH, PARTIAL_MATCH, NO_MATCH)
  - Detailed scoring breakdown (0-100 for each criteria)
  - Overall recommendation status and reasoning
  - Specific improvement suggestions

### Use Cases
- **Understanding Rejections**: See exactly why certain universities aren't recommended
- **Exploring Options**: Analyze universities by location or type
- **Profile Optimization**: Identify what changes would improve matches
- **Comparative Analysis**: Compare match quality across different university groups

### Example Response

```json
{
  "summary": {
    "total_universities": 25,
    "recommended_count": 8,
    "average_match_score": 67.3,
    "common_mismatch_reasons": [
      "SAT requirement too high: 12 universities",
      "Tuition exceeds budget: 8 universities"
    ]
  },
  "universities": [
    {
      "id": "uni-123",
      "name": "University of Florida",
      "recommendation_status": {
        "is_recommended": true,
        "overall_match_score": 85.5,
        "recommendation_tier": "HIGH_MATCH"
      },
      "detailed_match_analysis": {
        "academic_requirements": {
          "status": "STRONG_MATCH",
          "match_score": 92,
          "reasoning": "Academic credentials exceed university averages"
        },
        "major_availability": {
          "status": "PERFECT_MATCH",
          "match_score": 100,
          "details": {
            "available_majors": ["Computer Science", "Engineering"],
            "matched_majors": ["Computer Science", "Engineering"]
          }
        }
      }
    }
  ]
}
```
""",
    responses={
        200: {
            "description": "Playground analysis completed successfully",
            "model": PlaygroundAnalysisResponse
        },
        400: {
            "description": "Invalid request parameters",
            "content": {
                "application/json": {
                    "example": {
                        "detail": "Invalid filter type. Must be 'state', 'group', or 'wildcard'"
                    }
                }
            }
        },
        403: {
            "description": "Access denied - insufficient permissions or inactive account",
            "content": {
                "application/json": {
                    "examples": {
                        "inactive_account": {
                            "summary": "Inactive account",
                            "value": {
                                "detail": "You need to have an active subscription or purchase to access recommendations."
                            }
                        },
                        "unauthorized_role": {
                            "summary": "Unauthorized user role",
                            "value": {
                                "detail": "You are not authorized to access recommendations."
                            }
                        }
                    }
                }
            }
        },
        500: {
            "description": "Internal server error",
            "content": {
                "application/json": {
                    "example": {
                        "detail": "Internal server error during playground analysis"
                    }
                }
            }
        }
    },
    tags=["Recommendations", "Playground"]
)
def analyze_playground_recommendations(
    request: PlaygroundAnalysisRequest,
    current_user: CurrentUser,
    session: SessionDep
):
    """
    Comprehensive playground analysis showing detailed match/no-match information
    for ALL universities in filtered dataset.
    """
    try:
        logger.info(f"Starting playground analysis for user {current_user.id}")

        # Validate access
        _validate_user_access(current_user)

        # Validate filter type
        valid_filter_types = ["state", "group", "wildcard"]
        if request.dataset_filter.type not in valid_filter_types:
            raise HTTPException(
                status_code=400,
                detail=f"Invalid filter type '{request.dataset_filter.type}'. Must be one of: {', '.join(valid_filter_types)}"
            )

        # Create playground data provider
        data_provider = PlaygroundDataProvider()

        # Convert request to playground format (simplified - no analysis needed)
        playground_request = PlaygroundDataRequest(
            dataset_filter={
                "type": request.dataset_filter.type,
                "value": request.dataset_filter.value
            },
            max_universities=request.max_universities
        )

        # Get playground data (no analysis, just filtered university data)
        result = data_provider.get_playground_data(playground_request, session)

        logger.info(f"Playground analysis completed for user {current_user.id}")

        return result

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error in playground analysis for user {current_user.id}: {e}")
        raise HTTPException(
            status_code=500,
            detail="Internal server error during playground analysis"
        )
