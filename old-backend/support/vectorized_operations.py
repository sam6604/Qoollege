"""
Vectorized operations for high-performance data processing in the recommendation system.

This module provides optimized pandas operations that replace row-by-row processing
with vectorized computations for significant performance improvements.
"""

import pandas as pd
import numpy as np
from typing import Dict, Any, List
from dataclasses import dataclass

from app.constants.scoring import (
    AcademicScoreWeights,
    PreferenceScoreWeights, 
    ActivityScoreWeights,
    FinalScoringWeights,
    ScoreThresholds,
    MemoryOptimization
)
from app.models.recommendation_models import ClassificationType
from app.exceptions import ScoringError
from app.core.logging import get_logger

logger = get_logger("vectorized_operations")


@dataclass 
class ScoringWeights:
    """Configuration for scoring weights using constants."""
    academic: float = FinalScoringWeights.ACADEMIC
    preferences: float = FinalScoringWeights.PREFERENCES
    activities: float = FinalScoringWeights.ACTIVITIES
    
    # Academic component weights
    gpa_requirement: int = AcademicScoreWeights.GPA_REQUIREMENT
    test_scores: int = AcademicScoreWeights.TEST_SCORES
    major_match: int = AcademicScoreWeights.MAJOR_MATCH
    course_rigor: int = AcademicScoreWeights.COURSE_RIGOR
    
    # Preferences component weights  
    location_match: int = PreferenceScoreWeights.LOCATION_MATCH
    campus_size: int = PreferenceScoreWeights.CAMPUS_SIZE
    campus_setting: int = PreferenceScoreWeights.CAMPUS_SETTING
    school_type: int = PreferenceScoreWeights.SCHOOL_TYPE
    
    # Activities component weights
    athletics: int = ActivityScoreWeights.ATHLETICS
    extracurriculars: int = ActivityScoreWeights.EXTRACURRICULARS


class VectorizedScorer:
    """
    High-performance vectorized scoring operations.
    
    Replaces row-by-row apply() operations with vectorized pandas operations
    for significant performance improvements.
    """
    
    def __init__(self, weights: ScoringWeights = None):
        """Initialize with scoring weights."""
        self.weights = weights or ScoringWeights()
        logger.debug("Vectorized scorer initialized", weights_type=type(self.weights).__name__)
    
    def calculate_all_scores(self, df: pd.DataFrame) -> pd.DataFrame:
        """
        Calculate all university scores using vectorized operations.
        
        This method replaces multiple df.apply() calls with efficient
        vectorized pandas operations.
        
        Args:
            df: DataFrame with university match data
            
        Returns:
            DataFrame with added score columns
        """
        logger.debug("Starting vectorized scoring", universities_count=len(df))
        
        # Ensure boolean columns are properly typed for vectorization
        bool_columns = [
            'major_match', 'campus_size_match', 'campus_setting_match',
            'location_match', 'course_rigor_match', 'sat_requirement_met',
            'act_requirement_met', 'gpa_requirement_met', 'athletics_match',
            'extracurricular_match'
        ]
        
        for col in bool_columns:
            if col in df.columns:
                df[col] = df[col].astype(bool)
        
        # Handle missing columns with defaults
        df = self._ensure_required_columns(df)
        
        # Vectorized academic score calculation
        df['academic_score'] = self._calculate_academic_scores_vectorized(df)
        
        # Vectorized preferences score calculation  
        df['preferences_score'] = self._calculate_preferences_scores_vectorized(df)
        
        # Vectorized activities score calculation
        df['activities_score'] = self._calculate_activities_scores_vectorized(df)
        
        # Vectorized final weighted score
        df['university_score'] = self._calculate_weighted_scores_vectorized(df)
        
        # Vectorized classification
        df['classification'] = self._calculate_classifications_vectorized(df)
        
        logger.debug("Vectorized scoring completed", result_shape=df.shape)
        return df
    
    def _ensure_required_columns(self, df: pd.DataFrame) -> pd.DataFrame:
        """Ensure all required columns exist with appropriate defaults."""
        required_columns = {
            'major_match': False,
            'campus_size_match': False,
            'campus_setting_match': False,
            'location_match': False,
            'course_rigor_match': False,
            'sat_requirement_met': False,
            'act_requirement_met': False,
            'gpa_requirement_met': False,
            'athletics_match': False,
            'extracurricular_match': False,
            'school_type_match': False  # Default when missing from query
        }
        
        for col, default_value in required_columns.items():
            if col not in df.columns:
                df[col] = default_value
                pass  # Remove debug log for missing columns
        
        return df
    
    def _calculate_academic_scores_vectorized(self, df: pd.DataFrame) -> pd.Series:
        """Calculate academic scores using vectorized operations."""
        return (
            df['gpa_requirement_met'].astype(int) * self.weights.gpa_requirement +
            (df['sat_requirement_met'] | df['act_requirement_met']).astype(int) * self.weights.test_scores +
            df['major_match'].astype(int) * self.weights.major_match +
            df['course_rigor_match'].astype(int) * self.weights.course_rigor
        )
    
    def _calculate_preferences_scores_vectorized(self, df: pd.DataFrame) -> pd.Series:
        """Calculate preferences scores using vectorized operations."""
        return (
            df['location_match'].astype(int) * self.weights.location_match +
            df['campus_size_match'].astype(int) * self.weights.campus_size +
            df['campus_setting_match'].astype(int) * self.weights.campus_setting +
            df['school_type_match'].astype(int) * self.weights.school_type
        )
    
    def _calculate_activities_scores_vectorized(self, df: pd.DataFrame) -> pd.Series:
        """Calculate activities scores using vectorized operations."""
        return (
            df['athletics_match'].astype(int) * self.weights.athletics +
            df['extracurricular_match'].astype(int) * self.weights.extracurriculars
        )
    
    def _calculate_weighted_scores_vectorized(self, df: pd.DataFrame) -> pd.Series:
        """Calculate final weighted scores using vectorized operations."""
        return (
            self.weights.academic * df['academic_score'] +
            self.weights.preferences * df['preferences_score'] +
            self.weights.activities * df['activities_score']
        )
    
    def _calculate_classifications_vectorized(self, df: pd.DataFrame) -> pd.Series:
        """Calculate university classifications using vectorized conditions."""
        try:
            # Define classification conditions using vectorized operations
            perfect_match = (
                df['major_match'] &
                df['campus_size_match'] &
                df['campus_setting_match'] &
                df['location_match'] &
                df['athletics_match'] &
                df['extracurricular_match'] &
                df['school_type_match']
            )
            
            safety_schools = df['university_score'] >= ScoreThresholds.SAFETY_SCHOOL_MIN
            target_schools = (
                (df['university_score'] >= ScoreThresholds.TARGET_SCHOOL_MIN) & 
                (df['university_score'] < ScoreThresholds.SAFETY_SCHOOL_MIN)
            )
            
            # Use numpy.select for efficient conditional assignment
            conditions = [perfect_match, safety_schools, target_schools]
            choices = [ClassificationType.MATCH.value, ClassificationType.SAFETY.value, ClassificationType.TARGET.value]
            
            # Default case is 'Reach'
            classifications = np.select(conditions, choices, default=ClassificationType.REACH.value)
            
            return pd.Series(classifications, index=df.index)
            
        except Exception as e:
            logger.error("Vectorized classification calculation failed", error=str(e))
            raise ScoringError("classification", original_error=e)


