"""
Optimized version of the recommendation engine with performance improvements.

This version addresses Priority 3 performance optimizations:
- Fixes N+1 query problems with batch operations
- Implements caching for frequently accessed data
- Vectorizes DataFrame operations for better performance
"""

import logging
from typing import Dict, Any, List
from dataclasses import dataclass
import pandas as pd
from sqlalchemy.orm import Session
import uuid

from app.support.recommendation_engine import (
    RecommendationRequest,
    RecommendationResponse,
    AcademicProfile,
    StudentPreferences
)
from app.support.university_matcher import DatabaseUniversityMatcher
from app.support.recommendation_enricher import AIRecommendationEnricher
from app.support.recommendation_persister import DatabaseRecommendationPersister
from app.repositories.university_repository import CachedUniversityRepository
from app.repositories.recommendation_repository import CachedRecommendationRepository
from app.support.vectorized_operations import VectorizedScorer, VectorizedDataProcessor, optimize_dataframe_memory
from app.constants.recommendation_status import RecommendationStatus
from app.models.recommendation import Recommendation

logger = logging.getLogger(__name__)


# Resource limits removed - no filtering by count or time


def _sanitize_for_json(data):
    """Recursively sanitize data to ensure it's JSON serializable."""
    if isinstance(data, dict):
        return {key: _sanitize_for_json(value) for key, value in data.items()}
    elif isinstance(data, list):
        return [_sanitize_for_json(item) for item in data]
    elif isinstance(data, uuid.UUID):
        logger.debug(f"Converting UUID to string: {data}")
        return str(data)
    elif pd.isna(data):
        return None
    elif hasattr(data, 'item'):  # numpy/pandas scalar types
        return data.item()
    elif hasattr(data, '__str__') and not isinstance(data, (str, int, float, bool)):
        # Convert other complex types to string as fallback
        return str(data)
    else:
        return data


def _check_for_uuids(data, path="root"):
    """Debug function to find UUID objects in data structure."""
    found_uuid = False
    if isinstance(data, dict):
        for key, value in data.items():
            if _check_for_uuids(value, f"{path}.{key}"):
                found_uuid = True
    elif isinstance(data, list):
        for i, item in enumerate(data):
            if _check_for_uuids(item, f"{path}[{i}]"):
                found_uuid = True
    elif isinstance(data, uuid.UUID):
        logger.warning(f"Found UUID object at {path}: {data}")
        return True
    return found_uuid


@dataclass
class PerformanceMetrics:
    """Track performance metrics for optimization."""
    university_search_time: float = 0.0
    batch_enrichment_time: float = 0.0
    scoring_time: float = 0.0
    persistence_time: float = 0.0
    total_time: float = 0.0
    universities_processed: int = 0
    cache_hits: int = 0
    cache_misses: int = 0


