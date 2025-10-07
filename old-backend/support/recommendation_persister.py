import uuid
import logging
from typing import List, Dict, Any
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.support.recommendation_engine import RecommendationPersister
from app.models.recommendation import RecommendedUniversity
from app.core.db import engine

logger = logging.getLogger(__name__)


class DatabaseRecommendationPersister(RecommendationPersister):
    """Concrete implementation for persisting recommendations to database."""
    
    def __init__(self, repository=None):
        """Initialize with optional repository for dependency injection."""
        self.repository = repository
    
    def save(self, recommendations: List[Dict[str, Any]], recommendation_id: str, session: Session) -> None:
        """Save recommendations to the database with proper error handling."""
        if not recommendations:
            logger.warning(f"No recommendations to save for recommendation {recommendation_id}")
            return
        
        logger.info(f"Saving {len(recommendations)} recommendations for recommendation {recommendation_id}")
        
        saved_count = 0
        
        for recommendation_data in recommendations:
            try:
                self._save_single_recommendation(recommendation_data, recommendation_id, session)
                saved_count += 1
                
            except Exception as e:
                logger.error(
                    f"Failed to save recommendation for university {recommendation_data.get('id', 'unknown')}: {e}"
                )
                continue  # Continue with next recommendation rather than failing completely
        
        # Commit all successful saves
        try:
            session.flush()
            logger.info(f"Successfully saved {saved_count}/{len(recommendations)} recommendations")
        except Exception as e:
            logger.error(f"Failed to commit recommendations: {e}")
            session.rollback()
            raise
    
    def _save_single_recommendation(
        self, 
        recommendation_data: Dict[str, Any], 
        recommendation_id: str, 
        session: Session
    ) -> None:
        """Save a single university recommendation to the database."""
        
        # Extract university ID
        university_id = recommendation_data.get("id")
        if not university_id:
            raise ValueError("University ID is missing from recommendation data")
        
        # Prepare extra_data by excluding specific fields
        excluded_keys = {"uuid", "user_score", "classification", "id"}
        extra_data = {}
        
        for key, value in recommendation_data.items():
            if key not in excluded_keys:
                if isinstance(value, uuid.UUID):
                    extra_data[key] = str(value)
                else:
                    extra_data[key] = value
        
        # Add programs data if available
        cip_pattern = getattr(recommendation_data, 'cip_pattern', '') 
        if cip_pattern:
            try:
                extra_data["programs"] = self._fetch_university_programs(university_id, cip_pattern)
            except Exception as e:
                logger.warning(f"Failed to fetch programs for university {university_id}: {e}")
                extra_data["programs"] = []
        
        # Check if recommendation already exists
        existing_entry = session.query(RecommendedUniversity).filter(
            RecommendedUniversity.recommendation_id == recommendation_id,
            RecommendedUniversity.university_id == university_id
        ).first()
        
        if existing_entry:
            # Update existing entry
            existing_entry.extra_data = extra_data
            existing_entry.classification = recommendation_data.get("classification")
            existing_entry.user_score = recommendation_data.get("user_score", 0.0)
            session.add(existing_entry)
            
            logger.debug(f"Updated existing recommendation for university {university_id}")
        else:
            # Create new entry
            recommended_entry = RecommendedUniversity(
                recommendation_id=recommendation_id,
                university_id=university_id,
                user_score=recommendation_data.get("user_score", 0.0),
                classification=recommendation_data.get("classification"),
                extra_data=extra_data,
            )
            session.add(recommended_entry)
            
            logger.debug(f"Created new recommendation for university {university_id}")
    
    def _fetch_university_programs(self, university_id: str, cip_pattern: str) -> List[str]:
        """Fetch matching programs for a university using parameterized query."""
        if not cip_pattern:
            return []
        
        programs_query = text(
            "SELECT title FROM programs WHERE CAST(cip_code AS TEXT) SIMILAR TO :cip_pattern AND university_id = :university_id"
        )
        
        try:
            with engine.connect() as connection:
                result = connection.execute(
                    programs_query,
                    {
                        "cip_pattern": cip_pattern,
                        "university_id": university_id,
                    },
                )
                programs = [str(row[0]) for row in result.fetchall()]
                
            logger.debug(f"Found {len(programs)} programs for university {university_id}")
            return programs
            
        except Exception as e:
            logger.error(f"Error fetching programs for university {university_id}: {e}")
            return []
    
    def save_recommendation_with_universities(
        self, 
        recommendation, 
        recommendations: List[Dict[str, Any]], 
        session: Session
    ) -> None:
        """
        Save recommendation record along with university recommendations in optimized way.
        
        Args:
            recommendation: Recommendation model instance
            recommendations: List of university recommendation data
            session: Database session
        """
        try:
            # Save the main recommendation record first
            if self.repository:
                self.repository.save_recommendation(recommendation, session)
            else:
                session.add(recommendation)
                session.flush()
            
            # Save university recommendations using repository if available
            if self.repository:
                self.repository.save_recommended_universities(
                    recommendations, 
                    str(recommendation.id), 
                    session
                )
            else:
                # Fallback to direct save
                self.save(recommendations, str(recommendation.id), session)
            
            # Final commit
            session.commit()
            session.refresh(recommendation)
            
            logger.info(f"Successfully saved recommendation {recommendation.id} with {len(recommendations)} universities")
            
        except Exception as e:
            logger.error(f"Failed to save recommendation with universities: {e}")
            session.rollback()
            raise


