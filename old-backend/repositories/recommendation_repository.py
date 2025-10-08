"""
Recommendation repository for handling recommendation-related database operations.

This module provides data access methods for managing recommendation records
and recommended universities, following the repository pattern.
"""

from abc import ABC, abstractmethod
from typing import List, Dict, Any, Optional
import logging
import uuid
from sqlalchemy.orm import Session
from sqlalchemy import select

from app.models.recommendation import Recommendation, RecommendedUniversity

logger = logging.getLogger(__name__)


class RecommendationRepository(ABC):
    """Abstract base class for recommendation data access."""
    
    @abstractmethod
    def save_recommendation(self, recommendation: Recommendation, session: Session) -> None:
        """Save a recommendation record."""
        pass
    
    @abstractmethod
    def save_recommended_universities(
        self, 
        recommendations: List[Dict[str, Any]], 
        recommendation_id: str, 
        session: Session
    ) -> None:
        """Save recommended universities for a recommendation."""
        pass
    
    @abstractmethod
    def get_recommendation_by_id(self, recommendation_id: str, session: Session) -> Optional[Recommendation]:
        """Get a recommendation by ID."""
        pass
    
    @abstractmethod
    def get_user_recommendations(
        self, 
        user_id: str, 
        session: Session, 
        limit: int = None
    ) -> List[Recommendation]:
        """Get recommendations for a user."""
        pass
    
    @abstractmethod
    def get_recommended_universities(
        self, 
        recommendation_id: str, 
        session: Session
    ) -> List[RecommendedUniversity]:
        """Get recommended universities for a recommendation."""
        pass


