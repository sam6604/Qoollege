#!/usr/bin/env python3
"""
Validate and Fill Script - Phase 1 + Phase 2

This script intelligently identifies and fills missing data for unpublished universities:

PHASE 1: Test Data Processing
- Identifies missing test-related data (SAT/ACT/CGPA)
- Uses AI to find missing test requirements or create exceptions
- Enables universities to publish with documented exceptions

PHASE 2: Program & Pricing Processing
- Analyzes invalid programs for pricing classification
- Uses AI to determine CREDIT_BASED vs FLAT_FEE pricing types
- Fills missing credits for credit-based programs
- Fills missing flat fees for flat-fee programs
- Creates university-level pricing rules as fallback

Publishing criteria:
1. University data valid (SAT/ACT/CGPA with exceptions allowed)
2. Programs meet 90% validity threshold
3. Pricing type must be CREDIT_BASED or FLAT_FEE (not UNKNOWN)

Usage:
    # Phase 1 only (existing behavior)
    python validate_and_fill.py --all-unpublished

    # Phase 1 + Phase 2 (comprehensive processing)
    python validate_and_fill.py --all-unpublished --fill-programs

    # Phase 2 only (programs and pricing)
    python validate_and_fill.py --all-unpublished --programs-only
"""

import sys
import os
import argparse
import logging
import time
import json
from typing import List, Optional, Dict, Any, Tuple
from dataclasses import dataclass
from pathlib import Path
from datetime import datetime
from dotenv import load_dotenv

# Load environment variables from .env file
env_path = Path(__file__).parent / '.env'
load_dotenv(env_path)

# Add parent directory to the path
sys.path.append(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))

from sqlalchemy import text, create_engine
from sqlalchemy.orm import Session
from google import genai
from google.genai import types
from pydantic import BaseModel

from app.utils.university_validator import UniversityValidator, UniversityValidationSummary
from config import Config, get_database_manager, print_environment_info

# Phase 2 imports
try:
    from program_pricing_processor import ProgramPricingProcessor
    from pricing_rule_creator import PricingRuleCreator
    PHASE2_AVAILABLE = True
except ImportError as e:
    logger.warning(f"Phase 2 modules not available: {str(e)}")
    PHASE2_AVAILABLE = False

