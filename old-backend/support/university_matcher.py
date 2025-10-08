import pandas as pd
import logging
from sqlalchemy import text
from typing import Dict, Any

from app.core.db import engine
from app.support.recommendation_engine import UniversityMatcher, RecommendationRequest
from app.utilities import get_cip_themes

logger = logging.getLogger(__name__)

major_to_cip_mapping = get_cip_themes()


class DatabaseUniversityMatcher(UniversityMatcher):
    """Concrete implementation of university matching using database queries."""
    
    def __init__(self, university_repository=None):
        """Initialize with optional university repository for dependency injection."""
        self.university_repository = university_repository
    
    def find_matching_universities(self, request: RecommendationRequest) -> pd.DataFrame:
        """Find universities using parameterized SQL queries."""
        
        # Build CIP code pattern from majors
        cip_data = []
        theme_to_cip = {
            cip_info["theme"]: cip_info["cip_codes"] for cip_info in major_to_cip_mapping
        }
        
        cip_data = [
            str(cip)
            for major in request.preferences.majors
            if major in theme_to_cip
            for cip in theme_to_cip[major]
        ]
        
        cip_code_pattern = "|".join(m.replace("*", "") + "%" for m in cip_data)
        
        # Prepare query parameters
        query_params = self._build_query_parameters(request, cip_code_pattern)
        
        # Execute parameterized query
        university_matching_query = self._build_university_query()
        
        logger.info(f"Executing university matching query for user {request.user_id}")
        
        with engine.connect() as connection:
            result = connection.execute(university_matching_query, query_params)
            df = pd.DataFrame(result.fetchall(), columns=result.keys())
        
        if len(df) == 0:
            logger.warning(f"No published universities found matching criteria for user {request.user_id}")
        else:
            logger.info(f"Found {len(df)} matching published universities for user {request.user_id}")
        
        # Add CIP pattern to the dataframe for later use
        df.attrs['cip_pattern'] = cip_code_pattern
        
        return df
    
    def build_search_criteria(self, academic_profile, preferences) -> Dict[str, Any]:
        """Build search criteria from academic profile and preferences."""
        # Create a mock request to reuse existing parameter building logic
        from app.support.recommendation_engine import RecommendationRequest
        request = RecommendationRequest(
            academic_profile=academic_profile,
            preferences=preferences, 
            user_id="temp"  # Not used in parameter building
        )
        
        # Build CIP code pattern from majors
        cip_data = []
        theme_to_cip = {
            cip_info["theme"]: cip_info["cip_codes"] for cip_info in major_to_cip_mapping
        }
        
        cip_data = [
            str(cip)
            for major in request.preferences.majors
            if major in theme_to_cip
            for cip in theme_to_cip[major]
        ]
        
        cip_code_pattern = "|".join(m.replace("*", "") + "%" for m in cip_data)
        
        return self._build_query_parameters(request, cip_code_pattern)
    
    def _build_query_parameters(self, request: RecommendationRequest, cip_pattern: str) -> Dict[str, Any]:
        """Build parameters for the SQL query with proper validation."""
        
        # Validate and sanitize numeric inputs
        student_sat = max(0, min(1600, request.academic_profile.sat_score or 0))
        student_act = max(0, min(36, request.academic_profile.act_score or 0))
        student_gpa = max(0.0, min(4.0, request.academic_profile.gpa or 0.0))
        
        # Process athletics and extracurriculars safely
        athletics_list = []
        if request.preferences.athletics:
            for item in request.preferences.athletics:
                if isinstance(item, dict) and 'sport' in item:
                    athletics_list.append(str(item['sport'])[:50])  # Limit length
        
        extracurriculars_list = []
        if request.preferences.extracurriculars:
            for item in request.preferences.extracurriculars:
                if isinstance(item, str):
                    extracurriculars_list.append(str(item)[:50])  # Limit length
        
        # Handle course rigor properly (convert string to boolean)
        course_rigor_raw = request.preferences.course_rigor or ""
        course_rigor = course_rigor_raw.lower() in ["true", "1", "yes"] if course_rigor_raw else False
        course_rigor_enabled = bool(course_rigor_raw)  # Track if user specified a preference
        
        return {
            'cip_pattern': cip_pattern,
            'campus_size_param': str(request.preferences.campus_size or ''),
            'campus_size_numeric': int(request.preferences.campus_size) if (
                request.preferences.campus_size and str(request.preferences.campus_size).isdigit()
            ) else 0,
            'campus_setting_param': str(request.preferences.campus_setting or '')[:20],
            'course_rigor_param': course_rigor,
            'course_rigor_enabled': course_rigor_enabled,
            'preferred_states': request.preferences.preferred_states if request.preferences.preferred_states else [],
            'student_sat': student_sat,
            'student_act': student_act,
            'student_gpa': student_gpa,
            'athletics_list': athletics_list if athletics_list else [],
            'extracurriculars_list': extracurriculars_list if extracurriculars_list else [],
            'school_type_param': str(request.preferences.school_type.value if request.preferences.school_type else '')
        }
    
    def _build_university_query(self) -> text:
        """Build the parameterized SQL query for university matching."""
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
                    WHEN :cip_pattern = '' THEN TRUE
                    ELSE (CAST(p.cip_code AS TEXT) SIMILAR TO :cip_pattern)
                END) AS "major_match",
                -- School size match
                (CASE 
                    WHEN :campus_size_param = '' THEN TRUE
                    ELSE (u.school_size > :campus_size_numeric)
                END) AS "campus_size_match",
                -- Campus setting match
                (CASE 
                    WHEN :campus_setting_param = '' THEN TRUE
                    ELSE (u.campus_setting = :campus_setting_param)
                END) AS "campus_setting_match",
                -- Location match using array parameter
                (CASE 
                    WHEN array_length(CAST(:preferred_states AS text[]), 1) IS NULL THEN TRUE
                    ELSE (u.state = ANY(CAST(:preferred_states AS text[])))
                END) AS "location_match",
                -- Course rigor match
                (CASE 
                    WHEN :course_rigor_enabled = false THEN TRUE
                    ELSE (u.is_rigor = :course_rigor_param)
                END) AS "course_rigor_match",
                -- Academic requirements
                (:student_sat >= COALESCE(u.sat_min, u.sat_perc25)) AS "sat_requirement_met",
                (:student_act >= COALESCE(u.act_min, u.act_perc25)) AS "act_requirement_met",  
                (:student_gpa >= COALESCE(u.cgpa_min, u.cgpa_perc25)) AS "gpa_requirement_met",
                -- Athletics match using subquery with array parameter
                (CASE 
                    WHEN array_length(CAST(:athletics_list AS text[]), 1) IS NULL THEN TRUE
                    ELSE EXISTS (
                        SELECT 1 FROM athletics a2 
                        WHERE a2.university_id = u.id 
                        AND a2.title = ANY(CAST(:athletics_list AS text[]))
                    )
                END) AS "athletics_match",
                -- Extracurricular match using subquery with array parameter
                (CASE 
                    WHEN array_length(CAST(:extracurriculars_list AS text[]), 1) IS NULL THEN TRUE
                    ELSE EXISTS (
                        SELECT 1 FROM extracurriculars e2 
                        WHERE e2.university_id = u.id 
                        AND e2.title = ANY(CAST(:extracurriculars_list AS text[]))
                    )
                END) AS "extracurricular_match"
            FROM universities u
            JOIN programs p ON u.id = p.university_id
            WHERE p.cip_code IS NOT NULL
                AND u.status = 'PUBLISHED'
        """)