"""
University repository for handling all university-related database operations.

This module implements the repository pattern to separate data access logic
from business logic, making the codebase more testable and maintainable.
"""

from abc import ABC, abstractmethod
from typing import List, Dict, Any, Optional
import logging
import pandas as pd
from sqlalchemy import Engine, text
from sqlalchemy.orm import Session

from app.core.db import engine as default_engine

logger = logging.getLogger(__name__)


class UniversityRepository(ABC):
    """Abstract base class for university data access."""
    
    @abstractmethod
    def find_by_criteria(self, criteria: Dict[str, Any]) -> pd.DataFrame:
        """Find universities matching given criteria."""
        pass
    
    @abstractmethod
    def get_programs_for_universities(self, university_ids: List[str], cip_pattern: str = None) -> Dict[str, List[str]]:
        """Fetch programs for multiple universities in one query."""
        pass
    
    @abstractmethod
    def get_athletics_for_universities(self, university_ids: List[str]) -> Dict[str, List[str]]:
        """Fetch athletics for multiple universities."""
        pass
    
    @abstractmethod
    def get_extracurriculars_for_universities(self, university_ids: List[str]) -> Dict[str, List[str]]:
        """Fetch extracurriculars for multiple universities."""
        pass


class SQLUniversityRepository(UniversityRepository):
    """SQL-based implementation of the university repository."""
    
    def __init__(self, engine: Engine = None):
        """Initialize with database engine."""
        self.engine = engine or default_engine
    
    def find_by_criteria(self, criteria: Dict[str, Any]) -> pd.DataFrame:
        """
        Find universities matching search criteria using parameterized queries.
        
        Args:
            criteria: Dictionary containing search parameters including:
                - cip_pattern: CIP code pattern for major matching
                - campus_size_param: Campus size preference
                - campus_size_numeric: Numeric campus size threshold
                - campus_setting_param: Campus setting preference
                - course_rigor_param: Course rigor preference
                - preferred_states: List of preferred states
                - student_sat: Student SAT score
                - student_act: Student ACT score
                - student_gpa: Student GPA
                - athletics_list: List of preferred athletic activities
                - extracurriculars_list: List of preferred extracurriculars
        
        Returns:
            DataFrame containing matching universities with match indicators
        """
        query = self._build_university_search_query()
        
        logger.info("Executing university search with criteria")
        
        try:
            with self.engine.connect() as connection:
                result = connection.execute(query, criteria)
                df = pd.DataFrame(result.fetchall(), columns=result.keys())
            
            logger.info(f"Found {len(df)} universities matching criteria")
            return df
            
        except Exception as e:
            logger.error(f"Error executing university search: {e}")
            raise
    
    def get_programs_for_universities(self, university_ids: List[str], cip_pattern: str = None) -> Dict[str, List[str]]:
        """
        Batch fetch programs for multiple universities.
        
        Args:
            university_ids: List of university IDs
            cip_pattern: Optional CIP code pattern to filter programs
        
        Returns:
            Dictionary mapping university_id to list of program titles
        """
        if not university_ids:
            return {}
        
        if cip_pattern:
            query = text("""
                SELECT 
                    university_id,
                    ARRAY_AGG(title) AS programs
                FROM programs
                WHERE CAST(cip_code AS TEXT) SIMILAR TO :cip_pattern
                    AND university_id = ANY(CAST(:university_ids AS uuid[]))
                GROUP BY university_id
            """)
            params = {
                'cip_pattern': cip_pattern,
                'university_ids': university_ids
            }
        else:
            query = text("""
                SELECT 
                    university_id,
                    ARRAY_AGG(title) AS programs
                FROM programs
                WHERE university_id = ANY(CAST(:university_ids AS uuid[]))
                GROUP BY university_id
            """)
            params = {'university_ids': university_ids}
        
        try:
            with self.engine.connect() as connection:
                result = connection.execute(query, params)
                programs_map = {str(row.university_id): list(row.programs) for row in result}
            
            logger.debug(f"Fetched programs for {len(programs_map)} universities")
            return programs_map
            
        except Exception as e:
            logger.error(f"Error fetching programs: {e}")
            # Re-raise as DatabaseError for security and error tracking
            from app.exceptions import DatabaseError
            raise DatabaseError("select", "programs", e)
    
    def get_athletics_for_universities(self, university_ids: List[str]) -> Dict[str, List[str]]:
        """Batch fetch athletics for multiple universities."""
        if not university_ids:
            return {}
        
        query = text("""
            SELECT 
                university_id,
                ARRAY_AGG(title) AS athletics
            FROM athletics
            WHERE university_id = ANY(CAST(:university_ids AS uuid[]))
            GROUP BY university_id
        """)
        
        try:
            with self.engine.connect() as connection:
                result = connection.execute(query, {'university_ids': university_ids})
                athletics_map = {str(row.university_id): list(row.athletics) for row in result}
            
            logger.debug(f"Fetched athletics for {len(athletics_map)} universities")
            return athletics_map
            
        except Exception as e:
            logger.error(f"Error fetching athletics: {e}")
            return {}
    
    def get_extracurriculars_for_universities(self, university_ids: List[str]) -> Dict[str, List[str]]:
        """Batch fetch extracurriculars for multiple universities."""
        if not university_ids:
            return {}
        
        query = text("""
            SELECT 
                university_id,
                ARRAY_AGG(title) AS extracurriculars
            FROM extracurriculars
            WHERE university_id = ANY(CAST(:university_ids AS uuid[]))
            GROUP BY university_id
        """)
        
        try:
            with self.engine.connect() as connection:
                result = connection.execute(query, {'university_ids': university_ids})
                extracurriculars_map = {str(row.university_id): list(row.extracurriculars) for row in result}
            
            logger.debug(f"Fetched extracurriculars for {len(extracurriculars_map)} universities")
            return extracurriculars_map
            
        except Exception as e:
            logger.error(f"Error fetching extracurriculars: {e}")
            return {}
    
    def get_university_details(self, university_ids: List[str]) -> Dict[str, Dict[str, Any]]:
        """
        Fetch detailed information for specific universities.
        
        Args:
            university_ids: List of university IDs to fetch
        
        Returns:
            Dictionary mapping university_id to university details
        """
        if not university_ids:
            return {}
        
        query = text("""
            SELECT 
                id,
                name,
                state,
                school_size,
                campus_setting,
                sat_min,
                sat_perc25,
                sat_perc75,
                act_min,
                act_perc25,
                act_perc75,
                cgpa_min,
                cgpa_perc25,
                cgpa_perc75,
                is_rigor
            FROM universities
            WHERE id = ANY(CAST(:university_ids AS uuid[]))
        """)
        
        try:
            with self.engine.connect() as connection:
                result = connection.execute(query, {'university_ids': university_ids})
                universities = {}
                
                for row in result:
                    universities[str(row.id)] = {
                        'id': str(row.id),
                        'name': row.name,
                        'state': row.state,
                        'school_size': row.school_size,
                        'campus_setting': row.campus_setting,
                        'admissions': {
                            'sat_min': row.sat_min,
                            'sat_perc25': row.sat_perc25,
                            'sat_perc75': row.sat_perc75,
                            'act_min': row.act_min,
                            'act_perc25': row.act_perc25,
                            'act_perc75': row.act_perc75,
                            'cgpa_min': row.cgpa_min,
                            'cgpa_perc25': row.cgpa_perc25,
                            'cgpa_perc75': row.cgpa_perc75,
                        },
                        'is_rigor': row.is_rigor
                    }
            
            logger.debug(f"Fetched details for {len(universities)} universities")
            return universities
            
        except Exception as e:
            logger.error(f"Error fetching university details: {e}")
            return {}
    
    def _build_university_search_query(self) -> text:
        """Build the comprehensive university search query."""
        return text("""
            SELECT
                DISTINCT
                u.id,
                u.s_card_id,
                u.name,
                u.state,
                u.school_size,
                u.campus_setting,
                -- Major match using parameterized pattern
                (CASE 
                    WHEN :cip_pattern = '' THEN FALSE
                    ELSE (CAST(p.cip_code AS TEXT) SIMILAR TO :cip_pattern)
                END) AS "major_match",
                -- School size match
                -- When no preference is given, treat as neutral (TRUE)
                (CASE 
                    WHEN :campus_size_param = '' THEN TRUE
                    ELSE (u.school_size > :campus_size_numeric)
                END) AS "campus_size_match",
                -- Campus setting match
                -- When no preference is given, treat as neutral (TRUE)
                (CASE 
                    WHEN :campus_setting_param = '' THEN TRUE
                    ELSE (u.campus_setting = :campus_setting_param)
                END) AS "campus_setting_match",
                -- Location match using array parameter
                -- When no preference is given, treat as neutral (TRUE) to avoid filtering
                (CASE 
                    WHEN array_length(CAST(:preferred_states AS text[]), 1) IS NULL THEN TRUE
                    ELSE (u.state = ANY(CAST(:preferred_states AS text[])))
                END) AS "location_match",
                -- Course rigor match
                -- When no preference is given, treat as neutral (TRUE)
                (CASE 
                    WHEN :course_rigor_enabled = false THEN TRUE
                    ELSE (u.is_rigor = :course_rigor_param)
                END) AS "course_rigor_match",
                -- Academic requirements
                (:student_sat >= COALESCE(u.sat_min, u.sat_perc25)) AS "sat_requirement_met",
                (:student_act >= COALESCE(u.act_min, u.act_perc25)) AS "act_requirement_met",  
                (:student_gpa >= COALESCE(u.cgpa_min, u.cgpa_perc25)) AS "gpa_requirement_met",
                -- Athletics match using subquery with array parameter
                -- When no preference is given, treat as neutral (TRUE)
                (CASE 
                    WHEN array_length(CAST(:athletics_list AS text[]), 1) IS NULL THEN TRUE
                    ELSE EXISTS (
                        SELECT 1 FROM athletics a2 
                        WHERE a2.university_id = u.id 
                        AND a2.title = ANY(CAST(:athletics_list AS text[]))
                    )
                END) AS "athletics_match",
                -- Extracurricular match using subquery with array parameter
                -- When no preference is given, treat as neutral (TRUE)
                (CASE 
                    WHEN array_length(CAST(:extracurriculars_list AS text[]), 1) IS NULL THEN TRUE
                    ELSE EXISTS (
                        SELECT 1 FROM extracurriculars e2 
                        WHERE e2.university_id = u.id 
                        AND e2.title = ANY(CAST(:extracurriculars_list AS text[]))
                    )
                END) AS "extracurricular_match",
                -- School type match using ownership field
                -- When no preference is given, treat as neutral (TRUE)
                (CASE 
                    WHEN :school_type_param = '' THEN TRUE
                    WHEN :school_type_param = 'public' THEN (u.ownership = 'public')
                    WHEN :school_type_param = 'private' THEN (u.ownership IN ('private nonprofit', 'proprietary'))
                    ELSE TRUE  -- Default to TRUE for unknown values
                END) AS "school_type_match"
            FROM universities u
            JOIN programs p ON u.id = p.university_id
            WHERE p.cip_code IS NOT NULL
        """)