class OptimizedRecommendationEngine:
    """
    Performance-optimized recommendation engine.
    
    Key optimizations:
    1. Batch operations for N+1 query elimination
    2. Caching for frequently accessed data
    3. Vectorized DataFrame operations
    4. Memory-efficient data processing
    """
    
    def __init__(self, cache_ttl: int = 3600):
        """Initialize with cached repositories and vectorized operations for better performance."""
        self.university_repository = CachedUniversityRepository(cache_ttl=cache_ttl)
        self.recommendation_repository = CachedRecommendationRepository(cache_ttl=300)  # 5 min cache
        
        # Initialize components with cached repositories
        self.matcher = DatabaseUniversityMatcher(self.university_repository)
        self.scorer = VectorizedScorer()  # Use vectorized scorer instead
        self.data_processor = VectorizedDataProcessor()  # Add data processor
        self.enricher = AIRecommendationEnricher()
        self.persister = DatabaseRecommendationPersister(self.recommendation_repository)
        
        self.metrics = PerformanceMetrics()
    
    def generate_recommendations(
        self, 
        request: RecommendationRequest, 
        session: Session
    ) -> RecommendationResponse:
        """
        Generate optimized recommendations with performance tracking.
        
        Args:
            request: Recommendation request data
            session: Database session
            
        Returns:
            Optimized recommendation response
        """
        import time
        start_time = time.time()
        
        try:
            logger.info("Starting optimized recommendation generation")
            
            # Step 1: Find matching universities (with caching)
            logger.info("Step 1: Finding universities with caching")
            universities_df = self._find_universities_with_caching(request)
            if universities_df.empty:
                return RecommendationResponse.empty()
            
            logger.info(f"Found {len(universities_df)} universities")
            
            # Step 2: Vectorized scoring operations
            logger.info("Step 2: Vectorized scoring operations")
            scored_universities = self._vectorized_scoring(universities_df, request)
            logger.info(f"Scored universities shape: {scored_universities.shape}")
            
            # Step 3: Batch enrichment (programs, athletics, etc.)
            logger.info("Step 3: Batch enrichment")
            enriched_universities = self._batch_enrich_universities(scored_universities, request)
            logger.info(f"Enriched universities type: {type(enriched_universities)}")
            
            # Step 4: AI enrichment with rate limiting
            logger.info("Step 4: AI enrichment with rate limiting")
            final_recommendations = self._ai_enrich_with_batching(enriched_universities)
            
            logger.info(f"Final recommendations type: {type(final_recommendations)}, length: {len(final_recommendations) if isinstance(final_recommendations, list) else 'N/A'}")
            
            # Debug: Check for UUIDs before persistence
            logger.info("Checking for UUIDs in final_recommendations before persistence")
            _check_for_uuids(final_recommendations, "final_recommendations")
            
            # Step 5: Batch persistence
            logger.info("Step 5: Batch persistence")
            recommendation = self._create_and_save_recommendation(
                request, final_recommendations, session
            )
            
            # Track performance metrics
            self.metrics.total_time = time.time() - start_time
            self.metrics.universities_processed = len(final_recommendations)
            
            logger.info(f"Optimized recommendations generated in {self.metrics.total_time:.2f}s")
            logger.info(f"Cache hits: {self.metrics.cache_hits}, Cache misses: {self.metrics.cache_misses}")
            
            # Sanitize data for JSON serialization
            logger.info("Checking for UUIDs before sanitization")
            _check_for_uuids(final_recommendations, "pre_sanitization")
            
            sanitized_recommendations = _sanitize_for_json(final_recommendations)
            
            logger.info("Checking for UUIDs after sanitization")
            _check_for_uuids(sanitized_recommendations, "post_sanitization")
            
            return RecommendationResponse.success(sanitized_recommendations)
            
        except Exception as e:
            import traceback
            logger.error(f"Error in optimized recommendation generation at line {traceback.extract_tb(e.__traceback__)[-1].lineno}: {e}")
            logger.error(f"Full traceback: {traceback.format_exc()}")
            return RecommendationResponse.system_error(str(e))
    
    def _find_universities_with_caching(self, request: RecommendationRequest) -> pd.DataFrame:
        """Find universities with caching optimization."""
        import time
        start_time = time.time()
        
        criteria = self.matcher.build_search_criteria(
            request.academic_profile, 
            request.preferences
        )
        
        # Use cached repository for university search
        universities_df = self.university_repository.find_by_criteria(criteria)
        
        self.metrics.university_search_time = time.time() - start_time
        logger.info(f"University search completed in {self.metrics.university_search_time:.2f}s")
        
        return universities_df
    
    def _vectorized_scoring(self, universities_df: pd.DataFrame, request: RecommendationRequest) -> pd.DataFrame:
        """
        Vectorized scoring operations using the optimized scorer.
        
        Uses the VectorizedScorer for maximum performance.
        """
        import time
        start_time = time.time()
        
        logger.info("Performing vectorized scoring calculations")
        
        # Optimize memory usage before processing
        universities_df = optimize_dataframe_memory(universities_df)
        
        # Use the vectorized scorer for all calculations
        universities_df = self.scorer.calculate_all_scores(universities_df)
        
        # Filter and rank using vectorized operations
        universities_df = self.data_processor.filter_and_rank_universities(
            universities_df,
            min_score=0.0,
            max_per_classification=2,
            sort_columns=['classification', 'university_score', 'school_size']
        )
        
        self.metrics.scoring_time = time.time() - start_time
        logger.info(f"Optimized vectorized scoring completed in {self.metrics.scoring_time:.2f}s")
        
        # Generate performance statistics
        stats = self.data_processor.calculate_aggregated_stats(universities_df)
        logger.info(f"Scoring stats: {stats.get('classification_counts', {})} universities by classification")
        
        return universities_df
    
    def _batch_enrich_universities(self, universities_df: pd.DataFrame, request: RecommendationRequest) -> pd.DataFrame:
        """
        Batch enrich universities to eliminate N+1 queries.
        
        This is the key optimization that fixes the N+1 query problem.
        """
        import time
        start_time = time.time()
        
        logger.info("Starting batch enrichment to eliminate N+1 queries")
        
        if universities_df.empty:
            return universities_df
        
        university_ids = universities_df['id'].tolist()
        
        # Batch fetch all related data in single queries
        cip_pattern = self._build_cip_pattern(request.preferences.majors)
        
        # Single query for all programs (eliminates N+1)
        programs_map = self.university_repository.get_programs_for_universities(
            university_ids, cip_pattern
        )
        
        # Single query for all athletics (eliminates N+1)
        athletics_map = self.university_repository.get_athletics_for_universities(
            university_ids
        )
        
        # Single query for all extracurriculars (eliminates N+1)
        extracurriculars_map = self.university_repository.get_extracurriculars_for_universities(
            university_ids
        )
        
        # Use vectorized data processor for efficient enrichment
        universities_df = self.data_processor.enrich_with_batch_data(
            universities_df,
            programs_map=programs_map,
            athletics_map=athletics_map,
            extracurriculars_map=extracurriculars_map
        )
        
        self.metrics.batch_enrichment_time = time.time() - start_time
        logger.info(f"Batch enrichment completed in {self.metrics.batch_enrichment_time:.2f}s")
        logger.info(f"Eliminated {len(university_ids)} potential N+1 queries")
        
        return universities_df
    
    def _ai_enrich_with_batching(self, universities_df: pd.DataFrame) -> List[Dict[str, Any]]:
        """
        AI enrichment with intelligent batching and rate limiting.
        
        Groups similar universities to reduce API calls and implements
        efficient rate limiting.
        """
        import time
        
        logger.info("Starting optimized AI enrichment")
        
        # Convert to list of dictionaries for processing
        logger.info(f"Converting DataFrame to dict, columns: {universities_df.columns.tolist()}")
        recommendations = universities_df.to_dict('records')
        
        # Check for UUIDs immediately after DataFrame conversion
        logger.info("Checking for UUIDs immediately after DataFrame to_dict conversion")
        _check_for_uuids(recommendations, "after_dataframe_conversion")
        
        # Sanitize UUID objects from pandas conversion
        logger.info("Sanitizing UUID objects from pandas conversion")
        recommendations = _sanitize_for_json(recommendations)
        
        # Verify UUIDs are cleaned up
        logger.info("Checking for UUIDs after DataFrame conversion sanitization")
        _check_for_uuids(recommendations, "after_dataframe_sanitization")
        
        # Group similar universities for batch processing
        batches = self._group_universities_for_ai_batching(recommendations)
        
        enriched_recommendations = []
        
        for batch in batches:
            try:
                # Process batch with controlled rate limiting
                batch_results = self.enricher.enrich_batch(batch)
                enriched_recommendations.extend(batch_results)
                
                # Intelligent delay based on batch size
                time.sleep(max(1.0, len(batch) * 0.5))
                
            except Exception as e:
                logger.warning(f"AI enrichment failed for batch: {e}")
                # Fall back to basic recommendations without AI enrichment
                enriched_recommendations.extend(batch)
        
        logger.info(f"AI enrichment completed for {len(enriched_recommendations)} recommendations")
        return enriched_recommendations
    
    def _group_universities_for_ai_batching(self, recommendations: List[Dict[str, Any]]) -> List[List[Dict[str, Any]]]:
        """
        Group universities by similar characteristics for efficient AI processing.
        
        This reduces the number of API calls by processing similar universities together.
        """
        # Group by classification and similar match patterns
        groups = {}
        
        for rec in recommendations:
            # Create grouping key based on classification and major matches
            key = (
                rec.get('classification', 'Unknown'),
                rec.get('major_match', False),
                rec.get('location_match', False)
            )
            
            if key not in groups:
                groups[key] = []
            groups[key].append(rec)
        
        # Convert to batches of reasonable size (max 3 per batch)
        batches = []
        for group in groups.values():
            for i in range(0, len(group), 3):
                batches.append(group[i:i+3])
        
        return batches
    
    def _create_and_save_recommendation(
        self, 
        request: RecommendationRequest, 
        recommendations: List[Dict[str, Any]], 
        session: Session
    ) -> Recommendation:
        """Create and save recommendation with batch operations."""
        import time
        start_time = time.time()
        
        # Create recommendation record
        recommendation = Recommendation(
            user_id=request.user_id,
            status=RecommendationStatus.COMPLETED_WITH_ENRICHMENT,
            total_count=len(recommendations)
        )
        
        # Save using optimized persister
        self.persister.save_recommendation_with_universities(
            recommendation, recommendations, session
        )
        
        self.metrics.persistence_time = time.time() - start_time
        logger.info(f"Batch persistence completed in {self.metrics.persistence_time:.2f}s")
        
        return recommendation
    
    def _build_cip_pattern(self, majors: List[str]) -> str:
        """Build CIP code pattern for major matching."""
        from app.utilities import get_cip_themes
        
        major_to_cip_mapping = get_cip_themes()
        cip_data = []
        
        # Build a mapping from theme to cip_codes
        theme_to_cip = {
            cip_info["theme"]: cip_info["cip_codes"] for cip_info in major_to_cip_mapping
        }
        
        for major in majors:
            if major in theme_to_cip:
                for cip in theme_to_cip[major]:
                    cip_data.append(str(cip))
        
        return "|".join(m.replace("*", "") + "%" for m in cip_data)
    
    def get_performance_metrics(self) -> PerformanceMetrics:
        """Get performance metrics for monitoring."""
        return self.metrics
    
    
    
    def clear_caches(self):
        """Clear all caches for memory management."""
        self.university_repository.clear_cache()
        self.recommendation_repository.clear_cache()
        logger.info("All caches cleared")


