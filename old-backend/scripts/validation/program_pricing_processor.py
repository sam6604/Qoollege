#!/usr/bin/env python3
"""
Program Pricing Processor - Phase 2 Implementation

This module handles complex AI-powered program pricing classification and data filling.
It processes invalid programs to determine pricing types, fill missing data, and create
appropriate pricing rules at the university level.

Features:
- AI-powered pricing type classification (CREDIT_BASED vs FLAT_FEE)
- Credit data search and filling for credit-based programs
- Flat fee data search and filling for flat-fee programs
- Automatic pricing rule creation as fallback mechanism
- Level-wise processing with designation mapping
"""

import json
import logging
import time
from pathlib import Path
from typing import Dict, List, Optional, Any, Tuple
from dataclasses import dataclass
from datetime import datetime

from google import genai
from google.genai import types
from pydantic import BaseModel
from sqlalchemy import text

# Setup logging
logger = logging.getLogger(__name__)

# Program level to designation mapping (from existing system)
PROGRAM_LEVELS = {
    1: {
        'name': 'UNDERGRADUATE_CERTIFICATE',
        'designation': 'UNDERGRADUATE_CERTIFICATE',
        'description': 'Certificate Programs'
    },
    2: {
        'name': 'ASSOCIATES',
        'designation': 'ASSOCIATES',
        'description': 'Associate Degree Programs'
    },
    3: {
        'name': 'BACHELORS',
        'designation': 'BACHELORS',
        'description': 'Bachelor Degree Programs'
    },
    4: {
        'name': 'MASTERS',
        'designation': 'MASTERS',
        'description': 'Master Degree Programs'
    },
    5: {
        'name': 'DOCTORATE',
        'designation': 'DOCTORAL',  # Note: DOCTORAL in pricing rules vs DOCTORATE in level
        'description': 'Doctoral Programs'
    }
}

# Data Models
@dataclass
class InvalidProgram:
    """Represents an invalid program to be processed."""
    program_id: str
    title: str
    level: int
    current_credits: Optional[float]
    current_pricing_type: str
    current_flat_fee_in_state: Optional[float]
    current_flat_fee_out_of_state: Optional[float]
    invalid_reasons: List[str]

    @property
    def designation(self) -> str:
        """Get the pricing rule designation for this program's level."""
        return PROGRAM_LEVELS.get(self.level, {}).get('designation', 'UNKNOWN')

    @property
    def level_description(self) -> str:
        """Get human-readable description of the program level."""
        return PROGRAM_LEVELS.get(self.level, {}).get('description', f'Level {self.level}')

@dataclass
class ProgramProcessingResult:
    """Complete result of processing all invalid programs for a university."""
    university_id: str
    university_name: str
    total_invalid_programs: int
    programs_processed: int
    programs_fixed: int
    credit_based_programs: List[InvalidProgram]
    flat_fee_programs: List[InvalidProgram]
    could_not_classify: List[InvalidProgram]
    ai_calls_made: int
    processing_time: float
    estimated_validity_improvement: float
    pricing_rules_created: int

# AI Response Models
class ProgramPricingClassification(BaseModel):
    """Individual program pricing classification from AI."""
    program_title: str
    program_level: int
    pricing_type: str  # "CREDIT_BASED", "FLAT_FEE", "UNKNOWN"
    confidence: float  # 0.0 to 1.0
    reasoning: str

class PricingClassificationResponse(BaseModel):
    """AI response for pricing type classification."""
    programs: List[ProgramPricingClassification]
    university_pricing_pattern: str  # "mixed", "primarily_credit", "primarily_flat_fee"
    confidence: float
    reasoning: str

class CreditProgramData(BaseModel):
    """Credit and cost data for credit-based programs."""
    program_title: str
    program_level: int
    credits: Optional[float] = None
    credits_status: str  # "found", "not_published", "variable"
    cost_per_credit_in_state: Optional[float] = None
    cost_per_credit_out_of_state: Optional[float] = None
    cost_source: str = "ai_estimate"
    notes: Optional[str] = None

class CreditProgramDataResponse(BaseModel):
    """AI response for credit-based program data."""
    programs: List[CreditProgramData]
    source_urls: List[str] = []
    confidence: float = 0.0
    notes: Optional[str] = None

class FlatFeeProgramData(BaseModel):
    """Flat fee data for flat-fee programs."""
    program_title: str
    program_level: int
    flat_fee_in_state: Optional[float] = None
    flat_fee_out_of_state: Optional[float] = None
    fee_status: str  # "found", "not_published", "same_for_both"
    notes: Optional[str] = None

class FlatFeeProgramDataResponse(BaseModel):
    """AI response for flat-fee program data."""
    programs: List[FlatFeeProgramData]
    source_urls: List[str] = []
    confidence: float = 0.0
    notes: Optional[str] = None