class VectorizedDataProcessor:
    """
    Vectorized data processing operations for recommendation system.
    
    Provides high-performance operations for data transformation,
    filtering, and aggregation.
    """
    
    def __init__(self):
        """Initialize processor."""
        logger.debug("Vectorized data processor initialized")
    
    def filter_and_rank_universities(
        self, 
        df: pd.DataFrame,
        min_score: float = 0.0,
        max_per_classification: int = 2,
        sort_columns: List[str] = None
    ) -> pd.DataFrame:
        """
        Filter and rank universities using vectorized operations.
        
        Args:
            df: DataFrame with scored universities
            min_score: Minimum score threshold
            max_per_classification: Maximum universities per classification
            sort_columns: Columns to sort by
            
        Returns:
            Filtered and ranked DataFrame
        """
        if df.empty:
            return df
        
        logger.debug("Processing universities", count=len(df))
        
        # Vectorized filtering by minimum score
        if min_score > 0:
            df = df[df['university_score'] >= min_score]
            logger.debug("Universities filtered by score", remaining=len(df), min_score=min_score)
        
        # Remove duplicates efficiently
        df = df.drop_duplicates(subset=['id'], keep='first')
        
        # Vectorized sorting
        sort_columns = sort_columns or ['classification', 'university_score', 'school_size']
        sort_ascending = [True, False, False]  # classification asc, others desc
        
        df = df.sort_values(sort_columns, ascending=sort_ascending)
        
        # Efficient groupby operation for limiting per classification
        if max_per_classification > 0:
            df = df.groupby('classification').head(max_per_classification)
        
        logger.debug("Processing completed", final_count=len(df))
        return df
    
    def enrich_with_batch_data(
        self,
        df: pd.DataFrame,
        programs_map: Dict[str, List[str]] = None,
        athletics_map: Dict[str, List[str]] = None,
        extracurriculars_map: Dict[str, List[str]] = None
    ) -> pd.DataFrame:
        """
        Enrich DataFrame with batch-fetched data using vectorized operations.
        
        This eliminates N+1 queries by using pre-fetched batch data.
        
        Args:
            df: University DataFrame
            programs_map: Mapping of university_id to programs list
            athletics_map: Mapping of university_id to athletics list  
            extracurriculars_map: Mapping of university_id to extracurriculars list
            
        Returns:
            Enriched DataFrame
        """
        if df.empty:
            return df
        
        logger.debug("Starting batch enrichment", universities_count=len(df))
        
        # Helper function to safely convert mapped results to lists
        def safe_convert_to_list(x):
            if x is None:
                return []
            try:
                # Handle scalar NaN values
                if pd.isna(x):
                    return []
            except (TypeError, ValueError):
                # pd.isna() failed, likely because x is already an array/list
                pass
            
            # Check if x is iterable and non-empty
            if hasattr(x, '__len__') and len(x) > 0:
                return list(x)
            return []
        
        # Vectorized mapping operations
        if programs_map:
            # Convert DataFrame IDs to strings for mapping if they're UUIDs
            df_ids_for_mapping = df['id'].astype(str)
            mapped_result = df_ids_for_mapping.map(programs_map)
            df['programs'] = mapped_result.apply(safe_convert_to_list)
        
        if athletics_map:
            df_ids_for_athletics = df['id'].astype(str)
            df['athletics'] = df_ids_for_athletics.map(athletics_map).apply(safe_convert_to_list)
        
        if extracurriculars_map:
            df_ids_for_extracurriculars = df['id'].astype(str)
            df['extracurriculars'] = df_ids_for_extracurriculars.map(extracurriculars_map).apply(safe_convert_to_list)
        
        logger.debug("Batch enrichment completed")
        return df
    
    def calculate_aggregated_stats(self, df: pd.DataFrame) -> Dict[str, Any]:
        """
        Calculate aggregated statistics using vectorized operations.
        
        Args:
            df: Scored universities DataFrame
            
        Returns:
            Dictionary with aggregated statistics
        """
        if df.empty:
            return {}
        
        # Vectorized aggregations
        stats = {
            'total_universities': len(df),
            'avg_university_score': df['university_score'].mean(),
            'avg_academic_score': df['academic_score'].mean(),
            'avg_preferences_score': df['preferences_score'].mean(),
            'avg_activities_score': df['activities_score'].mean(),
            'score_distribution': {
                'min': df['university_score'].min(),
                'max': df['university_score'].max(),
                'std': df['university_score'].std(),
                'q25': df['university_score'].quantile(0.25),
                'median': df['university_score'].median(),
                'q75': df['university_score'].quantile(0.75)
            },
            'classification_counts': df['classification'].value_counts().to_dict(),
            'match_rates': {
                'major_match': (df['major_match'].sum() / len(df)) * 100,
                'location_match': (df['location_match'].sum() / len(df)) * 100,
                'athletics_match': (df['athletics_match'].sum() / len(df)) * 100,
                'requirements_met': (
                    (df['gpa_requirement_met'] & 
                     (df['sat_requirement_met'] | df['act_requirement_met'])
                    ).sum() / len(df)
                ) * 100
            }
        }
        
        return stats