# Setup logging
log_level = getattr(logging, Config.LOG_LEVEL.upper(), logging.INFO)
logging.basicConfig(
    level=log_level,
    format='%(asctime)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)


@dataclass
class TestDataGap:
    """Represents missing test data for a university."""
    field: str  # 'sat_min', 'act_min', 'cgpa_min'
    current_value: Any
    has_exception: bool
    exception_value: Optional[str] = None


@dataclass
class UniversityGapAnalysis:
    """Complete gap analysis for a university."""
    university_id: str
    university_name: str
    state: str
    pricing_type: str
    sat_optional: bool
    missing_test_fields: List[TestDataGap]
    program_validity_ratio: float
    is_ready_for_ai_processing: bool
    reason_not_ready: Optional[str] = None


class TestDataResponse(BaseModel):
    """Structured response from AI for test requirements."""
    class Config:
        extra = "forbid"

    sat_min: Optional[int] = None
    act_min: Optional[int] = None
    cgpa_min: Optional[float] = None

    sat_status: str  # 'available', 'not_published', 'test_optional', 'not_applicable'
    act_status: str  # 'available', 'not_published', 'test_optional', 'not_applicable'
    cgpa_status: str  # 'available', 'not_published', 'test_optional', 'not_applicable'

    notes: Optional[str] = None
    confidence: float = 0.0  # 0.0 to 1.0


class ValidateAndFillScript:
    """Script to validate universities and fill missing test data using AI."""

    # Valid exception types
    VALID_EXCEPTION_TYPES = {
        'not_published',      # University doesn't publish this requirement
        'test_optional',      # University has test-optional policy
        'not_applicable',     # Requirement not applicable to this university
        'non_us_testing',     # Uses non-US testing systems
        'conditional',        # Complex conditional requirements
        'data_unavailable'    # Data exists but not accessible
    }

    def __init__(self, environment: str = None, dry_run: bool = False):
        """
        Initialize the script.

        Args:
            environment: Database environment to use
            dry_run: If True, don't save changes to database
        """
        self.environment = environment
        self.dry_run = dry_run
        self.validator = UniversityValidator()
        self.db_manager = get_database_manager(environment)

        # Test database connection
        if not self.db_manager.test_connection():
            raise ConnectionError(
                "Failed to connect to database. Please check your .env configuration."
            )

        # Initialize AI client if API key is available
        self.ai_enabled = False
        if os.getenv('GEMINI_API_KEY'):
            try:
                self.gemini_client = genai.Client(api_key=os.getenv('GEMINI_API_KEY'))
                self.gemini_model = "gemini-2.5-pro"
                self.ai_enabled = True
                logger.info("✅ AI client initialized successfully")
            except Exception as e:
                logger.warning(f"Failed to initialize AI client: {str(e)}")
                logger.warning("Continuing without AI functionality")
        else:
            logger.warning("GEMINI_API_KEY not found - AI features disabled")

        # Cache directory for AI responses
        self.cache_dir = Path(__file__).parent / "ai_cache"
        self.cache_dir.mkdir(exist_ok=True)

        # Initialize Phase 2 processors if available
        self.phase2_processor = None
        self.pricing_rule_creator = None
        if PHASE2_AVAILABLE and self.ai_enabled:
            try:
                self.phase2_processor = ProgramPricingProcessor(
                    self.gemini_client,
                    self.db_manager,
                    dry_run=self.dry_run
                )
                self.pricing_rule_creator = PricingRuleCreator(
                    self.db_manager,
                    dry_run=self.dry_run
                )
                logger.info("✅ Phase 2 processors initialized successfully")
            except Exception as e:
                logger.warning(f"Failed to initialize Phase 2 processors: {str(e)}")

        # Statistics tracking
        self.stats = {
            # Phase 1 stats
            'universities_analyzed': 0,
            'universities_ready': 0,
            'universities_processed': 0,
            'data_filled': 0,
            'exceptions_created': 0,
            'universities_published': 0,
            'ai_calls_made': 0,
            'cache_hits': 0,
            'errors': 0,

            # Phase 2 stats
            'programs_analyzed': 0,
            'programs_classified': 0,
            'credits_filled': 0,
            'flat_fees_filled': 0,
            'pricing_rules_created': 0,
            'phase2_universities_processed': 0
        }

    def _fetch_university_raw(self, university_id: str) -> Optional[Dict[str, Any]]:
        """Fetch university data using raw SQL."""
        query = "SELECT * FROM universities WHERE id = :university_id"
        try:
            engine = self.db_manager.get_engine()
            with engine.connect() as conn:
                result = conn.execute(text(query), {"university_id": university_id})
                row = result.fetchone()
                return dict(row._mapping) if row else None
        except Exception as e:
            logger.error(f"Error fetching university {university_id}: {str(e)}")
            return None

    def _fetch_programs_raw(self, university_id: str) -> List[Dict[str, Any]]:
        """Fetch programs using raw SQL."""
        query = "SELECT * FROM programs WHERE university_id = :university_id ORDER BY level, title"
        try:
            engine = self.db_manager.get_engine()
            with engine.connect() as conn:
                result = conn.execute(text(query), {"university_id": university_id})
                return [dict(row._mapping) for row in result.fetchall()]
        except Exception as e:
            logger.error(f"Error fetching programs for university {university_id}: {str(e)}")
            return []

    def _fetch_extra_data_raw(self, university_id: str) -> Dict[str, str]:
        """Fetch university extra data as key-value pairs."""
        query = "SELECT key, value FROM universities_extra_data WHERE university_id = :university_id"
        try:
            engine = self.db_manager.get_engine()
            with engine.connect() as conn:
                result = conn.execute(text(query), {"university_id": university_id})
                return {row.key: row.value for row in result.fetchall()}
        except Exception as e:
            logger.error(f"Error fetching extra data for university {university_id}: {str(e)}")
            return {}

    def analyze_university_gaps(self, university_id: str) -> Optional[UniversityGapAnalysis]:
        """
        Analyze what test data is missing for a university.

        Args:
            university_id: UUID of the university

        Returns:
            UniversityGapAnalysis or None if university not found
        """
        try:
            # Fetch university data
            university_data = self._fetch_university_raw(university_id)
            if not university_data:
                return None

            # Fetch programs for validation
            programs_data = self._fetch_programs_raw(university_id)

            # Fetch existing extra data (exceptions)
            extra_data = self._fetch_extra_data_raw(university_id)

            # Create mock objects for validator
            from validate_universities import MockUniversity, MockProgram
            university = MockUniversity(university_data)
            programs = [MockProgram(p) for p in programs_data]

            # Run validation
            validation_summary = self.validator.validate_university_for_publishing(
                university=university,
                programs=programs
            )

            # Analyze missing test fields
            missing_test_fields = []
            test_fields = ['sat_min', 'act_min', 'cgpa_min']

            # Skip test validation if SAT optional
            if not university_data.get('sat_optional', False):
                for field in test_fields:
                    value = university_data.get(field)
                    exception_key = f"{field}_exception"
                    has_exception = exception_key in extra_data

                    if not value or value == 0:
                        if not has_exception:
                            missing_test_fields.append(TestDataGap(
                                field=field,
                                current_value=value,
                                has_exception=False,
                                exception_value=None
                            ))
                        else:
                            missing_test_fields.append(TestDataGap(
                                field=field,
                                current_value=value,
                                has_exception=True,
                                exception_value=extra_data[exception_key]
                            ))

            # Determine pricing type from programs
            pricing_types = set(p.get('pricing_type', 'UNKNOWN') for p in programs_data)

            # Calculate program validity ratio for pricing determination
            total_programs = len(programs_data)
            valid_programs = len([p for p in programs_data if p.get('pricing_type', 'UNKNOWN') != 'UNKNOWN'])
            program_validity_ratio = (valid_programs / total_programs) if total_programs > 0 else 0

            # If ≥90% programs are valid, determine pricing type from majority
            if program_validity_ratio >= 0.90:
                # Remove UNKNOWN and find the most common pricing type among valid programs
                valid_pricing_types = [t for t in pricing_types if t != 'UNKNOWN']
                if valid_pricing_types:
                    pricing_type = valid_pricing_types[0] if len(valid_pricing_types) == 1 else 'MIXED_VALID'
                else:
                    pricing_type = 'UNKNOWN'
            else:
                pricing_type = 'UNKNOWN'

            # Determine if ready for AI processing
            is_ready = False
            reason_not_ready = None

            if pricing_type == 'UNKNOWN':
                reason_not_ready = "Too many programs have UNKNOWN pricing (need ≥90% valid programs)"
            elif validation_summary.programs_validity_ratio < 0.90:
                reason_not_ready = f"Programs validity {validation_summary.programs_validity_ratio:.1%} < 90%"
            elif not missing_test_fields:
                reason_not_ready = "No missing test data to fill"
            else:
                # Check if already has all necessary exceptions
                all_have_exceptions = all(gap.has_exception for gap in missing_test_fields)
                if all_have_exceptions:
                    reason_not_ready = "All missing fields already have exceptions"
                else:
                    is_ready = True

            return UniversityGapAnalysis(
                university_id=university_id,
                university_name=university_data.get('name', 'Unknown'),
                state=university_data.get('state', 'Unknown'),
                pricing_type=pricing_type,
                sat_optional=university_data.get('sat_optional', False),
                missing_test_fields=missing_test_fields,
                program_validity_ratio=validation_summary.programs_validity_ratio,
                is_ready_for_ai_processing=is_ready,
                reason_not_ready=reason_not_ready
            )

        except Exception as e:
            logger.error(f"Error analyzing university {university_id}: {str(e)}")
            return None

    def _get_cache_filename(self, university_id: str, data_type: str) -> Path:
        """Generate cache filename for AI responses."""
        return self.cache_dir / f"{university_id}_{data_type}.json"

    def _load_cache(self, university_id: str, data_type: str) -> Optional[Dict]:
        """Load cached AI response if available."""
        cache_file = self._get_cache_filename(university_id, data_type)
        if cache_file.exists():
            try:
                with open(cache_file, 'r') as f:
                    data = json.load(f)
                    logger.debug(f"Cache hit for {university_id} {data_type}")
                    self.stats['cache_hits'] += 1
                    return data
            except Exception as e:
                logger.warning(f"Failed to load cache for {university_id}: {str(e)}")
        return None

    def _save_cache(self, university_id: str, data_type: str, data: Dict):
        """Save AI response to cache."""
        cache_file = self._get_cache_filename(university_id, data_type)
        try:
            with open(cache_file, 'w') as f:
                json.dump(data, f, indent=2)
            logger.debug(f"Cached response for {university_id} {data_type}")
        except Exception as e:
            logger.warning(f"Failed to save cache for {university_id}: {str(e)}")

    def fetch_test_data_with_ai(self, gap_analysis: UniversityGapAnalysis) -> Optional[TestDataResponse]:
        """
        Use AI to search for missing test data.

        Args:
            gap_analysis: Gap analysis for the university

        Returns:
            TestDataResponse with found data or exceptions
        """
        if not self.ai_enabled:
            logger.warning("AI is not enabled, cannot fetch test data")
            return None

        # Check cache first
        cached = self._load_cache(gap_analysis.university_id, 'test_data')
        if cached:
            try:
                return TestDataResponse(**cached)
            except Exception as e:
                logger.warning(f"Invalid cached data: {str(e)}")

        try:
            # Step 1: Raw data collection with search
            search_prompt = f"""
            Search for admission requirements for {gap_analysis.university_name} located in {gap_analysis.state}.

            Focus specifically on finding:
            1. SAT score requirements (minimum, average, or recommended)
            2. ACT score requirements (minimum, average, or recommended)
            3. GPA requirements (minimum CGPA for admission)

            Look for:
            - Official admissions pages
            - Freshman requirements
            - Current academic year requirements
            - Whether tests are required, recommended, or optional
            - Test-optional policies

            Return detailed findings including:
            - Specific numbers if found
            - Whether the university publishes these requirements
            - If the university has test-optional admissions
            - Sources and URLs where information was found
            """

            logger.info(f"🔍 Searching for test requirements for {gap_analysis.university_name}...")

            # Use Gemini with Google Search
            response = self.gemini_client.models.generate_content(
                model=self.gemini_model,
                contents=search_prompt,
                config=types.GenerateContentConfig(
                    tools=[types.Tool(google_search=types.GoogleSearch())],
                    temperature=0.1,
                    top_p=0.95,
                    top_k=20,
                    max_output_tokens=2048,
                    response_modalities=["TEXT"],
                ),
            )

            self.stats['ai_calls_made'] += 1
            raw_text = response.text

            # Step 2: Structured processing
            structure_prompt = f"""
            Based on the following search results about {gap_analysis.university_name}'s admission requirements,
            extract structured data in JSON format.

            Search results:
            {raw_text}

            Required JSON format:
            {{
                "sat_min": <number or null>,
                "act_min": <number or null>,
                "cgpa_min": <number or null>,
                "sat_status": "<available|not_published|test_optional|not_applicable>",
                "act_status": "<available|not_published|test_optional|not_applicable>",
                "cgpa_status": "<available|not_published|test_optional|not_applicable>",
                "notes": "<any relevant notes>",
                "confidence": <0.0 to 1.0>
            }}

            Status meanings:
            - available: Found specific requirement value
            - not_published: University doesn't publish this requirement publicly
            - test_optional: University has test-optional policy for this requirement
            - not_applicable: This requirement doesn't apply to this university

            For minimum scores, use the lowest acceptable score mentioned.
            If a range is given, use the lower bound.
            If only averages are available, estimate minimum as 80% of average.
            """

            response = self.gemini_client.models.generate_content(
                model=self.gemini_model,
                contents=structure_prompt,
                config=types.GenerateContentConfig(
                    temperature=0.0,
                    response_mime_type="application/json",
                    response_schema=TestDataResponse
                )
            )

            self.stats['ai_calls_made'] += 1

            # Parse response
            test_data = TestDataResponse.model_validate_json(response.text)

            # Save to cache
            self._save_cache(gap_analysis.university_id, 'test_data', test_data.model_dump())

            logger.info(f"✅ AI analysis complete for {gap_analysis.university_name}")
            return test_data

        except Exception as e:
            logger.error(f"AI fetch failed for {gap_analysis.university_name}: {str(e)}")
            self.stats['errors'] += 1
            return None

    def apply_test_data_updates(
        self,
        gap_analysis: UniversityGapAnalysis,
        test_data: TestDataResponse
    ) -> bool:
        """
        Apply test data updates to the database.

        Args:
            gap_analysis: Gap analysis for the university
            test_data: AI response with test data

        Returns:
            True if updates were successful
        """
        if self.dry_run:
            logger.info("DRY RUN: Would apply the following updates:")
            logger.info(f"  University: {gap_analysis.university_name}")

            updates = []
            exceptions = []

            for gap in gap_analysis.missing_test_fields:
                field = gap.field
                value = getattr(test_data, field, None)
                status = getattr(test_data, f"{field}_status", 'not_published')

                if value and status == 'available':
                    updates.append(f"  {field} = {value}")
                elif status in self.VALID_EXCEPTION_TYPES:
                    exceptions.append(f"  {field}_exception = {status}")

            if updates:
                logger.info("  Updates: " + ", ".join(updates))
            if exceptions:
                logger.info("  Exceptions: " + ", ".join(exceptions))

            return True

        try:
            engine = self.db_manager.get_engine()

            # Prepare updates
            university_updates = {}
            extra_data_inserts = []

            for gap in gap_analysis.missing_test_fields:
                field = gap.field
                value = getattr(test_data, field, None)
                status = getattr(test_data, f"{field}_status", 'not_published')

                if value and status == 'available':
                    # Found actual data - update university
                    university_updates[field] = value
                    self.stats['data_filled'] += 1
                    logger.info(f"  📝 Setting {field} = {value}")

                elif status in self.VALID_EXCEPTION_TYPES:
                    # Create exception in extra data
                    if not gap.has_exception:  # Don't overwrite existing exceptions
                        extra_data_inserts.append({
                            'university_id': gap_analysis.university_id,
                            'key': f"{field}_exception",
                            'value': status
                        })
                        self.stats['exceptions_created'] += 1
                        logger.info(f"  📋 Creating exception: {field}_exception = {status}")

            # Apply updates
            with engine.begin() as conn:
                # Update university fields
                if university_updates:
                    set_clause = ", ".join([f"{k} = :{k}" for k in university_updates.keys()])
                    query = text(f"UPDATE universities SET {set_clause}, updated_at = NOW() WHERE id = :university_id")
                    params = {**university_updates, 'university_id': gap_analysis.university_id}
                    conn.execute(query, params)

                # Insert extra data (exceptions)
                for extra_data in extra_data_inserts:
                    # First check if key exists
                    check_query = text(
                        "SELECT 1 FROM universities_extra_data WHERE university_id = :university_id AND key = :key"
                    )
                    exists = conn.execute(check_query, {
                        'university_id': extra_data['university_id'],
                        'key': extra_data['key']
                    }).fetchone()

                    if not exists:
                        insert_query = text(
                            "INSERT INTO universities_extra_data (university_id, key, value) "
                            "VALUES (:university_id, :key, :value)"
                        )
                        conn.execute(insert_query, extra_data)

            logger.info(f"✅ Successfully updated {gap_analysis.university_name}")
            return True

        except Exception as e:
            logger.error(f"Failed to apply updates for {gap_analysis.university_name}: {str(e)}")
            self.stats['errors'] += 1
            return False

    def check_and_publish_university(self, university_id: str) -> bool:
        """
        Check if university now meets publishing criteria and publish if ready.

        Args:
            university_id: UUID of the university

        Returns:
            True if university was published
        """
        if self.dry_run:
            logger.info("DRY RUN: Would check publishing eligibility")
            return False

        try:
            # Re-analyze after updates
            gap_analysis = self.analyze_university_gaps(university_id)
            if not gap_analysis:
                return False

            # Check pricing type - allow if not UNKNOWN (includes MIXED_VALID)
            if gap_analysis.pricing_type == 'UNKNOWN':
                logger.info(f"  ❌ Cannot publish: Pricing type is UNKNOWN")
                return False

            # Check program validity
            if gap_analysis.program_validity_ratio < 0.90:
                logger.info(f"  ❌ Cannot publish: Programs validity {gap_analysis.program_validity_ratio:.1%} < 90%")
                return False

            # Check test requirements (with exceptions)
            university_data = self._fetch_university_raw(university_id)
            extra_data = self._fetch_extra_data_raw(university_id)

            test_fields_valid = True
            if not university_data.get('sat_optional', False):
                for field in ['sat_min', 'act_min', 'cgpa_min']:
                    value = university_data.get(field)
                    exception = extra_data.get(f"{field}_exception")

                    if not value or value == 0:
                        if not exception or exception not in self.VALID_EXCEPTION_TYPES:
                            test_fields_valid = False
                            logger.info(f"  ❌ Cannot publish: {field} missing and no valid exception")
                            break

            if test_fields_valid:
                # Publish the university
                engine = self.db_manager.get_engine()
                with engine.begin() as conn:
                    # Get default admin user
                    admin_query = text(
                        'SELECT id FROM "user" WHERE email = \'admin@qoollege.com\' LIMIT 1'
                    )
                    admin_result = conn.execute(admin_query).fetchone()
                    admin_id = admin_result.id if admin_result else None

                    # Update status to PUBLISHED
                    update_query = text(
                        "UPDATE universities SET status = 'PUBLISHED', approved_by = :admin_id, "
                        "approved_at = NOW(), updated_at = NOW() WHERE id = :university_id"
                    )
                    conn.execute(update_query, {
                        'university_id': university_id,
                        'admin_id': admin_id
                    })

                logger.info(f"  ✅ PUBLISHED: {gap_analysis.university_name}")
                self.stats['universities_published'] += 1
                return True

            return False

        except Exception as e:
            logger.error(f"Failed to check/publish university {university_id}: {str(e)}")
            return False

    def process_university_programs(self, university_id: str, university_name: str) -> bool:
        """
        Process university programs using Phase 2 AI system.

        Args:
            university_id: UUID of the university
            university_name: Name of the university

        Returns:
            True if processing was successful
        """
        if not self.phase2_processor or not self.pricing_rule_creator:
            logger.warning("Phase 2 processors not available - skipping program processing")
            return False

        try:
            # Process programs with AI
            program_result = self.phase2_processor.process_university_programs(
                university_id,
                university_name
            )

            if not program_result:
                logger.info("   ⏭️  No program processing needed or failed")
                return False

            # Update statistics
            self.stats['programs_analyzed'] += program_result.total_invalid_programs
            self.stats['programs_classified'] += program_result.programs_processed
            self.stats['ai_calls_made'] += program_result.ai_calls_made
            self.stats['phase2_universities_processed'] += 1

            # Apply program updates
            programs_updated = self.pricing_rule_creator.apply_program_updates(program_result)
            self.stats['credits_filled'] += programs_updated

            # Create pricing rules
            rule_result = self.pricing_rule_creator.create_pricing_rules_from_results(program_result)
            self.stats['pricing_rules_created'] += rule_result.total_rules_processed

            # Update program result with final counts
            program_result.programs_fixed = programs_updated
            program_result.pricing_rules_created = rule_result.total_rules_processed

            logger.info(f"✅ Phase 2 complete: {programs_updated} programs updated, {rule_result.total_rules_processed} pricing rules created")
            return True

        except Exception as e:
            logger.error(f"Phase 2 processing failed for {university_name}: {str(e)}")
            self.stats['errors'] += 1
            return False

    def process_university(self, university_id: str, fill_programs: bool = False, programs_only: bool = False) -> bool:
        """
        Process a single university - analyze, fill gaps, and publish if ready.

        Args:
            university_id: UUID of the university
            fill_programs: If True, also process programs (Phase 2)
            programs_only: If True, only process programs (skip Phase 1)

        Returns:
            True if processing was successful
        """
        logger.info(f"\n{'='*60}")

        # Analyze gaps
        gap_analysis = self.analyze_university_gaps(university_id)
        if not gap_analysis:
            logger.error(f"Failed to analyze university {university_id}")
            return False

        self.stats['universities_analyzed'] += 1

        logger.info(f"📊 {gap_analysis.university_name} ({gap_analysis.state})")

        # Get current university data for detailed logging
        university_data = self._fetch_university_raw(gap_analysis.university_id)
        programs_data = self._fetch_programs_raw(gap_analysis.university_id)

        logger.info(f"   Test Data: SAT={university_data.get('sat_min') or 'None'}, ACT={university_data.get('act_min') or 'None'}, CGPA={university_data.get('cgpa_min') or 'None'}")
        logger.info(f"   SAT Optional: {gap_analysis.sat_optional}")
        logger.info(f"   Programs: {len(programs_data)} total, {gap_analysis.program_validity_ratio:.1%} valid")
        logger.info(f"   Pricing Type: {gap_analysis.pricing_type}")

        if gap_analysis.missing_test_fields:
            missing_fields = [g.field for g in gap_analysis.missing_test_fields if not g.has_exception]
            exception_fields = [f"{g.field} (has exception: {g.exception_value})" for g in gap_analysis.missing_test_fields if g.has_exception]

            if missing_fields:
                logger.info(f"   Missing Test Fields: {', '.join(missing_fields)}")
            if exception_fields:
                logger.info(f"   Existing Exceptions: {', '.join(exception_fields)}")

        # Phase 1: Test data processing (unless programs_only)
        if not programs_only:
            if not gap_analysis.is_ready_for_ai_processing:
                logger.info(f"   ⏭️  Skipping Phase 1: {gap_analysis.reason_not_ready}")
            else:
                self.stats['universities_ready'] += 1

                # Fetch test data with AI
                if self.ai_enabled:
                    test_data = self.fetch_test_data_with_ai(gap_analysis)
                    if test_data:
                        # Apply updates
                        if self.apply_test_data_updates(gap_analysis, test_data):
                            self.stats['universities_processed'] += 1
                    else:
                        logger.warning(f"   ⚠️  Failed to fetch test data with AI")
                else:
                    logger.info(f"   ⏭️  AI not available - skipping Phase 1 data fetch")

        # Phase 2: Program processing (if requested)
        if fill_programs or programs_only:
            logger.info(f"🔧 Starting Phase 2: Program & Pricing Processing")
            self.process_university_programs(university_id, gap_analysis.university_name)

        # Final validation and publishing (unless programs_only)
        if not programs_only:
            self.check_and_publish_university(university_id)

        return True

    def process_all_unpublished(self, limit: Optional[int] = None, fill_programs: bool = False, programs_only: bool = False) -> List[str]:
        """
        Process all unpublished universities.

        Args:
            limit: Maximum number of universities to process
            fill_programs: If True, also process programs (Phase 2)
            programs_only: If True, only process programs (skip Phase 1)

        Returns:
            List of processed university IDs
        """
        processed = []

        try:
            # Get unpublished universities
            query = """
                SELECT id, name, state
                FROM universities
                WHERE status IS NULL OR status != 'PUBLISHED'
                ORDER BY state, name
            """

            if limit:
                query += f" LIMIT {limit}"

            engine = self.db_manager.get_engine()
            with engine.connect() as conn:
                result = conn.execute(text(query))
                universities = result.fetchall()

            logger.info(f"\nFound {len(universities)} unpublished universities")

            for uni in universities:
                if self.process_university(str(uni.id), fill_programs=fill_programs, programs_only=programs_only):
                    processed.append(str(uni.id))

            return processed

        except Exception as e:
            logger.error(f"Failed to process unpublished universities: {str(e)}")
            return processed

    def process_by_state(self, state: str, limit: Optional[int] = None, fill_programs: bool = False, programs_only: bool = False) -> List[str]:
        """
        Process unpublished universities in a specific state.

        Args:
            state: State code (e.g., 'CA', 'TX')
            limit: Maximum number of universities to process
            fill_programs: If True, also process programs (Phase 2)
            programs_only: If True, only process programs (skip Phase 1)

        Returns:
            List of processed university IDs
        """
        processed = []

        try:
            query = """
                SELECT id, name, state
                FROM universities
                WHERE (status IS NULL OR status != 'PUBLISHED')
                AND state = :state
                ORDER BY name
            """

            if limit:
                query += f" LIMIT {limit}"

            engine = self.db_manager.get_engine()
            with engine.connect() as conn:
                result = conn.execute(text(query), {"state": state.upper()})
                universities = result.fetchall()

            logger.info(f"\nFound {len(universities)} unpublished universities in {state}")

            for uni in universities:
                if self.process_university(str(uni.id), fill_programs=fill_programs, programs_only=programs_only):
                    processed.append(str(uni.id))

            return processed

        except Exception as e:
            logger.error(f"Failed to process universities in {state}: {str(e)}")
            return processed

    def print_summary(self):
        """Print summary statistics."""
        print("\n" + "="*60)
        print("VALIDATE AND FILL SUMMARY")
        print("="*60)

        # Phase 1 Statistics
        print(f"PHASE 1 - TEST DATA:")
        print(f"  Universities analyzed: {self.stats['universities_analyzed']}")
        print(f"  Universities ready for processing: {self.stats['universities_ready']}")
        print(f"  Universities processed: {self.stats['universities_processed']}")
        print(f"  Test data filled: {self.stats['data_filled']}")
        print(f"  Exceptions created: {self.stats['exceptions_created']}")

        # Phase 2 Statistics (if any)
        if self.stats['phase2_universities_processed'] > 0:
            print(f"\nPHASE 2 - PROGRAM & PRICING:")
            print(f"  Universities with programs processed: {self.stats['phase2_universities_processed']}")
            print(f"  Programs analyzed: {self.stats['programs_analyzed']}")
            print(f"  Programs classified: {self.stats['programs_classified']}")
            print(f"  Credits filled: {self.stats['credits_filled']}")
            print(f"  Flat fees filled: {self.stats['flat_fees_filled']}")
            print(f"  Pricing rules created: {self.stats['pricing_rules_created']}")

        # Final Results
        print(f"\nFINAL RESULTS:")
        print(f"  Universities published: {self.stats['universities_published']}")

        if self.ai_enabled:
            print(f"\nAI STATISTICS:")
            print(f"  Total API calls made: {self.stats['ai_calls_made']}")
            print(f"  Cache hits: {self.stats['cache_hits']}")

        if self.stats['errors'] > 0:
            print(f"\nERRORS: {self.stats['errors']} errors encountered")

        if self.dry_run:
            print("\n⚠️  DRY RUN MODE - No changes were saved to the database")

        print("="*60)


def main():
    """Main entry point."""
    parser = argparse.ArgumentParser(
        description="Validate universities and fill missing test data using AI"
    )

    # Target selection
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument(
        '--university-id',
        type=str,
        help='Process a specific university by ID'
    )
    group.add_argument(
        '--state',
        type=str,
        help='Process all unpublished universities in a state'
    )
    group.add_argument(
        '--all-unpublished',
        action='store_true',
        help='Process all unpublished universities'
    )

    # Options
    parser.add_argument(
        '--limit',
        type=int,
        help='Limit the number of universities to process'
    )
    parser.add_argument(
        '--dry-run',
        action='store_true',
        help='Run without saving changes to the database'
    )
    parser.add_argument(
        '--env',
        type=str,
        choices=['local', 'development', 'uat', 'production'],
        help='Database environment to use'
    )
    parser.add_argument(
        '--debug',
        action='store_true',
        help='Enable debug logging'
    )

    # Phase 2 Options
    parser.add_argument(
        '--fill-programs',
        action='store_true',
        help='Also process programs and pricing (Phase 1 + Phase 2)'
    )
    parser.add_argument(
        '--programs-only',
        action='store_true',
        help='Only process programs and pricing (Phase 2 only, skip test data)'
    )

    args = parser.parse_args()

    if args.debug:
        logging.getLogger().setLevel(logging.DEBUG)

    # Initialize script
    try:
        print("\nValidate and Fill Script")
        print("=" * 30)
        print_environment_info(args.env)

        if args.dry_run:
            print("\n⚠️  DRY RUN MODE - No changes will be saved")

        # Validate Phase 2 options
        if args.programs_only and not PHASE2_AVAILABLE:
            print("❌ ERROR: --programs-only requires Phase 2 modules but they are not available")
            sys.exit(1)

        if args.fill_programs and not PHASE2_AVAILABLE:
            print("❌ ERROR: --fill-programs requires Phase 2 modules but they are not available")
            sys.exit(1)

        # Show processing mode
        if args.programs_only:
            print("🔧 MODE: Phase 2 only (Programs & Pricing)")
        elif args.fill_programs:
            print("🔧 MODE: Phase 1 + Phase 2 (Comprehensive)")
        else:
            print("🔧 MODE: Phase 1 only (Test Data)")

        script = ValidateAndFillScript(
            environment=args.env,
            dry_run=args.dry_run
        )

        start_time = time.time()

        # Process based on selection
        if args.university_id:
            script.process_university(args.university_id, fill_programs=args.fill_programs, programs_only=args.programs_only)
        elif args.state:
            script.process_by_state(args.state, args.limit, fill_programs=args.fill_programs, programs_only=args.programs_only)
        elif args.all_unpublished:
            script.process_all_unpublished(args.limit, fill_programs=args.fill_programs, programs_only=args.programs_only)

        elapsed = time.time() - start_time

        # Print summary
        script.print_summary()
        print(f"\nProcessing time: {elapsed:.1f} seconds")

    except ConnectionError as e:
        print(f"\nDatabase connection error: {str(e)}")
        print("\nTo fix this:")
        print("1. Check your .env file configuration")
        print("2. Ensure the database server is running")
        print("3. Verify network connectivity")
        sys.exit(1)

    except Exception as e:
        logger.error(f"Script execution failed: {str(e)}")
        sys.exit(1)


if __name__ == "__main__":
    main()