class ProgramPricingProcessor:
    """
    Main processor for Phase 2 - handles complex program pricing AI operations.

    This class orchestrates the entire program pricing workflow:
    1. Analyzes invalid programs for processing potential
    2. Classifies programs as credit-based vs flat-fee using AI
    3. Fills missing data for each pricing type
    4. Creates fallback pricing rules at university level
    5. Updates program records with new data
    """

    def __init__(self, ai_client, db_manager, dry_run: bool = False):
        """
        Initialize the program pricing processor.

        Args:
            ai_client: Gemini AI client instance
            db_manager: Database manager instance
            dry_run: If True, don't save changes to database
        """
        self.ai_client = ai_client
        self.db_manager = db_manager
        self.dry_run = dry_run

        # Cache management
        self.cache_dir = Path(__file__).parent / "pricing_cache"
        self.cache_dir.mkdir(exist_ok=True)

        # Statistics tracking
        self.stats = {
            'programs_analyzed': 0,
            'programs_classified': 0,
            'programs_processed': 0,
            'credits_filled': 0,
            'flat_fees_filled': 0,
            'pricing_rules_created': 0,
            'flat_fee_rules_created': 0,
            'ai_calls_made': 0,
            'cache_hits': 0,
            'processing_time': 0.0
        }

    def should_process_university(self, university_id: str) -> Tuple[bool, str]:
        """
        Determine if a university is worth processing for program improvements.

        Args:
            university_id: UUID of the university

        Returns:
            Tuple of (should_process, reason)
        """
        try:
            engine = self.db_manager.get_engine()

            with engine.connect() as conn:
                # Get current program validity stats
                # Fixed logic: credits only required for CREDIT_BASED programs
                stats_query = text("""
                    SELECT
                        COUNT(*) as total_programs,
                        COUNT(CASE WHEN
                            title IS NOT NULL AND title != '' AND
                            level IS NOT NULL AND level > 0 AND
                            pricing_type IS NOT NULL AND pricing_type != 'UNKNOWN' AND
                            (pricing_type != 'CREDIT_BASED' OR (credits IS NOT NULL AND credits > 0))
                        THEN 1 END) as valid_programs,
                        COUNT(CASE WHEN
                            (title IS NULL OR title = '' OR
                             level IS NULL OR level = 0 OR
                             pricing_type IS NULL OR pricing_type = 'UNKNOWN' OR
                             (pricing_type = 'CREDIT_BASED' AND (credits IS NULL OR credits = 0)))
                        THEN 1 END) as invalid_programs
                    FROM programs
                    WHERE university_id = :university_id
                """)

                result = conn.execute(stats_query, {"university_id": university_id}).fetchone()

                if not result or result.total_programs == 0:
                    return False, "No programs found"

                current_validity_ratio = result.valid_programs / result.total_programs

                # Best case scenario: all invalid programs get fixed
                potential_validity_ratio = (result.valid_programs + result.invalid_programs) / result.total_programs

                # Only process if we could potentially reach 90%
                if potential_validity_ratio < 0.90:
                    return False, f"Even if all programs fixed, would only reach {potential_validity_ratio:.1%} < 90%"

                # Skip if already at 90%
                if current_validity_ratio >= 0.90:
                    return False, f"Already at {current_validity_ratio:.1%} validity"

                logger.info(f"University analysis: {result.valid_programs}/{result.total_programs} valid "
                           f"({current_validity_ratio:.1%}), potential: {potential_validity_ratio:.1%}")

                return True, f"Could improve from {current_validity_ratio:.1%} to {potential_validity_ratio:.1%}"

        except Exception as e:
            logger.error(f"Error analyzing university {university_id}: {str(e)}")
            return False, f"Analysis failed: {str(e)}"

    def get_invalid_programs(self, university_id: str) -> List[InvalidProgram]:
        """
        Get all invalid programs for a university that could potentially be fixed.

        A program is considered invalid if:
        - Missing title or level (always required)
        - pricing_type is UNKNOWN
        - CREDIT_BASED: Missing credits AND no cost_per_credit in pricing_rules table
        - FLAT_FEE: Missing flat fees AND no flat fees in flat_fee_pricing_rules table

        Args:
            university_id: UUID of the university

        Returns:
            List of InvalidProgram objects
        """
        try:
            engine = self.db_manager.get_engine()

            with engine.connect() as conn:
                # Get all programs that might be invalid (basic checks first)
                query = text("""
                    SELECT
                        id,
                        title,
                        level,
                        credits,
                        pricing_type,
                        flat_fee_in_state,
                        flat_fee_out_of_state
                    FROM programs
                    WHERE university_id = :university_id
                    AND (
                        title IS NULL OR title = '' OR
                        level IS NULL OR level = 0 OR
                        pricing_type IS NULL OR pricing_type = 'UNKNOWN' OR
                        (pricing_type = 'CREDIT_BASED' AND (credits IS NULL OR credits = 0)) OR
                        (pricing_type = 'FLAT_FEE' AND (flat_fee_in_state IS NULL OR flat_fee_in_state = 0))
                    )
                    ORDER BY level, title
                """)

                results = conn.execute(query, {"university_id": university_id}).fetchall()

                invalid_programs = []
                for row in results:
                    # Determine why this program is invalid based on pricing type
                    invalid_reasons = []
                    pricing_type = row.pricing_type or "UNKNOWN"

                    # Basic validation
                    if not row.title or row.title.strip() == "":
                        invalid_reasons.append("missing_title")
                    if not row.level or row.level == 0:
                        invalid_reasons.append("missing_level")
                    if pricing_type == "UNKNOWN":
                        invalid_reasons.append("unknown_pricing_type")

                    # Advanced validation with pricing table fallbacks
                    if pricing_type == "CREDIT_BASED":
                        # Check credits
                        if not row.credits or row.credits == 0:
                            invalid_reasons.append("missing_credits")

                        # Check if cost_per_credit exists in pricing_rules table
                        designation = PROGRAM_LEVELS.get(row.level, {}).get('designation', 'UNKNOWN')
                        if designation != 'UNKNOWN':
                            pricing_rule_query = text("""
                                SELECT cost_per_credit_in_state, cost_per_credit_out_of_state
                                FROM pricing_rules
                                WHERE university_id = :university_id
                                AND (designation = :designation OR designation IS NULL)
                                ORDER BY CASE WHEN designation = :designation THEN 1 ELSE 2 END
                                LIMIT 1
                            """)
                            pricing_rule = conn.execute(pricing_rule_query, {
                                'university_id': university_id,
                                'designation': designation
                            }).fetchone()

                            if not pricing_rule or (not pricing_rule.cost_per_credit_in_state and not pricing_rule.cost_per_credit_out_of_state):
                                if "missing_credits" not in invalid_reasons:  # Only add if credits exist
                                    invalid_reasons.append("missing_cost_per_credit")

                    elif pricing_type == "FLAT_FEE":
                        # Check if program has flat fees
                        has_program_fees = row.flat_fee_in_state and row.flat_fee_in_state > 0

                        if not has_program_fees:
                            # Check if flat_fee_pricing_rules table has fees for this level
                            designation = PROGRAM_LEVELS.get(row.level, {}).get('designation', 'UNKNOWN')
                            if designation != 'UNKNOWN':
                                flat_fee_rule_query = text("""
                                    SELECT flat_fee_in_state, flat_fee_out_of_state
                                    FROM flat_fee_pricing_rules
                                    WHERE university_id = :university_id
                                    AND (designation = :designation OR designation IS NULL)
                                    ORDER BY CASE WHEN designation = :designation THEN 1 ELSE 2 END
                                    LIMIT 1
                                """)
                                flat_fee_rule = conn.execute(flat_fee_rule_query, {
                                    'university_id': university_id,
                                    'designation': designation
                                }).fetchone()

                                if not flat_fee_rule or (not flat_fee_rule.flat_fee_in_state and not flat_fee_rule.flat_fee_out_of_state):
                                    invalid_reasons.append("missing_flat_fee")

                    # Only include programs that actually have invalid reasons
                    if invalid_reasons:
                        invalid_programs.append(InvalidProgram(
                            program_id=str(row.id),
                            title=row.title or "Unknown Program",
                            level=row.level or 1,
                            current_credits=row.credits,
                            current_pricing_type=pricing_type,
                            current_flat_fee_in_state=row.flat_fee_in_state,
                            current_flat_fee_out_of_state=row.flat_fee_out_of_state,
                            invalid_reasons=invalid_reasons
                        ))

                logger.info(f"Found {len(invalid_programs)} invalid programs for university {university_id}")
                return invalid_programs

        except Exception as e:
            logger.error(f"Error fetching invalid programs for university {university_id}: {str(e)}")
            return []

    def _get_cache_filename(self, university_id: str, cache_type: str) -> Path:
        """Generate cache filename for AI responses."""
        return self.cache_dir / f"{university_id}_{cache_type}.json"

    def _load_cache(self, university_id: str, cache_type: str) -> Optional[Dict]:
        """Load cached AI response if available."""
        cache_file = self._get_cache_filename(university_id, cache_type)
        if cache_file.exists():
            try:
                with open(cache_file, 'r') as f:
                    data = json.load(f)
                    logger.debug(f"Cache hit for {university_id} {cache_type}")
                    self.stats['cache_hits'] += 1
                    return data
            except Exception as e:
                logger.warning(f"Failed to load cache for {university_id} {cache_type}: {str(e)}")
        return None

    def _save_cache(self, university_id: str, cache_type: str, data: Dict, university_name: str = None):
        """Save AI response to cache."""
        cache_file = self._get_cache_filename(university_id, cache_type)
        try:
            cache_data = {
                'timestamp': datetime.now().isoformat(),
                'university_id': university_id,
                'university_name': university_name,
                'cache_type': cache_type,
                'data': data
            }
            with open(cache_file, 'w') as f:
                json.dump(cache_data, f, indent=2)
            logger.debug(f"Cached response for {university_id} {cache_type}")
        except Exception as e:
            logger.warning(f"Failed to save cache for {university_id} {cache_type}: {str(e)}")

    def _save_university_report(self, university_id: str, university_name: str, result: 'ProgramProcessingResult',
                               classification_result: Optional['PricingClassificationResponse'],
                               credit_result: Optional['CreditProgramDataResponse'],
                               flat_fee_result: Optional['FlatFeeProgramDataResponse'],
                               processing_time: float):
        """Save comprehensive university processing report."""
        try:
            # Create reports directory if it doesn't exist
            reports_dir = self.cache_dir.parent / "processing_reports"
            reports_dir.mkdir(exist_ok=True)

            # Create comprehensive report
            report = {
                "timestamp": datetime.now().isoformat(),
                "university_id": university_id,
                "university_name": university_name,
                "processing_summary": {
                    "total_invalid_programs": result.total_invalid_programs,
                    "programs_processed": result.programs_processed,
                    "programs_fixed": result.programs_fixed,
                    "processing_time_seconds": processing_time,
                    "ai_calls_made": result.ai_calls_made
                },
                "program_breakdown": {
                    "credit_based_programs": len(result.credit_based_programs),
                    "flat_fee_programs": len(result.flat_fee_programs),
                    "could_not_classify": len(result.could_not_classify)
                },
                "classification_results": classification_result.model_dump() if classification_result else None,
                "credit_data_results": credit_result.model_dump() if credit_result else None,
                "flat_fee_data_results": flat_fee_result.model_dump() if flat_fee_result else None,
                "program_details": {
                    "credit_based": [
                        {
                            "program_id": p.program_id,
                            "title": p.title,
                            "level": p.level,
                            "current_credits": p.current_credits,
                            "invalid_reasons": p.invalid_reasons
                        } for p in result.credit_based_programs
                    ],
                    "flat_fee": [
                        {
                            "program_id": p.program_id,
                            "title": p.title,
                            "level": p.level,
                            "current_flat_fee_in_state": p.current_flat_fee_in_state,
                            "current_flat_fee_out_of_state": p.current_flat_fee_out_of_state,
                            "invalid_reasons": p.invalid_reasons
                        } for p in result.flat_fee_programs
                    ],
                    "unclassified": [
                        {
                            "program_id": p.program_id,
                            "title": p.title,
                            "level": p.level,
                            "current_pricing_type": p.current_pricing_type,
                            "invalid_reasons": p.invalid_reasons
                        } for p in result.could_not_classify
                    ]
                }
            }

            # Save report to file
            report_file = reports_dir / f"{university_id}_processing_report.json"
            with open(report_file, 'w') as f:
                json.dump(report, f, indent=2)

            logger.info(f"📄 Saved university processing report: {report_file}")

        except Exception as e:
            logger.warning(f"Failed to save university report for {university_id}: {str(e)}")

    def classify_program_pricing_types(self, university_name: str, programs: List[InvalidProgram]) -> Optional[PricingClassificationResponse]:
        """
        Use AI to classify whether each program uses credit-based or flat-fee pricing.

        This is the first major AI call that determines pricing type for all programs.

        Args:
            university_name: Name of the university
            programs: List of invalid programs to classify

        Returns:
            PricingClassificationResponse with AI classifications
        """
        if not programs:
            return None

        # Check cache first
        university_id = programs[0].program_id.split('-')[0] if programs else "unknown"
        cached = self._load_cache(university_id, 'classification')
        if cached:
            try:
                # Extract data from cache structure if it has nested format
                cache_data = cached.get('data', cached) if isinstance(cached, dict) else cached
                return PricingClassificationResponse(**cache_data)
            except Exception as e:
                logger.warning(f"Invalid cached classification data: {str(e)}")
                # Clear invalid cache file
                cache_file = self._get_cache_filename(university_id, 'classification')
                try:
                    cache_file.unlink()
                    logger.info(f"Cleared invalid cache file: {cache_file}")
                except Exception:
                    pass

        try:
            # Group programs by level for better context
            programs_by_level = {}
            for program in programs:
                level = program.level
                if level not in programs_by_level:
                    programs_by_level[level] = []
                programs_by_level[level].append(program)

            # Build the classification prompt
            classification_prompt = f"""
Analyze the following programs from {university_name} to determine their pricing structure.

PROGRAMS TO CLASSIFY:
"""

            for level in sorted(programs_by_level.keys()):
                level_info = PROGRAM_LEVELS.get(level, {'description': f'Level {level}'})
                classification_prompt += f"\n{level_info['description'].upper()} (Level {level}):\n"

                for program in programs_by_level[level]:
                    classification_prompt += f"- {program.title}\n"

            classification_prompt += """
For each program, determine:
1. PRICING_TYPE: "CREDIT_BASED" or "FLAT_FEE"
   - CREDIT_BASED: Tuition charged per credit hour (typical for degrees)
   - FLAT_FEE: Fixed tuition for entire program (typical for certificates/vocational)

2. CONFIDENCE: 0.0-1.0 based on how certain you are

3. REASONING: Brief explanation for the classification

Consider:
- Program type (certificate vs degree)
- Program length and level
- Industry standards for similar programs
- University's typical pricing patterns

Focus on what is MOST COMMON for each program type at US universities.
Return structured JSON data for each program.
"""

            logger.info(f"🔍 Classifying pricing types for {len(programs)} programs at {university_name}...")

            # Make AI call
            response = self.ai_client.models.generate_content(
                model="gemini-2.5-pro",
                contents=classification_prompt,
                config=types.GenerateContentConfig(
                    temperature=0.1,
                    response_mime_type="application/json",
                    response_schema=PricingClassificationResponse
                )
            )

            self.stats['ai_calls_made'] += 1

            # Parse response
            classification_result = PricingClassificationResponse.model_validate_json(response.text)

            # Save to cache
            self._save_cache(university_id, 'classification', classification_result.model_dump(), university_name)

            logger.info(f"✅ Classification complete: {len(classification_result.programs)} programs classified")
            logger.info(f"   Pattern: {classification_result.university_pricing_pattern} (confidence: {classification_result.confidence:.2f})")

            return classification_result

        except Exception as e:
            logger.error(f"AI classification failed for {university_name}: {str(e)}")
            return None

    def process_credit_based_programs(self, university_name: str, programs: List[InvalidProgram]) -> Optional[CreditProgramDataResponse]:
        """
        For programs classified as CREDIT_BASED, find missing credits and cost data.

        Args:
            university_name: Name of the university
            programs: List of credit-based programs to process

        Returns:
            CreditProgramDataResponse with found credit data
        """
        if not programs:
            return None

        # Check cache first
        university_id = programs[0].program_id.split('-')[0] if programs else "unknown"
        cached = self._load_cache(university_id, 'credit_data')
        if cached:
            try:
                # Extract data from cache structure if it has nested format
                cache_data = cached.get('data', cached) if isinstance(cached, dict) else cached
                return CreditProgramDataResponse(**cache_data)
            except Exception as e:
                logger.warning(f"Invalid cached credit data: {str(e)}")
                # Clear invalid cache file
                cache_file = self._get_cache_filename(university_id, 'credit_data')
                try:
                    cache_file.unlink()
                    logger.info(f"Cleared invalid cache file: {cache_file}")
                except Exception:
                    pass

        try:
            # Build credit search prompt
            credit_prompt = f"""
Search {university_name} website for credit and pricing information for these CREDIT-BASED programs:

PROGRAMS NEEDING CREDIT DATA:
"""

            for program in programs:
                credit_prompt += f"- {program.title} ({program.level_description})\n"
                if program.current_credits:
                    credit_prompt += f"  Current credits: {program.current_credits}\n"

            credit_prompt += """
For each program, find:
1. TOTAL CREDITS required for completion
2. COST PER CREDIT HOUR (tuition per credit)
3. Whether costs differ for in-state vs out-of-state students

Search for:
- Academic catalogs
- Tuition and fees pages
- Program requirement pages
- Student handbooks

Return structured data with credits and cost information.
If credits or costs are not published, indicate the status appropriately.
"""

            logger.info(f"🔍 Searching for credit data for {len(programs)} credit-based programs...")

            # Step 1: Search for credit data
            search_response = self.ai_client.models.generate_content(
                model="gemini-2.5-pro",
                contents=credit_prompt,
                config=types.GenerateContentConfig(
                    tools=[types.Tool(google_search=types.GoogleSearch())],
                    temperature=0.1,
                    top_p=0.95,
                    top_k=20,
                    max_output_tokens=2048,
                    response_modalities=["TEXT"],
                )
            )

            self.stats['ai_calls_made'] += 1
            raw_text = search_response.text

            # Step 2: Structure the response
            structure_prompt = f"""
Based on the following search results about credit and pricing information, extract structured data for each program.

SEARCH RESULTS:
{raw_text}

PROGRAMS TO ANALYZE:
{chr(10).join([f"- {program.title} (Level {program.level})" for program in programs])}

Extract credit hours and cost information for each program. Return only valid JSON.
For programs where data is not found, use appropriate status indicators.
"""

            structure_response = self.ai_client.models.generate_content(
                model="gemini-2.5-pro",
                contents=structure_prompt,
                config=types.GenerateContentConfig(
                    temperature=0.0,
                    response_mime_type="application/json",
                    response_schema=CreditProgramDataResponse
                )
            )

            self.stats['ai_calls_made'] += 1

            # Parse response
            credit_result = CreditProgramDataResponse.model_validate_json(structure_response.text)

            # Save to cache
            self._save_cache(university_id, 'credit_data', credit_result.model_dump(), university_name)

            logger.info(f"✅ Credit search complete: {len(credit_result.programs)} programs processed")

            return credit_result

        except Exception as e:
            logger.error(f"Credit data search failed for {university_name}: {str(e)}")
            return None

    def process_flat_fee_programs(self, university_name: str, programs: List[InvalidProgram]) -> Optional[FlatFeeProgramDataResponse]:
        """
        For programs classified as FLAT_FEE, find flat fee pricing data.

        Args:
            university_name: Name of the university
            programs: List of flat-fee programs to process

        Returns:
            FlatFeeProgramDataResponse with found flat fee data
        """
        if not programs:
            return None

        # Check cache first
        university_id = programs[0].program_id.split('-')[0] if programs else "unknown"
        cached = self._load_cache(university_id, 'flat_fee_data')
        if cached:
            try:
                # Extract data from cache structure if it has nested format
                cache_data = cached.get('data', cached) if isinstance(cached, dict) else cached
                return FlatFeeProgramDataResponse(**cache_data)
            except Exception as e:
                logger.warning(f"Invalid cached flat fee data: {str(e)}")
                # Clear invalid cache file
                cache_file = self._get_cache_filename(university_id, 'flat_fee_data')
                try:
                    cache_file.unlink()
                    logger.info(f"Cleared invalid cache file: {cache_file}")
                except Exception:
                    pass

        try:
            # Build flat fee search prompt
            flat_fee_prompt = f"""
Search {university_name} website for flat fee pricing information for these programs:

FLAT-FEE PROGRAMS:
"""

            for program in programs:
                flat_fee_prompt += f"- {program.title} ({program.level_description})\n"
                if program.current_flat_fee_in_state:
                    flat_fee_prompt += f"  Current in-state fee: ${program.current_flat_fee_in_state}\n"
                if program.current_flat_fee_out_of_state:
                    flat_fee_prompt += f"  Current out-of-state fee: ${program.current_flat_fee_out_of_state}\n"

            flat_fee_prompt += """
These are FLAT-FEE programs (fixed cost for entire program, not per credit).

For each program, find:
1. TOTAL PROGRAM COST (flat fee)
2. IN-STATE vs OUT-OF-STATE pricing differences
3. Whether fees include all costs or have additional fees

Search for:
- Program-specific tuition pages
- Certificate program costs
- Vocational program fees
- Professional development pricing

Return structured flat fee data.
If fees are not published, indicate the status appropriately.
"""

            logger.info(f"🔍 Searching for flat fee data for {len(programs)} flat-fee programs...")

            # Step 1: Search for flat fee data
            search_response = self.ai_client.models.generate_content(
                model="gemini-2.5-pro",
                contents=flat_fee_prompt,
                config=types.GenerateContentConfig(
                    tools=[types.Tool(google_search=types.GoogleSearch())],
                    temperature=0.1,
                    top_p=0.95,
                    top_k=20,
                    max_output_tokens=2048,
                    response_modalities=["TEXT"],
                )
            )

            self.stats['ai_calls_made'] += 1
            raw_text = search_response.text

            # Step 2: Structure the response
            structure_prompt = f"""
Based on the following search results about flat fee pricing, extract structured data for each program.

SEARCH RESULTS:
{raw_text}

PROGRAMS TO ANALYZE:
{chr(10).join([f"- {program.title} (Level {program.level})" for program in programs])}

Extract flat fee pricing information for each program. Return only valid JSON.
For programs where fees are not found, use appropriate status indicators.
"""

            structure_response = self.ai_client.models.generate_content(
                model="gemini-2.5-pro",
                contents=structure_prompt,
                config=types.GenerateContentConfig(
                    temperature=0.0,
                    response_mime_type="application/json",
                    response_schema=FlatFeeProgramDataResponse
                )
            )

            self.stats['ai_calls_made'] += 1

            # Parse response
            flat_fee_result = FlatFeeProgramDataResponse.model_validate_json(structure_response.text)

            # Save to cache
            self._save_cache(university_id, 'flat_fee_data', flat_fee_result.model_dump(), university_name)

            logger.info(f"✅ Flat fee search complete: {len(flat_fee_result.programs)} programs processed")

            return flat_fee_result

        except Exception as e:
            logger.error(f"Flat fee data search failed for {university_name}: {str(e)}")
            return None

    def process_university_programs(self, university_id: str, university_name: str) -> Optional[ProgramProcessingResult]:
        """
        Complete program processing workflow for a single university.

        This is the main entry point that orchestrates the entire Phase 2 process:
        1. Check if university should be processed
        2. Get invalid programs
        3. Classify pricing types with AI
        4. Process credit-based programs
        5. Process flat-fee programs
        6. Return comprehensive results

        Args:
            university_id: UUID of the university
            university_name: Name of the university

        Returns:
            ProgramProcessingResult with complete processing results
        """
        start_time = time.time()

        logger.info(f"\n{'='*60}")
        logger.info(f"🏛️  Processing programs for {university_name}")

        try:
            # Step 1: Check if worth processing
            should_process, reason = self.should_process_university(university_id)
            if not should_process:
                logger.info(f"⏭️  Skipping program processing: {reason}")
                return None

            logger.info(f"✅ Proceeding with processing: {reason}")

            # Step 2: Get invalid programs
            invalid_programs = self.get_invalid_programs(university_id)
            if not invalid_programs:
                logger.info("⏭️  No invalid programs found to process")
                return None

            self.stats['programs_analyzed'] += len(invalid_programs)

            # Step 3: Classify pricing types
            logger.info(f"📊 Step 1: Classifying pricing types for {len(invalid_programs)} programs...")
            classification_result = self.classify_program_pricing_types(university_name, invalid_programs)

            if not classification_result:
                logger.error("❌ Failed to classify program pricing types")
                return None

            # Organize programs by classification
            credit_based_programs = []
            flat_fee_programs = []
            could_not_classify = []

            # Create lookup for easy matching
            classification_lookup = {
                (p.program_title, p.program_level): p
                for p in classification_result.programs
            }

            for program in invalid_programs:
                classification = classification_lookup.get((program.title, program.level))
                if classification and classification.confidence >= 0.7:  # High confidence threshold
                    if classification.pricing_type == "CREDIT_BASED":
                        credit_based_programs.append(program)
                    elif classification.pricing_type == "FLAT_FEE":
                        flat_fee_programs.append(program)
                    else:
                        could_not_classify.append(program)
                else:
                    could_not_classify.append(program)

            logger.info(f"   📈 Credit-based: {len(credit_based_programs)} programs")
            logger.info(f"   💰 Flat-fee: {len(flat_fee_programs)} programs")
            logger.info(f"   ❓ Could not classify: {len(could_not_classify)} programs")

            # Step 4: Process credit-based programs
            credit_result = None
            if credit_based_programs:
                logger.info(f"📊 Step 2: Processing {len(credit_based_programs)} credit-based programs...")
                credit_result = self.process_credit_based_programs(university_name, credit_based_programs)

            # Step 5: Process flat-fee programs
            flat_fee_result = None
            if flat_fee_programs:
                logger.info(f"📊 Step 3: Processing {len(flat_fee_programs)} flat-fee programs...")
                flat_fee_result = self.process_flat_fee_programs(university_name, flat_fee_programs)

            processing_time = time.time() - start_time
            self.stats['processing_time'] += processing_time

            # Create comprehensive result
            result = ProgramProcessingResult(
                university_id=university_id,
                university_name=university_name,
                total_invalid_programs=len(invalid_programs),
                programs_processed=len(credit_based_programs) + len(flat_fee_programs),
                programs_fixed=0,  # Will be updated when applying changes
                credit_based_programs=credit_based_programs,
                flat_fee_programs=flat_fee_programs,
                could_not_classify=could_not_classify,
                ai_calls_made=self.stats['ai_calls_made'],
                processing_time=processing_time,
                estimated_validity_improvement=0.0,  # Will be calculated
                pricing_rules_created=0  # Will be updated when creating rules
            )

            # Store AI results for later application
            result.credit_data_result = credit_result
            result.flat_fee_data_result = flat_fee_result

            logger.info(f"✅ Program processing complete for {university_name}")
            logger.info(f"   Processing time: {processing_time:.1f}s")
            logger.info(f"   AI calls made: {self.stats['ai_calls_made']}")

            # Generate and save university processing report
            self._save_university_report(university_id, university_name, result, classification_result, credit_result, flat_fee_result, processing_time)

            return result

        except Exception as e:
            logger.error(f"❌ Program processing failed for {university_name}: {str(e)}")
            return None

    def search_cost_per_credit_for_missing_levels(self, university_id: str, university_name: str, missing_levels: List[int]) -> bool:
        """
        Search for cost per credit data for missing program levels using AI.

        Args:
            university_id: University UUID
            university_name: University name
            missing_levels: List of program levels that need cost_per_credit data

        Returns:
            bool: True if any cost data was found and saved
        """
        if not missing_levels:
            return False

        logger.info(f"🔍 Searching for cost per credit data for levels {missing_levels} at {university_name}")

        # Convert levels to designations for search
        level_designations = []
        for level in missing_levels:
            if level in PROGRAM_LEVELS:
                level_designations.append({
                    'level': level,
                    'designation': PROGRAM_LEVELS[level]['designation'],
                    'description': PROGRAM_LEVELS[level]['description']
                })

        if not level_designations:
            logger.warning(f"No valid designations found for levels {missing_levels}")
            return False

        try:
            # Search for cost per credit information
            search_prompt = f"""
            Search for the cost per credit hour or cost per credit unit information for the following program levels at {university_name}:

            Program Levels to Search:
            {chr(10).join([f"- {ld['description']} (Level {ld['level']})" for ld in level_designations])}

            Find the current tuition rates per credit hour for these program levels. Look for:
            - Cost per credit hour
            - Cost per credit unit
            - Per-credit tuition rates
            - Credit hour charges

            Focus on finding specific dollar amounts per credit for each program level.
            """

            # First step: Search with Google
            search_result = self.client.models.generate_content(
                model=self.model_name,
                contents=search_prompt,
                config=types.GenerateContentConfig(
                    tools=[types.Tool(google_search=types.GoogleSearch())],
                    temperature=0.1
                )
            )

            if not search_result or not search_result.text:
                logger.warning(f"No search results returned for cost per credit at {university_name}")
                return False

            self.stats['ai_calls_made'] += 1

            # Second step: Structure the data
            structure_prompt = f"""
            Based on the following search results about {university_name}, extract cost per credit information:

            Search Results:
            {search_result.text}

            Extract cost per credit data for these program levels:
            {chr(10).join([f"- Level {ld['level']}: {ld['description']}" for ld in level_designations])}

            Return a JSON object with this structure:
            {{
                "cost_data": [
                    {{
                        "level": <program_level_number>,
                        "designation": "<designation_name>",
                        "cost_per_credit_in_state": <dollar_amount_or_null>,
                        "cost_per_credit_out_of_state": <dollar_amount_or_null>,
                        "found": <true_or_false>,
                        "notes": "<explanation_or_source_info>"
                    }}
                ],
                "confidence": <0.0_to_1.0>,
                "source_notes": "<general_notes_about_sources>"
            }}

            Only include cost data if you find specific dollar amounts. Set "found" to true only when you have actual cost figures.
            """

            structure_result = self.client.models.generate_content(
                model=self.model_name,
                contents=structure_prompt,
                config=types.GenerateContentConfig(
                    temperature=0.1
                )
            )

            if not structure_result or not structure_result.text:
                logger.warning(f"No structured results returned for cost per credit at {university_name}")
                return False

            self.stats['ai_calls_made'] += 1

            # Parse the structured result
            try:
                # Clean the result text to extract JSON
                result_text = structure_result.text.strip()
                if result_text.startswith('```json'):
                    result_text = result_text[7:]
                if result_text.endswith('```'):
                    result_text = result_text[:-3]
                result_text = result_text.strip()

                cost_data = json.loads(result_text)

                # Save any found cost data to pricing rules
                saved_count = 0
                for cost_item in cost_data.get('cost_data', []):
                    if cost_item.get('found') and (cost_item.get('cost_per_credit_in_state') or cost_item.get('cost_per_credit_out_of_state')):
                        # Save to pricing rules table
                        designation = cost_item.get('designation', '')
                        cost_in_state = cost_item.get('cost_per_credit_in_state')
                        cost_out_of_state = cost_item.get('cost_per_credit_out_of_state')
                        notes = cost_item.get('notes', '')

                        if self._save_cost_per_credit_to_pricing_rules(university_id, designation, cost_in_state, cost_out_of_state, notes):
                            saved_count += 1
                            logger.info(f"✅ Saved cost per credit for {designation}: ${cost_in_state}/${cost_out_of_state}")

                if saved_count > 0:
                    logger.info(f"✅ Successfully found and saved cost per credit data for {saved_count} program levels")
                    return True
                else:
                    logger.info(f"ℹ️  No cost per credit data found for any of the requested program levels")
                    return False

            except json.JSONDecodeError as e:
                logger.error(f"Failed to parse cost per credit JSON response: {e}")
                logger.debug(f"Raw response: {structure_result.text}")
                return False

        except Exception as e:
            logger.error(f"Error searching for cost per credit data: {e}")
            return False

    def _save_cost_per_credit_to_pricing_rules(self, university_id: str, designation: str, cost_in_state: Optional[float], cost_out_of_state: Optional[float], notes: str) -> bool:
        """
        Save cost per credit data to the pricing rules table.

        Args:
            university_id: University UUID
            designation: Program designation (e.g., 'BACHELORS', 'ASSOCIATES')
            cost_in_state: Cost per credit for in-state students
            cost_out_of_state: Cost per credit for out-of-state students
            notes: Additional notes about the pricing

        Returns:
            bool: True if saved successfully
        """
        try:
            # Check if a pricing rule already exists
            check_query = text("""
                SELECT id FROM pricing_rules
                WHERE university_id = :university_id
                AND designation = :designation
            """)

            existing_rule = self.db_session.execute(check_query, {
                'university_id': university_id,
                'designation': designation
            }).fetchone()

            if existing_rule:
                # Update existing rule
                update_query = text("""
                    UPDATE pricing_rules
                    SET cost_per_credit_in_state = :cost_in_state,
                        cost_per_credit_out_of_state = :cost_out_of_state,
                        notes = :notes,
                        updated_at = NOW()
                    WHERE university_id = :university_id
                    AND designation = :designation
                """)

                self.db_session.execute(update_query, {
                    'university_id': university_id,
                    'designation': designation,
                    'cost_in_state': cost_in_state,
                    'cost_out_of_state': cost_out_of_state,
                    'notes': notes
                })
            else:
                # Create new rule
                insert_query = text("""
                    INSERT INTO pricing_rules (
                        university_id, designation, cost_per_credit_in_state,
                        cost_per_credit_out_of_state
                    ) VALUES (
                        :university_id, :designation, :cost_in_state,
                        :cost_out_of_state
                    )
                """)

                self.db_session.execute(insert_query, {
                    'university_id': university_id,
                    'designation': designation,
                    'cost_in_state': cost_in_state,
                    'cost_out_of_state': cost_out_of_state
                })

            self.db_session.commit()
            return True

        except Exception as e:
            logger.error(f"Failed to save cost per credit to pricing rules: {e}")
            self.db_session.rollback()
            return False