class CachedUniversityRepository(SQLUniversityRepository):
    """Repository with advanced caching capabilities using the cache manager."""
    
    def __init__(self, engine: Engine = None, cache_ttl: int = 3600):
        """
        Initialize with caching support using the global cache manager.
        
        Args:
            engine: Database engine
            cache_ttl: Cache time-to-live in seconds (used for method-specific overrides)
        """
        super().__init__(engine)
        self.cache_ttl = cache_ttl
        # Import here to avoid circular imports
        from app.support.cache_manager import cache_manager
        self.cache_manager = cache_manager
    
    def find_by_criteria(self, criteria: Dict[str, Any]) -> pd.DataFrame:
        """Cached version of university search."""
        from app.support.cache_manager import cached
        
        # Generate cache key from criteria
        import json
        import hashlib
        criteria_str = json.dumps(criteria, sort_keys=True, default=str)
        cache_key = f"university_search_{hashlib.md5(criteria_str.encode()).hexdigest()}"
        
        # Try cache first
        cache = self.cache_manager.get_cache('university')
        cached_result = cache.get(cache_key)
        if cached_result is not None:
            logger.debug(f"Cache hit for university search: {cache_key}")
            return cached_result
        
        # Execute search and cache result
        result = super().find_by_criteria(criteria)
        cache.set(cache_key, result, self.cache_ttl)
        logger.debug(f"Cache miss for university search: {cache_key} - result cached")
        
        return result
    
    def get_programs_for_universities(self, university_ids: List[str], cip_pattern: str = None) -> Dict[str, List[str]]:
        """Cached version of program fetching with improved key generation."""
        import json
        import hashlib
        
        # Generate stable cache key (convert UUIDs to strings for JSON serialization)
        key_data = {
            'university_ids': sorted([str(uid) for uid in university_ids]),
            'cip_pattern': cip_pattern
        }
        key_str = json.dumps(key_data, sort_keys=True)
        cache_key = f"programs_{hashlib.md5(key_str.encode()).hexdigest()}"
        
        # Try cache first
        cache = self.cache_manager.get_cache('programs')
        cached_result = cache.get(cache_key)
        if cached_result is not None:
            logger.debug(f"Cache hit for programs: {cache_key}")
            return cached_result
        
        # Fetch from database and cache
        result = super().get_programs_for_universities(university_ids, cip_pattern)
        cache.set(cache_key, result, 1800)  # 30 minutes for programs
        logger.debug(f"Cache miss for programs: {cache_key} - result cached")
        
        return result
    
    def get_athletics_for_universities(self, university_ids: List[str]) -> Dict[str, List[str]]:
        """Cached version of athletics fetching."""
        import json
        import hashlib
        
        key_str = json.dumps(sorted([str(uid) for uid in university_ids]))
        cache_key = f"athletics_{hashlib.md5(key_str.encode()).hexdigest()}"
        
        cache = self.cache_manager.get_cache('programs')  # Reuse programs cache
        cached_result = cache.get(cache_key)
        if cached_result is not None:
            logger.debug(f"Cache hit for athletics: {cache_key}")
            return cached_result
        
        result = super().get_athletics_for_universities(university_ids)
        cache.set(cache_key, result, 1800)  # 30 minutes
        logger.debug(f"Cache miss for athletics: {cache_key} - result cached")
        
        return result
    
    def get_extracurriculars_for_universities(self, university_ids: List[str]) -> Dict[str, List[str]]:
        """Cached version of extracurriculars fetching."""
        import json
        import hashlib
        
        key_str = json.dumps(sorted([str(uid) for uid in university_ids]))
        cache_key = f"extracurriculars_{hashlib.md5(key_str.encode()).hexdigest()}"
        
        cache = self.cache_manager.get_cache('programs')  # Reuse programs cache
        cached_result = cache.get(cache_key)
        if cached_result is not None:
            logger.debug(f"Cache hit for extracurriculars: {cache_key}")
            return cached_result
        
        result = super().get_extracurriculars_for_universities(university_ids)
        cache.set(cache_key, result, 1800)  # 30 minutes
        logger.debug(f"Cache miss for extracurriculars: {cache_key} - result cached")
        
        return result
    
    def get_university_details(self, university_ids: List[str]) -> Dict[str, Dict[str, Any]]:
        """Cached version of university details fetching."""
        import json
        import hashlib
        
        key_str = json.dumps(sorted([str(uid) for uid in university_ids]))
        cache_key = f"university_details_{hashlib.md5(key_str.encode()).hexdigest()}"
        
        cache = self.cache_manager.get_cache('university')
        cached_result = cache.get(cache_key)
        if cached_result is not None:
            logger.debug(f"Cache hit for university details: {cache_key}")
            return cached_result
        
        result = super().get_university_details(university_ids)
        cache.set(cache_key, result, self.cache_ttl)  # 1 hour default
        logger.debug(f"Cache miss for university details: {cache_key} - result cached")
        
        return result
    
    def clear_cache(self):
        """Clear all cached data."""
        self.cache_manager.clear_all()
        logger.info("University repository caches cleared")
    
    def get_cache_stats(self) -> Dict[str, Any]:
        """Get cache statistics."""
        return self.cache_manager.get_all_stats()