class SQLRecommendationRepository(RecommendationRepository):
    """SQL-based implementation of the recommendation repository."""
    
    def save_recommendation(self, recommendation: Recommendation, session: Session) -> None:
        """Save a recommendation record to the database."""
        try:
            session.add(recommendation)
            session.flush()  # Get the ID without committing
            logger.debug(f"Saved recommendation {recommendation.id}")
        except Exception as e:
            logger.error(f"Error saving recommendation: {e}")
            session.rollback()
            raise
    
    def save_recommended_universities(
        self, 
        recommendations: List[Dict[str, Any]], 
        recommendation_id: str, 
        session: Session
    ) -> None:
        """
        Save recommended universities for a recommendation.
        
        Args:
            recommendations: List of university recommendation data
            recommendation_id: ID of the parent recommendation
            session: Database session
        """
        if not recommendations:
            logger.warning(f"No universities to save for recommendation {recommendation_id}")
            return
        
        logger.info(f"Saving {len(recommendations)} universities for recommendation {recommendation_id}")
        
        saved_count = 0
        
        for recommendation_data in recommendations:
            try:
                self._save_single_university_recommendation(
                    recommendation_data, 
                    recommendation_id, 
                    session
                )
                saved_count += 1
                
            except Exception as e:
                logger.error(
                    f"Failed to save university {recommendation_data.get('id', 'unknown')} "
                    f"for recommendation {recommendation_id}: {e}"
                )
                continue  # Continue with next recommendation
        
        try:
            session.flush()
            logger.info(f"Successfully saved {saved_count}/{len(recommendations)} universities")
        except Exception as e:
            logger.error(f"Failed to commit university recommendations: {e}")
            session.rollback()
            raise
    
    def get_recommendation_by_id(self, recommendation_id: str, session: Session) -> Optional[Recommendation]:
        """Get a recommendation by ID."""
        try:
            recommendation = session.get(Recommendation, recommendation_id)
            if recommendation:
                logger.debug(f"Found recommendation {recommendation_id}")
            else:
                logger.debug(f"Recommendation {recommendation_id} not found")
            return recommendation
        except Exception as e:
            logger.error(f"Error fetching recommendation {recommendation_id}: {e}")
            raise
    
    def get_user_recommendations(
        self, 
        user_id: str, 
        session: Session, 
        limit: int = None
    ) -> List[Recommendation]:
        """Get recommendations for a user, ordered by creation date (newest first)."""
        try:
            query = select(Recommendation).where(
                Recommendation.user_id == user_id
            ).order_by(Recommendation.created_at.desc())
            
            if limit:
                query = query.limit(limit)
            
            recommendations = session.exec(query).all()
            logger.debug(f"Found {len(recommendations)} recommendations for user {user_id}")
            return list(recommendations)
            
        except Exception as e:
            logger.error(f"Error fetching recommendations for user {user_id}: {e}")
            raise
    
    def get_recommended_universities(
        self, 
        recommendation_id: str, 
        session: Session
    ) -> List[RecommendedUniversity]:
        """Get recommended universities for a recommendation."""
        try:
            universities = session.exec(
                select(RecommendedUniversity).where(
                    RecommendedUniversity.recommendation_id == recommendation_id
                )
            ).all()
            
            logger.debug(f"Found {len(universities)} universities for recommendation {recommendation_id}")
            return list(universities)
            
        except Exception as e:
            logger.error(f"Error fetching universities for recommendation {recommendation_id}: {e}")
            raise
    
    def get_latest_user_recommendation(self, user_id: str, session: Session) -> Optional[Recommendation]:
        """Get the most recent recommendation for a user."""
        try:
            recommendation = session.exec(
                select(Recommendation)
                .where(Recommendation.user_id == user_id)
                .order_by(Recommendation.created_at.desc())
            ).first()
            
            if recommendation:
                logger.debug(f"Found latest recommendation {recommendation.id} for user {user_id}")
            else:
                logger.debug(f"No recommendations found for user {user_id}")
                
            return recommendation
            
        except Exception as e:
            logger.error(f"Error fetching latest recommendation for user {user_id}: {e}")
            raise
    
    def update_recommendation_status(
        self, 
        recommendation_id: str, 
        status: str, 
        session: Session
    ) -> None:
        """Update the status of a recommendation."""
        try:
            recommendation = session.get(Recommendation, recommendation_id)
            if not recommendation:
                raise ValueError(f"Recommendation {recommendation_id} not found")
            
            recommendation.status = status
            session.add(recommendation)
            session.flush()
            
            logger.debug(f"Updated recommendation {recommendation_id} status to {status}")
            
        except Exception as e:
            logger.error(f"Error updating recommendation status: {e}")
            raise
    
    def delete_user_recommendations(
        self, 
        user_id: str, 
        session: Session, 
        keep_latest: int = 0
    ) -> int:
        """
        Delete old recommendations for a user.
        
        Args:
            user_id: User ID
            session: Database session
            keep_latest: Number of latest recommendations to keep (0 = delete all)
        
        Returns:
            Number of deleted recommendations
        """
        try:
            # Get all recommendations for the user
            recommendations = self.get_user_recommendations(user_id, session)
            
            if len(recommendations) <= keep_latest:
                logger.debug(f"No recommendations to delete for user {user_id}")
                return 0
            
            # Delete oldest recommendations
            to_delete = recommendations[keep_latest:]
            deleted_count = 0
            
            for rec in to_delete:
                # Delete associated universities first
                universities = self.get_recommended_universities(str(rec.id), session)
                for uni in universities:
                    session.delete(uni)
                
                # Delete the recommendation
                session.delete(rec)
                deleted_count += 1
            
            session.flush()
            logger.info(f"Deleted {deleted_count} old recommendations for user {user_id}")
            return deleted_count
            
        except Exception as e:
            logger.error(f"Error deleting recommendations for user {user_id}: {e}")
            session.rollback()
            raise
    
    def _save_single_university_recommendation(
        self, 
        recommendation_data: Dict[str, Any], 
        recommendation_id: str, 
        session: Session
    ) -> None:
        """Save a single university recommendation."""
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
        
        # Check if recommendation already exists
        existing_entry = session.exec(
            select(RecommendedUniversity).where(
                RecommendedUniversity.recommendation_id == recommendation_id,
                RecommendedUniversity.university_id == university_id
            )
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


class CachedRecommendationRepository(SQLRecommendationRepository):
    """Recommendation repository with advanced caching using the cache manager."""
    
    def __init__(self, cache_ttl: int = 300):  # 5 minutes default
        """Initialize with cache settings using the global cache manager."""
        self.cache_ttl = cache_ttl
        # Import here to avoid circular imports
        from app.support.cache_manager import cache_manager
        self.cache_manager = cache_manager
    
    def get_user_recommendations(
        self, 
        user_id: str, 
        session: Session, 
        limit: int = None
    ) -> List[Recommendation]:
        """Cached version of user recommendations fetching."""
        cache_key = f"user_recs_{user_id}_{limit}"
        
        cache = self.cache_manager.get_cache('recommendation')
        cached_result = cache.get(cache_key)
        if cached_result is not None:
            logger.debug(f"Cache hit for user recommendations: {cache_key}")
            return cached_result
        
        # Fetch from database and cache
        result = super().get_user_recommendations(user_id, session, limit)
        cache.set(cache_key, result, self.cache_ttl)
        logger.debug(f"Cache miss for user recommendations: {cache_key} - result cached")
        
        return result
    
    def get_latest_user_recommendation(self, user_id: str, session: Session) -> Optional[Recommendation]:
        """Cached version of latest user recommendation fetching."""
        cache_key = f"latest_user_rec_{user_id}"
        
        cache = self.cache_manager.get_cache('recommendation')
        cached_result = cache.get(cache_key)
        if cached_result is not None:
            logger.debug(f"Cache hit for latest user recommendation: {cache_key}")
            return cached_result
        
        # Fetch from database and cache
        result = super().get_latest_user_recommendation(user_id, session)
        cache.set(cache_key, result, self.cache_ttl)
        logger.debug(f"Cache miss for latest user recommendation: {cache_key} - result cached")
        
        return result
    
    def get_recommended_universities(
        self, 
        recommendation_id: str, 
        session: Session
    ) -> List[RecommendedUniversity]:
        """Cached version of recommended universities fetching."""
        cache_key = f"rec_universities_{recommendation_id}"
        
        cache = self.cache_manager.get_cache('recommendation')
        cached_result = cache.get(cache_key)
        if cached_result is not None:
            logger.debug(f"Cache hit for recommended universities: {cache_key}")
            return cached_result
        
        # Fetch from database and cache
        result = super().get_recommended_universities(recommendation_id, session)
        cache.set(cache_key, result, self.cache_ttl)
        logger.debug(f"Cache miss for recommended universities: {cache_key} - result cached")
        
        return result
    
    def save_recommendation(self, recommendation: Recommendation, session: Session) -> None:
        """Save recommendation and invalidate relevant cache entries."""
        super().save_recommendation(recommendation, session)
        
        # Invalidate user's recommendation cache using pattern-based invalidation
        user_id = str(recommendation.user_id)
        from app.support.cache_manager import invalidate_cache
        
        # Invalidate user-specific caches
        invalidated_count = invalidate_cache('recommendation', f'user_recs_{user_id}')
        invalidate_cache('recommendation', f'latest_user_rec_{user_id}')
        
        logger.debug(f"Invalidated recommendation caches for user {user_id}")
    
    def save_recommended_universities(
        self, 
        recommendations: List[Dict[str, Any]], 
        recommendation_id: str, 
        session: Session
    ) -> None:
        """Save universities and invalidate relevant cache entries."""
        super().save_recommended_universities(recommendations, recommendation_id, session)
        
        # Invalidate recommendation-specific university cache
        from app.support.cache_manager import invalidate_cache
        invalidate_cache('recommendation', f'rec_universities_{recommendation_id}')
        
        logger.debug(f"Invalidated university cache for recommendation {recommendation_id}")
    
    def clear_cache(self):
        """Clear all cached data."""
        self.cache_manager.clear_all()
        logger.info("Recommendation repository caches cleared")
    
    def get_cache_stats(self) -> Dict[str, Any]:
        """Get cache statistics."""
        return self.cache_manager.get_all_stats()


class MockRecommendationRepository(RecommendationRepository):
    """Mock repository for testing purposes."""
    
    def __init__(self):
        """Initialize with in-memory storage."""
        self.recommendations = {}
        self.recommended_universities = {}
    
    def save_recommendation(self, recommendation: Recommendation, session: Session) -> None:
        """Save recommendation to memory."""
        self.recommendations[str(recommendation.id)] = recommendation
        logger.info(f"Mock saved recommendation {recommendation.id}")
    
    def save_recommended_universities(
        self, 
        recommendations: List[Dict[str, Any]], 
        recommendation_id: str, 
        session: Session
    ) -> None:
        """Save universities to memory."""
        self.recommended_universities[recommendation_id] = recommendations
        logger.info(f"Mock saved {len(recommendations)} universities for recommendation {recommendation_id}")
    
    def get_recommendation_by_id(self, recommendation_id: str, session: Session) -> Optional[Recommendation]:
        """Get recommendation from memory."""
        return self.recommendations.get(recommendation_id)
    
    def get_user_recommendations(
        self, 
        user_id: str, 
        session: Session, 
        limit: int = None
    ) -> List[Recommendation]:
        """Get user recommendations from memory."""
        user_recs = [
            rec for rec in self.recommendations.values() 
            if str(rec.user_id) == user_id
        ]
        user_recs.sort(key=lambda x: x.created_at, reverse=True)
        
        if limit:
            user_recs = user_recs[:limit]
        
        return user_recs
    
    def get_recommended_universities(
        self, 
        recommendation_id: str, 
        session: Session
    ) -> List[RecommendedUniversity]:
        """Get universities from memory."""
        universities_data = self.recommended_universities.get(recommendation_id, [])
        
        # Convert to RecommendedUniversity objects for consistency
        universities = []
        for data in universities_data:
            uni = RecommendedUniversity(
                recommendation_id=recommendation_id,
                university_id=data.get("id"),
                user_score=data.get("user_score", 0.0),
                classification=data.get("classification"),
                extra_data=data
            )
            universities.append(uni)
        
        return universities