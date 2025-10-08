"""
Playground data provider for university dataset filtering.

This module provides a simplified data filtering tool that:
- Filters universities by state, group, or wildcard search
- Returns raw university data without analysis or recommendations
- Focuses purely on data collection and filtering
"""

import logging
from typing import Dict, Any
from dataclasses import dataclass
from datetime import datetime
import pandas as pd
from sqlalchemy.orm import Session

from app.repositories.university_repository import CachedUniversityRepository

logger = logging.getLogger(__name__)


@dataclass
class PlaygroundDataRequest:
    """Simple request for playground data filtering."""
    dataset_filter: Dict[str, str]  # {"type": "state|group|wildcard", "value": "..."}
    max_universities: int = 100  # Default limit for universities to return


class PlaygroundDatasetFilter:
    """Handles dataset filtering for playground analysis."""

    def __init__(self, university_repository: CachedUniversityRepository):
        self.repository = university_repository

    def apply_filter(self, filter_config: Dict[str, str]) -> pd.DataFrame:
        """Apply dataset filter based on configuration."""
        filter_type = filter_config.get("type", "all")
        filter_value = filter_config.get("value", "")

        logger.info(f"Applying filter: {filter_type} = {filter_value}")

        if filter_type == "state":
            return self._filter_by_state(filter_value)
        elif filter_type == "group":
            return self._filter_by_group(filter_value)
        elif filter_type == "wildcard":
            return self._filter_by_wildcard(filter_value)
        else:
            return self._get_all_universities()

    def _filter_by_state(self, state_code: str) -> pd.DataFrame:
        """Filter universities by state code and include comprehensive data."""
        logger.info(f"Searching for comprehensive university data in state: {state_code}")

        from sqlalchemy import text

        try:
            with self.repository.engine.connect() as connection:
                # Comprehensive query including all university data, programs, athletics, and extracurriculars
                comprehensive_query = text("""
                    SELECT
                        u.id, u.s_card_id, u.name, u.version, u.website, u.school_size,
                        u.campus_setting, u.ownership, u.contact_phone, u.contact_email,
                        u.logo_url, u.banner_image_url, u.latitude, u.longitude,
                        u.address, u.city, u.state, u.region, u.division,
                        u.admission_rate, u.graduation_rate, u.common_app_url, u.institution_url,
                        u.early_action_deadline, u.regular_deadline, u.transfer_deadline,
                        u.sat_optional, u.sat_min, u.sat_avg, u.sat_perc25, u.sat_perc50, u.sat_perc75,
                        u.act_min, u.act_avg, u.act_perc25, u.act_perc50, u.act_perc75,
                        u.cgpa_min, u.cgpa_avg, u.cgpa_perc25, u.cgpa_perc50, u.cgpa_perc75,
                        u.is_rigor, u.university_group, u.status, u.created_at, u.updated_at,

                        -- Programs data (aggregated as JSON)
                        COALESCE(
                            (SELECT JSON_AGG(
                                JSON_BUILD_OBJECT(
                                    'id', p2.id,
                                    'title', p2.title,
                                    'cip_code', p2.cip_code,
                                    'level', p2.level,
                                    'duration', p2.duration,
                                    'credits', p2.credits,
                                    'pricing_type', p2.pricing_type,
                                    'flat_fee_in_state', p2.flat_fee_in_state,
                                    'flat_fee_out_of_state', p2.flat_fee_out_of_state
                                )
                            ) FROM programs p2 WHERE p2.university_id = u.id),
                            '[]'::json
                        ) as programs,

                        -- Athletics data (aggregated as JSON)
                        COALESCE(
                            (SELECT JSON_AGG(
                                JSON_BUILD_OBJECT(
                                    'id', a2.id,
                                    'title', a2.title,
                                    'gender', a2.gender,
                                    'division', a2.division
                                )
                            ) FROM athletics a2 WHERE a2.university_id = u.id),
                            '[]'::json
                        ) as athletics,

                        -- Extracurriculars data (aggregated as JSON)
                        COALESCE(
                            (SELECT JSON_AGG(
                                JSON_BUILD_OBJECT(
                                    'id', e2.id,
                                    'title', e2.title
                                )
                            ) FROM extracurriculars e2 WHERE e2.university_id = u.id),
                            '[]'::json
                        ) as extracurriculars

                    FROM universities u
                    WHERE UPPER(u.state) = :state_code
                    ORDER BY u.name
                """)
                result = connection.execute(comprehensive_query, {"state_code": state_code.upper()})
                rows = result.fetchall()
                df = pd.DataFrame(rows, columns=result.keys())

            logger.info(f"Found {len(df)} universities with comprehensive data in state {state_code}")
            if len(df) > 0:
                logger.info(f"Sample universities: {list(df['name'].head(3))}")
                # Log sample of what data we're getting
                if len(df) > 0:
                    sample_programs = df.iloc[0]['programs'] if 'programs' in df.columns else []
                    logger.info(f"Sample programs count: {len(sample_programs) if isinstance(sample_programs, list) else 'N/A'}")

            return df

        except Exception as e:
            logger.error(f"Error querying comprehensive university data by state: {e}")
            return pd.DataFrame()

    def _filter_by_group(self, group_type: str) -> pd.DataFrame:
        """Filter by university classification/group with comprehensive data."""
        logger.info(f"Searching for comprehensive university data with group: {group_type}")

        from sqlalchemy import text

        # Use comprehensive query with group filtering
        comprehensive_query = text("""
            SELECT
                u.id, u.s_card_id, u.name, u.version, u.website, u.school_size,
                u.campus_setting, u.ownership, u.contact_phone, u.contact_email,
                u.logo_url, u.banner_image_url, u.latitude, u.longitude,
                u.address, u.city, u.state, u.region, u.division,
                u.admission_rate, u.graduation_rate, u.common_app_url, u.institution_url,
                u.early_action_deadline, u.regular_deadline, u.transfer_deadline,
                u.sat_optional, u.sat_min, u.sat_avg, u.sat_perc25, u.sat_perc50, u.sat_perc75,
                u.act_min, u.act_avg, u.act_perc25, u.act_perc50, u.act_perc75,
                u.cgpa_min, u.cgpa_avg, u.cgpa_perc25, u.cgpa_perc50, u.cgpa_perc75,
                u.is_rigor, u.university_group, u.status, u.created_at, u.updated_at,

                -- Programs data (aggregated as JSON)
                COALESCE(
                    (SELECT JSON_AGG(
                        JSON_BUILD_OBJECT(
                            'id', p2.id,
                            'title', p2.title,
                            'cip_code', p2.cip_code,
                            'level', p2.level,
                            'duration', p2.duration,
                            'credits', p2.credits,
                            'pricing_type', p2.pricing_type,
                            'flat_fee_in_state', p2.flat_fee_in_state,
                            'flat_fee_out_of_state', p2.flat_fee_out_of_state
                        )
                    ) FROM programs p2 WHERE p2.university_id = u.id),
                    '[]'::json
                ) as programs,

                -- Athletics data (aggregated as JSON)
                COALESCE(
                    (SELECT JSON_AGG(
                        JSON_BUILD_OBJECT(
                            'id', a2.id,
                            'title', a2.title,
                            'gender', a2.gender,
                            'division', a2.division
                        )
                    ) FROM athletics a2 WHERE a2.university_id = u.id),
                    '[]'::json
                ) as athletics,

                -- Extracurriculars data (aggregated as JSON)
                COALESCE(
                    (SELECT JSON_AGG(
                        JSON_BUILD_OBJECT(
                            'id', e2.id,
                            'title', e2.title
                        )
                    ) FROM extracurriculars e2 WHERE e2.university_id = u.id),
                    '[]'::json
                ) as extracurriculars

            FROM universities u
            WHERE UPPER(u.university_group) LIKE UPPER(:group_pattern)
            ORDER BY u.name
        """)

        try:
            with self.repository.engine.connect() as connection:
                result = connection.execute(comprehensive_query, {"group_pattern": f"%{group_type}%"})
                df = pd.DataFrame(result.fetchall(), columns=result.keys())

            logger.info(f"Found {len(df)} universities with comprehensive data for group {group_type}")
            return df

        except Exception as e:
            logger.error(f"Error querying comprehensive university data by group: {e}")
            return pd.DataFrame()

    def _filter_by_wildcard(self, search_text: str) -> pd.DataFrame:
        """Wildcard text search across university fields with comprehensive data."""
        logger.info(f"Searching for comprehensive university data with text: {search_text}")

        from sqlalchemy import text

        try:
            with self.repository.engine.connect() as connection:
                # Comprehensive query including all university data, programs, athletics, and extracurriculars
                comprehensive_query = text("""
                    SELECT
                        u.id, u.s_card_id, u.name, u.version, u.website, u.school_size,
                        u.campus_setting, u.ownership, u.contact_phone, u.contact_email,
                        u.logo_url, u.banner_image_url, u.latitude, u.longitude,
                        u.address, u.city, u.state, u.region, u.division,
                        u.admission_rate, u.graduation_rate, u.common_app_url, u.institution_url,
                        u.early_action_deadline, u.regular_deadline, u.transfer_deadline,
                        u.sat_optional, u.sat_min, u.sat_avg, u.sat_perc25, u.sat_perc50, u.sat_perc75,
                        u.act_min, u.act_avg, u.act_perc25, u.act_perc50, u.act_perc75,
                        u.cgpa_min, u.cgpa_avg, u.cgpa_perc25, u.cgpa_perc50, u.cgpa_perc75,
                        u.is_rigor, u.university_group, u.status, u.created_at, u.updated_at,

                        -- Programs data (aggregated as JSON)
                        COALESCE(
                            (SELECT JSON_AGG(
                                JSON_BUILD_OBJECT(
                                    'id', p2.id,
                                    'title', p2.title,
                                    'cip_code', p2.cip_code,
                                    'level', p2.level,
                                    'duration', p2.duration,
                                    'credits', p2.credits,
                                    'pricing_type', p2.pricing_type,
                                    'flat_fee_in_state', p2.flat_fee_in_state,
                                    'flat_fee_out_of_state', p2.flat_fee_out_of_state
                                )
                            ) FROM programs p2 WHERE p2.university_id = u.id),
                            '[]'::json
                        ) as programs,

                        -- Athletics data (aggregated as JSON)
                        COALESCE(
                            (SELECT JSON_AGG(
                                JSON_BUILD_OBJECT(
                                    'id', a2.id,
                                    'title', a2.title,
                                    'gender', a2.gender,
                                    'division', a2.division
                                )
                            ) FROM athletics a2 WHERE a2.university_id = u.id),
                            '[]'::json
                        ) as athletics,

                        -- Extracurriculars data (aggregated as JSON)
                        COALESCE(
                            (SELECT JSON_AGG(
                                JSON_BUILD_OBJECT(
                                    'id', e2.id,
                                    'title', e2.title
                                )
                            ) FROM extracurriculars e2 WHERE e2.university_id = u.id),
                            '[]'::json
                        ) as extracurriculars

                    FROM universities u
                    WHERE UPPER(u.name) LIKE UPPER(:search_pattern)
                       OR UPPER(u.city) LIKE UPPER(:search_pattern)
                       OR UPPER(u.state) LIKE UPPER(:search_pattern)
                    ORDER BY u.name
                """)
                result = connection.execute(comprehensive_query, {"search_pattern": f"%{search_text}%"})
                rows = result.fetchall()
                df = pd.DataFrame(rows, columns=result.keys())

            logger.info(f"Found {len(df)} universities with comprehensive data matching '{search_text}'")
            if len(df) > 0:
                logger.info(f"Sample universities: {list(df['name'].head(3))}")
                # Log sample of what data we're getting
                sample_programs = df.iloc[0]['programs'] if 'programs' in df.columns else []
                logger.info(f"Sample programs count: {len(sample_programs) if isinstance(sample_programs, list) else 'N/A'}")

            return df

        except Exception as e:
            logger.error(f"Error querying comprehensive university data by search text: {e}")
            return pd.DataFrame()

    def _get_all_universities(self) -> pd.DataFrame:
        """Get all universities (no filter) with comprehensive data."""
        logger.info("Retrieving all universities with comprehensive data")

        from sqlalchemy import text

        try:
            with self.repository.engine.connect() as connection:
                # Comprehensive query including all university data, programs, athletics, and extracurriculars
                comprehensive_query = text("""
                    SELECT
                        u.id, u.s_card_id, u.name, u.version, u.website, u.school_size,
                        u.campus_setting, u.ownership, u.contact_phone, u.contact_email,
                        u.logo_url, u.banner_image_url, u.latitude, u.longitude,
                        u.address, u.city, u.state, u.region, u.division,
                        u.admission_rate, u.graduation_rate, u.common_app_url, u.institution_url,
                        u.early_action_deadline, u.regular_deadline, u.transfer_deadline,
                        u.sat_optional, u.sat_min, u.sat_avg, u.sat_perc25, u.sat_perc50, u.sat_perc75,
                        u.act_min, u.act_avg, u.act_perc25, u.act_perc50, u.act_perc75,
                        u.cgpa_min, u.cgpa_avg, u.cgpa_perc25, u.cgpa_perc50, u.cgpa_perc75,
                        u.is_rigor, u.university_group, u.status, u.created_at, u.updated_at,

                        -- Programs data (aggregated as JSON)
                        COALESCE(
                            (SELECT JSON_AGG(
                                JSON_BUILD_OBJECT(
                                    'id', p2.id,
                                    'title', p2.title,
                                    'cip_code', p2.cip_code,
                                    'level', p2.level,
                                    'duration', p2.duration,
                                    'credits', p2.credits,
                                    'pricing_type', p2.pricing_type,
                                    'flat_fee_in_state', p2.flat_fee_in_state,
                                    'flat_fee_out_of_state', p2.flat_fee_out_of_state
                                )
                            ) FROM programs p2 WHERE p2.university_id = u.id),
                            '[]'::json
                        ) as programs,

                        -- Athletics data (aggregated as JSON)
                        COALESCE(
                            (SELECT JSON_AGG(
                                JSON_BUILD_OBJECT(
                                    'id', a2.id,
                                    'title', a2.title,
                                    'gender', a2.gender,
                                    'division', a2.division
                                )
                            ) FROM athletics a2 WHERE a2.university_id = u.id),
                            '[]'::json
                        ) as athletics,

                        -- Extracurriculars data (aggregated as JSON)
                        COALESCE(
                            (SELECT JSON_AGG(
                                JSON_BUILD_OBJECT(
                                    'id', e2.id,
                                    'title', e2.title
                                )
                            ) FROM extracurriculars e2 WHERE e2.university_id = u.id),
                            '[]'::json
                        ) as extracurriculars

                    FROM universities u
                    ORDER BY u.name
                    LIMIT 500  -- Reasonable limit for playground analysis
                """)
                result = connection.execute(comprehensive_query)
                rows = result.fetchall()
                df = pd.DataFrame(rows, columns=result.keys())

            logger.info(f"Found {len(df)} universities with comprehensive data")
            if len(df) > 0:
                logger.info(f"Sample universities: {list(df['name'].head(3))}")
                # Log sample of what data we're getting
                sample_programs = df.iloc[0]['programs'] if 'programs' in df.columns else []
                logger.info(f"Sample programs count: {len(sample_programs) if isinstance(sample_programs, list) else 'N/A'}")

            return df

        except Exception as e:
            logger.error(f"Error querying all universities with comprehensive data: {e}")
            return pd.DataFrame()