class MockRecommendationPersister(RecommendationPersister):
    """Mock persister for testing purposes."""
    
    def save(self, recommendations: List[Dict[str, Any]], recommendation_id: str, session: Session) -> None:
        """Mock save operation for testing."""
        logger.info(f"Mock saving {len(recommendations)} recommendations for recommendation {recommendation_id}")
        # In a real test, you might want to store these in memory for verification


class BatchRecommendationPersister(DatabaseRecommendationPersister):
    """Optimized persister that uses batch operations for better performance."""
    
    def save(self, recommendations: List[Dict[str, Any]], recommendation_id: str, session: Session) -> None:
        """Save recommendations using batch operations when possible."""
        if not recommendations:
            logger.warning(f"No recommendations to save for recommendation {recommendation_id}")
            return
        
        logger.info(f"Batch saving {len(recommendations)} recommendations for recommendation {recommendation_id}")
        
        try:
            # Prepare all recommendation entries
            recommendation_entries = []
            
            for recommendation_data in recommendations:
                try:
                    entry = self._prepare_recommendation_entry(recommendation_data, recommendation_id)
                    if entry:
                        recommendation_entries.append(entry)
                except Exception as e:
                    logger.error(
                        f"Failed to prepare recommendation for university {recommendation_data.get('id', 'unknown')}: {e}"
                    )
                    continue
            
            # Batch insert/update
            if recommendation_entries:
                session.add_all(recommendation_entries)
                session.flush()
                logger.info(f"Successfully batch saved {len(recommendation_entries)} recommendations")
            
        except Exception as e:
            logger.error(f"Batch save failed: {e}")
            session.rollback()
            # Fallback to individual saves
            super().save(recommendations, recommendation_id, session)
    
    def _prepare_recommendation_entry(
        self, 
        recommendation_data: Dict[str, Any], 
        recommendation_id: str
    ) -> RecommendedUniversity:
        """Prepare a recommendation entry for batch insertion."""
        university_id = recommendation_data.get("id")
        if not university_id:
            raise ValueError("University ID is missing from recommendation data")
        
        # Prepare extra_data
        excluded_keys = {"uuid", "user_score", "classification", "id"}
        extra_data = {
            key: (str(value) if isinstance(value, uuid.UUID) else value)
            for key, value in recommendation_data.items()
            if key not in excluded_keys
        }
        
        return RecommendedUniversity(
            recommendation_id=recommendation_id,
            university_id=university_id,
            user_score=recommendation_data.get("user_score", 0.0),
            classification=recommendation_data.get("classification"),
            extra_data=extra_data,
        )