class MockUniversityRepository(UniversityRepository):
    """Mock repository for testing purposes."""
    
    def __init__(self, mock_data: Dict[str, Any] = None):
        """Initialize with mock data."""
        self.mock_data = mock_data or self._default_mock_data()
    
    def find_by_criteria(self, criteria: Dict[str, Any]) -> pd.DataFrame:
        """Return mock university data."""
        logger.info("Returning mock university data")
        return pd.DataFrame(self.mock_data["universities"])
    
    def get_programs_for_universities(self, university_ids: List[str], cip_pattern: str = None) -> Dict[str, List[str]]:
        """Return mock programs data."""
        return self.mock_data.get("programs", {})
    
    def get_athletics_for_universities(self, university_ids: List[str]) -> Dict[str, List[str]]:
        """Return mock athletics data."""
        return self.mock_data.get("athletics", {})
    
    def get_extracurriculars_for_universities(self, university_ids: List[str]) -> Dict[str, List[str]]:
        """Return mock extracurriculars data."""
        return self.mock_data.get("extracurriculars", {})
    
    def _default_mock_data(self) -> Dict[str, Any]:
        """Generate default mock data."""
        return {
            "universities": [
                {
                    "id": "test-uni-1",
                    "name": "Test University 1",
                    "state": "CA",
                    "school_size": 15000,
                    "campus_setting": "urban",
                    "major_match": True,
                    "campus_size_match": True,
                    "campus_setting_match": True,
                    "location_match": True,
                    "sat_requirement_met": True,
                    "act_requirement_met": True,
                    "gpa_requirement_met": True,
                    "athletics_match": True,
                    "extracurricular_match": True,
                    "course_rigor_match": True
                }
            ],
            "programs": {
                "test-uni-1": ["Computer Science", "Engineering"]
            },
            "athletics": {
                "test-uni-1": ["Basketball", "Soccer"]
            },
            "extracurriculars": {
                "test-uni-1": ["Debate Club", "Drama Club"]
            }
        }