class PlaygroundDataProvider:
    """
    Simple data provider for playground dataset filtering.

    Returns raw university data without any analysis or recommendations.
    """

    def __init__(self, cache_ttl: int = 3600):
        """Initialize with cached repositories."""
        self.university_repository = CachedUniversityRepository(cache_ttl=cache_ttl)
        self.dataset_filter = PlaygroundDatasetFilter(self.university_repository)

    def get_playground_data(
        self,
        request: PlaygroundDataRequest,
        session: Session  # noqa: ARG002
    ) -> Dict[str, Any]:
        """
        Get filtered university data for playground.

        Returns raw university data without analysis or recommendations.
        """
        try:
            logger.info("Starting playground data retrieval")
            start_time = datetime.now()

            # Apply dataset filter
            universities_df = self.dataset_filter.apply_filter(request.dataset_filter)
            logger.info(f"Filter applied, found {len(universities_df)} universities")
            logger.info(f"Filter config: {request.dataset_filter}")

            if universities_df.empty:
                logger.warning(f"No universities found with filter {request.dataset_filter}")
                return self._empty_response(request.dataset_filter)

            # Apply limit to number of universities to return
            max_universities = min(request.max_universities, len(universities_df))
            if len(universities_df) > max_universities:
                universities_df = universities_df.head(max_universities)
                logger.info(f"Limited results to {max_universities} universities")

            # Convert dataframe to list of dictionaries (raw data)
            universities_list = []
            for _, university_row in universities_df.iterrows():
                university_data = self._format_university_data(university_row)
                universities_list.append(university_data)

            logger.info(f"Successfully processed {len(universities_list)} universities")

            processing_time = (datetime.now() - start_time).total_seconds()
            logger.info(f"Playground data retrieval completed in {processing_time:.2f}s")

            return {
                "request_id": f"playground_{datetime.now().strftime('%Y%m%d_%H%M%S')}",
                "summary": {
                    "total_universities": len(universities_list),
                    "filter_applied": {
                        "type": request.dataset_filter.get("type", "none"),
                        "value": request.dataset_filter.get("value", ""),
                        "description": self._format_filter_description(request.dataset_filter)
                    },
                    "data_timestamp": datetime.now().isoformat()
                },
                "processing_time_seconds": processing_time,
                "universities": universities_list
            }

        except Exception as e:
            logger.error(f"Error in playground data retrieval: {e}")
            return {
                "request_id": f"playground_error_{datetime.now().strftime('%Y%m%d_%H%M%S')}",
                "summary": {
                    "total_universities": 0,
                    "filter_applied": {"description": "Error occurred during data retrieval"},
                    "error": f"Data retrieval failed: {str(e)}"
                },
                "processing_time_seconds": 0.0,
                "universities": []
            }

    def _format_university_data(self, university_row: pd.Series) -> Dict[str, Any]:
        """Format comprehensive university data for API response."""
        import math
        import json

        # Helper function to safely convert to int
        def safe_int(value, default=0):
            if value is None or (isinstance(value, float) and math.isnan(value)):
                return default
            try:
                return int(value)
            except (ValueError, TypeError):
                return default

        # Helper function to handle NaN values
        def safe_value(value, default=None):
            if isinstance(value, float) and math.isnan(value):
                return default
            return value

        # Helper function to safely parse JSON data
        def safe_json_parse(value, default=None):
            if value is None:
                return default or []
            if isinstance(value, list):
                return value
            if isinstance(value, str):
                try:
                    return json.loads(value)
                except (json.JSONDecodeError, ValueError):
                    return default or []
            return default or []

        return {
            # Basic university information
            "id": str(university_row.get("id", "")),
            "s_card_id": university_row.get("s_card_id"),
            "name": university_row.get("name", "Unknown"),
            "version": university_row.get("version"),
            "website": university_row.get("website", ""),

            # Location and basic details
            "state": university_row.get("state", ""),
            "city": university_row.get("city", ""),
            "address": university_row.get("address", ""),
            "region": university_row.get("region", ""),
            "division": university_row.get("division", ""),
            "latitude": safe_value(university_row.get("latitude")),
            "longitude": safe_value(university_row.get("longitude")),

            # Classification and enrollment
            "classification": university_row.get("university_group", ""),
            "enrollment": safe_int(university_row.get("school_size", 0)),
            "school_size": safe_int(university_row.get("school_size"), None),
            "campus_setting": university_row.get("campus_setting", ""),
            "ownership": university_row.get("ownership", ""),

            # Contact information
            "contact_phone": university_row.get("contact_phone", ""),
            "contact_email": university_row.get("contact_email", ""),
            "logo_url": university_row.get("logo_url", ""),
            "banner_image_url": university_row.get("banner_image_url", ""),

            # Application URLs and deadlines
            "common_app_url": university_row.get("common_app_url", ""),
            "institution_url": university_row.get("institution_url", ""),
            "early_action_deadline": university_row.get("early_action_deadline"),
            "regular_deadline": university_row.get("regular_deadline"),
            "transfer_deadline": university_row.get("transfer_deadline"),

            # Academic data - SAT
            "sat_optional": university_row.get("sat_optional"),
            "min_sat": safe_int(university_row.get("sat_min"), None),
            "avg_sat": safe_int(university_row.get("sat_avg"), None),
            "sat_25th": safe_int(university_row.get("sat_perc25"), None),
            "sat_50th": safe_int(university_row.get("sat_perc50"), None),
            "sat_75th": safe_int(university_row.get("sat_perc75"), None),

            # Academic data - ACT
            "min_act": safe_int(university_row.get("act_min"), None),
            "avg_act": safe_int(university_row.get("act_avg"), None),
            "act_25th": safe_int(university_row.get("act_perc25"), None),
            "act_50th": safe_int(university_row.get("act_perc50"), None),
            "act_75th": safe_int(university_row.get("act_perc75"), None),

            # Academic data - GPA
            "min_gpa": safe_value(university_row.get("cgpa_min")),
            "avg_gpa": safe_value(university_row.get("cgpa_avg")),
            "gpa_25th": safe_value(university_row.get("cgpa_perc25")),
            "gpa_50th": safe_value(university_row.get("cgpa_perc50")),
            "gpa_75th": safe_value(university_row.get("cgpa_perc75")),

            # Additional academic metrics
            "admission_rate": safe_value(university_row.get("admission_rate")),
            "graduation_rate": safe_value(university_row.get("graduation_rate")),
            "is_rigor": university_row.get("is_rigor"),

            # System fields
            "status": university_row.get("status"),
            "created_at": str(university_row.get("created_at", "")),
            "updated_at": str(university_row.get("updated_at", "")),

            # Comprehensive data from related tables
            "programs": safe_json_parse(university_row.get("programs")),
            "athletics": safe_json_parse(university_row.get("athletics")),
            "extracurriculars": safe_json_parse(university_row.get("extracurriculars"))
        }

    def _format_filter_description(self, filter_config: Dict[str, str]) -> str:
        """Format filter description for display."""
        filter_type = filter_config.get("type", "none")
        filter_value = filter_config.get("value", "")

        if filter_type == "state":
            return f"Universities in {filter_value.upper()}"
        elif filter_type == "group":
            return f"Universities classified as {filter_value}"
        elif filter_type == "wildcard":
            return f"Universities matching '{filter_value}'"
        else:
            return "All universities"

    def _empty_response(self, filter_config: Dict[str, str]) -> Dict[str, Any]:
        """Return empty response when no universities found."""
        return {
            "request_id": f"playground_empty_{datetime.now().strftime('%Y%m%d_%H%M%S')}",
            "summary": {
                "total_universities": 0,
                "filter_applied": {
                    "type": filter_config.get("type", "none"),
                    "value": filter_config.get("value", ""),
                    "description": self._format_filter_description(filter_config)
                },
                "message": "No universities found matching the filter criteria"
            },
            "processing_time_seconds": 0.0,
            "universities": []
        }