def generate_optimized_recommendations(
    academic_profile: Dict[str, Any],
    student_preferences: Dict[str, Any],
    user_id: str,
    session: Session,
    cache_ttl: int = 3600
) -> Dict[str, Any]:
    """
    Generate recommendations using the optimized engine.
    
    This is a drop-in replacement for the original generate_recommendations function
    with significant performance improvements.
    
    Args:
        academic_profile: Student's academic information
        student_preferences: Student's preferences
        user_id: User identifier
        session: Database session
        cache_ttl: Cache time-to-live in seconds
        
    Returns:
        Dictionary containing status, data, and performance metrics
    """
    try:
        # Create optimized engine
        engine = OptimizedRecommendationEngine(cache_ttl=cache_ttl)
        
        # Convert to structured request
        request = RecommendationRequest(
            academic_profile=AcademicProfile.from_dict(academic_profile),
            preferences=StudentPreferences.from_dict(student_preferences),
            user_id=user_id
        )
        
        # Generate recommendations
        response = engine.generate_recommendations(request, session)
        
        # Get performance metrics
        metrics = engine.get_performance_metrics()
        
        return {
            "status": "success" if response.status in ["success", "success_enriched"] else "error",
            "data": response.recommendations,
            "error": response.error,
            "performance_metrics": {
                "total_time": metrics.total_time,
                "university_search_time": metrics.university_search_time,
                "scoring_time": metrics.scoring_time,
                "batch_enrichment_time": metrics.batch_enrichment_time,
                "persistence_time": metrics.persistence_time,
                "universities_processed": metrics.universities_processed,
                "cache_hits": metrics.cache_hits,
                "cache_misses": metrics.cache_misses
            }
        }
        
    except Exception as e:
        logger.error(f"Error in optimized recommendation generation: {e}")
        return {
            "status": "error",
            "data": [],
            "error": f"Optimized engine error: {str(e)}",
            "performance_metrics": None
        }