def optimize_dataframe_memory(df: pd.DataFrame) -> pd.DataFrame:
    """
    Optimize DataFrame memory usage by converting data types.
    
    This function reduces memory usage by converting to more efficient dtypes.
    
    Args:
        df: DataFrame to optimize
        
    Returns:
        Memory-optimized DataFrame
    """
    if df.empty:
        return df
    
    try:
        initial_memory = df.memory_usage(deep=True).sum()
        
        # Convert boolean columns
        bool_columns = df.select_dtypes(include=['object']).columns
        for col in bool_columns:
            if df[col].dtype == 'object' and set(df[col].dropna().unique()) <= {True, False, 'True', 'False'}:
                df[col] = pd.to_numeric(df[col], errors='coerce').astype('bool')
        
        # Convert numeric columns to more efficient types
        numeric_columns = df.select_dtypes(include=['int64', 'float64']).columns
        for col in numeric_columns:
            if df[col].dtype == 'int64':
                # Try to downcast integers
                df[col] = pd.to_numeric(df[col], downcast='integer')
            elif df[col].dtype == 'float64':
                # Try to downcast floats
                df[col] = pd.to_numeric(df[col], downcast='float')
        
        # Convert string columns to categories where appropriate
        string_columns = df.select_dtypes(include=['object']).columns
        for col in string_columns:
            num_unique = df[col].nunique()
            num_total = len(df)
            if num_unique / num_total < MemoryOptimization.CATEGORY_THRESHOLD:
                df[col] = df[col].astype('category')
        
        final_memory = df.memory_usage(deep=True).sum()
        memory_reduction = (initial_memory - final_memory) / initial_memory * 100
        
        if memory_reduction >= MemoryOptimization.MEMORY_REDUCTION_TARGET * 100:
            logger.debug("Memory optimized", reduction_percent=f"{memory_reduction:.1f}%", initial_mb=f"{initial_memory/1024/1024:.1f}", final_mb=f"{final_memory/1024/1024:.1f}")
        
        return df
        
    except Exception as e:
        logger.error("DataFrame memory optimization failed", error=str(e))
        # Return original DataFrame if optimization fails
        return df


# Pre-configured instances for common use cases
default_scorer = VectorizedScorer()
data_processor = VectorizedDataProcessor()