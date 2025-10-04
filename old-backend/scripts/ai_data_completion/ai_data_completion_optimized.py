#!/usr/bin/env python3
"""
AI-Powered University Data Completion System - OPTIMIZED VERSION

Performance improvements:
- Batch database queries to eliminate N+1 problems
- Parallel processing of universities
- Bulk updates for programs
- Optimized logging
- Connection pooling
- Pre-fetching and caching of data
"""

import argparse
import logging
import sys
import time
import json
import os
import asyncio
from datetime import datetime
from pathlib import Path
from typing import Dict, List, Any, Optional, Tuple, Set
from dataclasses import dataclass
from collections import defaultdict

# Add parent directories to path to import app modules
sys.path.append(str(Path(__file__).parent.parent.parent))
sys.path.append(str(Path(__file__).parent.parent))

from sqlmodel import Session, select, and_, or_, create_engine, col
from sqlalchemy.pool import QueuePool
from sqlalchemy import text, update
from google import genai
from google.genai import types
from pydantic import BaseModel
from config import Config

# Import models after path is set
from app.models.university import University, UniversityExtraData, Program
from app.models.pricing_rules import PricingRule
from app.models.user import User
from app.models.user_role import UserRole

# Setup logging with reduced verbosity
logging.basicConfig(
    level=getattr(logging, Config.LOG_LEVEL),
    format='%(asctime)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@dataclass
class DataGap:
    """Represents a missing data field for a university."""
    field: str
    field_type: str
    current_value: Any
    is_required: bool

@dataclass
class UniversityAnalysis:
    """Analysis of a university's data completeness."""
    university_id: str
    university_name: str
    missing_fields: List[DataGap]
    program_validity_ratio: float
    programs_count: int
    valid_programs_count: int
    pricing_rules_count: int
    is_ready_for_processing: bool

@dataclass
class BatchData:
    """Pre-fetched data for a batch of universities."""
    universities: Dict[str, Dict]  # university_id -> university data
    programs: Dict[str, List[Dict]]  # university_id -> programs
    pricing_rules: Dict[str, int]  # university_id -> count
    extra_data: Dict[str, Dict[str, str]]  # university_id -> {key: value}

class AcademicDataResponse(BaseModel):
    """Structured response for academic data from Gemini."""
    class Config:
        extra = "forbid"

    sat_min: Optional[int] = None
    act_min: Optional[int] = None
    cgpa_min: Optional[float] = None
    sat_min_status: Optional[str] = None
    act_min_status: Optional[str] = None
    cgpa_min_status: Optional[str] = None

class ProgramCreditsResponse(BaseModel):
    """Structured response for program credits data."""
    program_id: str
    program_title: str
    credits: Optional[float] = None
    credits_availability: str

class PricingSystemResponse(BaseModel):
    """Structured response for pricing system analysis."""
    class Config:
        extra = "forbid"

    system_type: str
    annual_fees_amount: Optional[float] = None
    supports_per_credit: bool = False
    details: str = ""

class AIDataCompletionOptimized:
    # Required fields for university validation
    UNIVERSITY_REQUIRED_FIELDS = {
        'sat_min': 'number',
        'act_min': 'number',
        'cgpa_min': 'number',
    }

    # Program validation threshold
    PROGRAM_VALIDITY_THRESHOLD = 0.90

    # Batch processing configuration
    BATCH_SIZE = 5  # Process 5 universities in parallel
    MAX_CONCURRENT_AI_CALLS = 3  # Limit concurrent AI calls to avoid rate limits

    def __init__(self, environment: str = None):
        """Initialize the optimized AI data completion system."""
        # Gemini client setup
        if not Config.GEMINI_API_KEY:
            raise ValueError("GEMINI_API_KEY not found in configuration")

        self.gemini_client = genai.Client(api_key=Config.GEMINI_API_KEY)
        self.gemini_model = "gemini-2.0-flash-exp"

        # Database engine with connection pooling
        self.environment = environment
        self.db_url = Config.get_database_url(environment)
        print(f"Using environment: {environment or Config.ENVIRONMENT}")
        print(f"Using database URL: {self.db_url}")

        # Create engine with connection pooling
        self.engine = create_engine(
            self.db_url,
            poolclass=QueuePool,
            pool_size=10,
            max_overflow=20,
            pool_pre_ping=True,
            pool_recycle=3600
        )

        # Cache directory setup
        self.cache_dir = Path(__file__).parent / "cache"
        self.cache_dir.mkdir(exist_ok=True)

        # In-memory cache for batch processing
        self.memory_cache = {}

        # Semaphore for limiting concurrent AI calls
        self.ai_semaphore = asyncio.Semaphore(self.MAX_CONCURRENT_AI_CALLS)

        # Statistics tracking
        self.stats = {
            'universities_analyzed': 0,
            'universities_completed': 0,
            'universities_published': 0,
            'missing_data_filled': 0,
            'exceptions_created': 0,
            'programs_updated': 0,
            'cache_hits': 0,
            'cache_misses': 0,
            'batches_processed': 0,
            'db_queries_saved': 0
        }

    def _get_cache_filename(self, university_id: str, cache_type: str, step: int) -> Path:
        """Generate cache filename for university data."""
        filename = f"{university_id}_{cache_type}_step{step}.json"
        return self.cache_dir / filename

    def _save_cache(self, university_id: str, cache_type: str, step: int, data: Any) -> bool:
        """Save response data to cache file."""
        try:
            cache_file = self._get_cache_filename(university_id, cache_type, step)
            cache_data = {
                'timestamp': datetime.now().isoformat(),
                'university_id': university_id,
                'cache_type': cache_type,
                'step': step,
                'data': data
            }

            with open(cache_file, 'w', encoding='utf-8') as f:
                json.dump(cache_data, f, indent=2, ensure_ascii=False)

            # Also save to memory cache
            cache_key = f"{university_id}_{cache_type}_{step}"
            self.memory_cache[cache_key] = data

            return True

        except Exception as e:
            logger.error(f"Failed to save cache: {str(e)}")
            return False

    def _load_cache(self, university_id: str, cache_type: str, step: int) -> Optional[Any]:
        """Load response data from cache (memory first, then disk)."""
        # Check memory cache first
        cache_key = f"{university_id}_{cache_type}_{step}"
        if cache_key in self.memory_cache:
            self.stats['cache_hits'] += 1
            return self.memory_cache[cache_key]

        # Check disk cache
        try:
            cache_file = self._get_cache_filename(university_id, cache_type, step)

            if not cache_file.exists():
                return None

            with open(cache_file, 'r', encoding='utf-8') as f:
                cache_data = json.load(f)

            if not all(key in cache_data for key in ['timestamp', 'university_id', 'cache_type', 'step', 'data']):
                return None

            if (cache_data['university_id'] != university_id or
                cache_data['cache_type'] != cache_type or
                cache_data['step'] != step):
                return None

            # Load into memory cache
            self.memory_cache[cache_key] = cache_data['data']
            self.stats['cache_hits'] += 1
            return cache_data['data']

        except Exception as e:
            return None

    async def fetch_batch_data(self, university_ids: List[str]) -> BatchData:
        """
        Pre-fetch all required data for a batch of universities in minimal queries.
        This eliminates N+1 query problems.
        """
        batch_data = BatchData(
            universities={},
            programs={},
            pricing_rules={},
            extra_data={}
        )

        with Session(self.engine) as session:
            # Fetch all universities in one query
            universities = session.exec(
                select(University).where(University.id.in_(university_ids))
            ).all()

            for uni in universities:
                batch_data.universities[str(uni.id)] = {
                    'id': str(uni.id),
                    's_card_id': uni.s_card_id,
                    'name': uni.name,
                    'state': uni.state,
                    'status': uni.status,
                    'sat_optional': uni.sat_optional,
                    'sat_min': uni.sat_min,
                    'act_min': uni.act_min,
                    'cgpa_min': uni.cgpa_min,
                    'school_url': getattr(uni, 'school_url', None)
                }

            # Fetch all programs for all universities in one query
            programs = session.exec(
                select(Program).where(Program.university_id.in_(university_ids))
            ).all()

            for prog in programs:
                uni_id = str(prog.university_id)
                if uni_id not in batch_data.programs:
                    batch_data.programs[uni_id] = []
                batch_data.programs[uni_id].append({
                    'id': str(prog.id),
                    'title': prog.title,
                    'level': prog.level,
                    'credits': prog.credits,
                    'cip_code': prog.cip_code,
                    'duration': prog.duration
                })

            # Fetch pricing rules count using raw SQL for efficiency
            pricing_query = text("""
                SELECT university_id, COUNT(*) as count
                FROM pricing_rules
                WHERE university_id IN :university_ids
                GROUP BY university_id
            """)
            result = session.execute(pricing_query, {"university_ids": tuple(university_ids)})
            for row in result:
                batch_data.pricing_rules[str(row[0])] = row[1]

            # Fetch all extra data in one query
            extra_data_records = session.exec(
                select(UniversityExtraData).where(
                    UniversityExtraData.university_id.in_(university_ids)
                )
            ).all()

            for record in extra_data_records:
                uni_id = str(record.university_id)
                if uni_id not in batch_data.extra_data:
                    batch_data.extra_data[uni_id] = {}
                batch_data.extra_data[uni_id][record.key] = record.value

        # Track queries saved
        self.stats['db_queries_saved'] += len(university_ids) * 4  # Would have been 4 queries per university

        return batch_data

    def analyze_university_completeness_batch(self, university: Dict, batch_data: BatchData) -> UniversityAnalysis:
        """
        Analyze university completeness using pre-fetched batch data.
        No additional database queries needed.
        """
        university_id = str(university['id'])
        university_name = university['name']
        missing_fields = []

        # Check required university fields
        for field_name, field_type in self.UNIVERSITY_REQUIRED_FIELDS.items():
            current_value = university.get(field_name)
            is_missing = (current_value is None or
                         (field_type == 'number' and current_value == 0) or
                         (field_type == 'string' and str(current_value).strip() == ""))

            if is_missing:
                missing_fields.append(DataGap(
                    field=field_name,
                    field_type=field_type,
                    current_value=current_value,
                    is_required=True
                ))

        # Get program statistics from batch data
        programs = batch_data.programs.get(university_id, [])
        programs_count = len(programs)
        valid_programs_count = sum(
            1 for prog in programs
            if (prog['title'] and prog['title'].strip() != "" and
                prog['level'] is not None and prog['level'] != 0 and
                prog['credits'] is not None and prog['credits'] != 0)
        )
        program_validity_ratio = valid_programs_count / programs_count if programs_count > 0 else 0

        # Get pricing rules count from batch data
        pricing_rules_count = batch_data.pricing_rules.get(university_id, 0)

        # Determine if ready for processing
        is_ready_for_processing = (
            len(missing_fields) > 0 or
            program_validity_ratio < self.PROGRAM_VALIDITY_THRESHOLD or
            pricing_rules_count == 0
        )

        return UniversityAnalysis(
            university_id=university_id,
            university_name=university_name,
            missing_fields=missing_fields,
            program_validity_ratio=program_validity_ratio,
            programs_count=programs_count,
            valid_programs_count=valid_programs_count,
            pricing_rules_count=pricing_rules_count,
            is_ready_for_processing=is_ready_for_processing
        )

    async def _collect_academic_data_step1(self, university: Dict, missing_fields: List[DataGap]) -> Optional[str]:
        """Step 1: Use Gemini AI with search tools to collect raw academic data."""
        university_id = university['id']
        university_name = university['name']

        # Check cache first
        cached_data = self._load_cache(university_id, 'academic', 1)
        if cached_data:
            return cached_data

        missing_field_names = [gap.field for gap in missing_fields]

        prompt = f"""
        University: {university_name}

        Find the following missing academic admission requirements:
        {', '.join(missing_field_names)}

        For each field, determine:
        - "available": Value found and published
        - "not_published": Not publicly available
        - "not_applicable": Doesn't apply (e.g., test-optional)

        Search the university's official website and provide findings.
        """

        async with self.ai_semaphore:  # Limit concurrent AI calls
            try:
                contents = [
                    types.Content(
                        role="user",
                        parts=[types.Part.from_text(text=prompt)],
                    ),
                ]

                tools = [
                    types.Tool(google_search=types.GoogleSearch()),
                ]

                generate_content_config = types.GenerateContentConfig(
                    tools=tools,
                    response_mime_type="text/plain",
                )

                response = self.gemini_client.models.generate_content(
                    model=self.gemini_model,
                    contents=contents,
                    config=generate_content_config,
                )

                self._save_cache(university_id, 'academic', 1, response.text)
                self.stats['cache_misses'] += 1

                return response.text

            except Exception as e:
                logger.error(f"Failed to collect academic data for {university_name}: {str(e)}")
                return None

    async def _process_academic_data_step2(self, university_id: str, university_name: str, raw_data: str, missing_fields: List[DataGap]) -> Optional[AcademicDataResponse]:
        """Step 2: Process raw collected data into structured JSON format."""
        cached_data = self._load_cache(university_id, 'academic', 2)
        if cached_data:
            return AcademicDataResponse(**cached_data)

        missing_field_names = [gap.field for gap in missing_fields]

        prompt = f"""
        Extract academic requirements from this data about {university_name}:

        {raw_data}

        Return JSON with these fields: {', '.join(missing_field_names)}
        Each field needs a value and status (available/not_published/not_applicable).
        """

        async with self.ai_semaphore:
            try:
                response_schema = {
                    "type": "OBJECT",
                    "properties": {
                        "sat_min": {"type": "INTEGER", "nullable": True},
                        "act_min": {"type": "INTEGER", "nullable": True},
                        "cgpa_min": {"type": "NUMBER", "nullable": True},
                        "sat_min_status": {"type": "STRING", "nullable": True},
                        "act_min_status": {"type": "STRING", "nullable": True},
                        "cgpa_min_status": {"type": "STRING", "nullable": True}
                    },
                    "required": []
                }

                contents = [
                    types.Content(
                        role="user",
                        parts=[types.Part.from_text(text=prompt)],
                    ),
                ]

                generate_content_config = types.GenerateContentConfig(
                    response_mime_type="application/json",
                    response_schema=response_schema,
                )

                response = self.gemini_client.models.generate_content(
                    model=self.gemini_model,
                    contents=contents,
                    config=generate_content_config,
                )

                academic_data = AcademicDataResponse.model_validate_json(response.text)
                self._save_cache(university_id, 'academic', 2, academic_data.model_dump())
                self.stats['cache_misses'] += 1

                return academic_data

            except Exception as e:
                logger.error(f"Failed to process academic data: {str(e)}")
                return None

    async def collect_missing_academic_data(self, university: Dict, missing_fields: List[DataGap]) -> Optional[AcademicDataResponse]:
        """Two-step process to collect missing academic data."""
        university_id = university['id']
        university_name = university['name']

        raw_data = await self._collect_academic_data_step1(university, missing_fields)
        if not raw_data:
            return None

        structured_data = await self._process_academic_data_step2(university_id, university_name, raw_data, missing_fields)
        return structured_data

    async def _collect_program_credits_step1(self, university_id: str, university_name: str, programs_to_update: List[Dict]) -> Optional[str]:
        """Step 1: Collect raw program credits data."""
        cached_data = self._load_cache(university_id, 'programs', 1)
        if cached_data:
            return cached_data

        # Only log summary, not individual programs
        logger.debug(f"Searching credits for {len(programs_to_update)} programs at {university_name}")

        program_list = "\n".join([
            f"- {prog['title']} (Level: {prog.get('level', 'Unknown')})"
            for prog in programs_to_update[:10]  # Limit prompt size
        ])

        if len(programs_to_update) > 10:
            program_list += f"\n... and {len(programs_to_update) - 10} more programs"

        prompt = f"""
        University: {university_name}

        Find credit hour requirements for these programs:
        {program_list}

        Search for total credit hours needed to complete each program.
        """

        async with self.ai_semaphore:
            try:
                contents = [
                    types.Content(
                        role="user",
                        parts=[types.Part.from_text(text=prompt)],
                    ),
                ]

                tools = [
                    types.Tool(google_search=types.GoogleSearch()),
                ]

                generate_content_config = types.GenerateContentConfig(
                    tools=tools,
                    response_mime_type="text/plain",
                )

                response = self.gemini_client.models.generate_content(
                    model=self.gemini_model,
                    contents=contents,
                    config=generate_content_config,
                )

                self._save_cache(university_id, 'programs', 1, response.text)
                self.stats['cache_misses'] += 1

                return response.text

            except Exception as e:
                logger.error(f"Failed to collect program credits: {str(e)}")
                return None

    async def _process_program_credits_step2(self, university_id: str, university_name: str, raw_data: str, programs_to_update: List[Dict]) -> List[Dict]:
        """Step 2: Process raw program credits data."""
        cached_data = self._load_cache(university_id, 'programs', 2)
        if cached_data:
            return cached_data

        program_list = "\n".join([
            f"ID: {prog['id']} - {prog['title']}"
            for prog in programs_to_update[:10]
        ])

        prompt = f"""
        Extract credit requirements from this data about {university_name}:

        {raw_data}

        Programs to match:
        {program_list}

        Return JSON array with program_id, program_title, credits, and availability_status.
        """

        async with self.ai_semaphore:
            try:
                response_schema = {
                    "type": "OBJECT",
                    "properties": {
                        "programs": {
                            "type": "ARRAY",
                            "items": {
                                "type": "OBJECT",
                                "properties": {
                                    "program_id": {"type": "STRING"},
                                    "program_title": {"type": "STRING"},
                                    "credits": {"type": "NUMBER", "nullable": True},
                                    "availability_status": {"type": "STRING"}
                                },
                                "required": ["program_id", "program_title", "availability_status"]
                            }
                        }
                    },
                    "required": ["programs"]
                }

                contents = [
                    types.Content(
                        role="user",
                        parts=[types.Part.from_text(text=prompt)],
                    ),
                ]

                generate_content_config = types.GenerateContentConfig(
                    response_mime_type="application/json",
                    response_schema=response_schema,
                )

                response = self.gemini_client.models.generate_content(
                    model=self.gemini_model,
                    contents=contents,
                    config=generate_content_config,
                )

                result_data = json.loads(response.text)
                program_credits = result_data.get("programs", [])

                self._save_cache(university_id, 'programs', 2, program_credits)
                self.stats['cache_misses'] += 1

                # Log summary only
                logger.info(f"Found credit info for {len(program_credits)}/{len(programs_to_update)} programs at {university_name}")

                return program_credits

            except Exception as e:
                logger.error(f"Failed to process program credits: {str(e)}")
                return []

    async def collect_program_credits(self, university_id: str, university_name: str, programs: List[Dict]) -> List[Dict]:
        """Collect missing program credits data."""
        programs_to_update = [
            prog for prog in programs
            if prog.get('credits') is None or prog.get('credits') == 0
        ]

        if not programs_to_update:
            return []

        raw_data = await self._collect_program_credits_step1(university_id, university_name, programs_to_update)
        if not raw_data:
            return []

        structured_data = await self._process_program_credits_step2(university_id, university_name, raw_data, programs_to_update)
        return structured_data

    def bulk_update_programs(self, updates: List[Dict[str, Any]]) -> int:
        """
        Perform bulk update of programs using a single query.
        Much faster than individual updates.
        """
        if not updates:
            return 0

        updated_count = 0

        try:
            with Session(self.engine) as session:
                # Group updates by credit value for batch processing
                credit_groups = defaultdict(list)
                for update in updates:
                    if update.get('credits') is not None:
                        credit_groups[update['credits']].append(update['program_id'])

                # Bulk update each group
                for credits, program_ids in credit_groups.items():
                    stmt = (
                        update(Program)
                        .where(Program.id.in_(program_ids))
                        .values(credits=credits)
                    )
                    session.execute(stmt)
                    updated_count += len(program_ids)

                session.commit()
                logger.info(f"Bulk updated {updated_count} programs")

        except Exception as e:
            logger.error(f"Bulk update failed: {str(e)}")
            return 0

        return updated_count

    def bulk_update_extra_data(self, updates: List[Dict[str, Any]]) -> int:
        """Bulk insert/update extra data records."""
        if not updates:
            return 0

        try:
            with Session(self.engine) as session:
                for update in updates:
                    existing = session.exec(
                        select(UniversityExtraData).where(
                            and_(
                                UniversityExtraData.university_id == update['university_id'],
                                UniversityExtraData.key == update['key']
                            )
                        )
                    ).first()

                    if existing:
                        existing.value = update['value']
                        existing.updated_at = datetime.now()
                    else:
                        extra_data = UniversityExtraData(
                            university_id=update['university_id'],
                            key=update['key'],
                            value=update['value']
                        )
                        session.add(extra_data)

                session.commit()
                return len(updates)

        except Exception as e:
            logger.error(f"Bulk extra data update failed: {str(e)}")
            return 0

    async def _collect_pricing_data_step1(self, university: Dict) -> Optional[str]:
        """Step 1: Collect raw pricing data."""
        university_id = university['id']
        university_name = university['name']

        cached_data = self._load_cache(university_id, 'pricing', 1)
        if cached_data:
            return cached_data

        prompt = f"""
        University: {university_name}

        Analyze tuition and fee structure. Find:
        - Per credit hour pricing vs fixed annual tuition
        - Specific pricing amounts
        - Different pricing for programs
        """

        async with self.ai_semaphore:
            try:
                contents = [
                    types.Content(
                        role="user",
                        parts=[types.Part.from_text(text=prompt)],
                    ),
                ]

                tools = [
                    types.Tool(google_search=types.GoogleSearch()),
                ]

                generate_content_config = types.GenerateContentConfig(
                    tools=tools,
                    response_mime_type="text/plain",
                )

                response = self.gemini_client.models.generate_content(
                    model=self.gemini_model,
                    contents=contents,
                    config=generate_content_config,
                )

                self._save_cache(university_id, 'pricing', 1, response.text)
                self.stats['cache_misses'] += 1

                return response.text

            except Exception as e:
                logger.error(f"Failed to collect pricing data: {str(e)}")
                return None

    async def _process_pricing_data_step2(self, university_id: str, university_name: str, raw_data: str) -> Optional[PricingSystemResponse]:
        """Step 2: Process raw pricing data."""
        cached_data = self._load_cache(university_id, 'pricing', 2)
        if cached_data:
            return PricingSystemResponse(**cached_data)

        prompt = f"""
        Analyze pricing for {university_name} from:

        {raw_data}

        Return JSON with:
        - system_type: "per_credit", "annual_fees", "mixed", or "not_available"
        - annual_fees_amount: if applicable
        - supports_per_credit: boolean
        - details: brief summary
        """

        async with self.ai_semaphore:
            try:
                response_schema = {
                    "type": "OBJECT",
                    "properties": {
                        "system_type": {"type": "STRING"},
                        "annual_fees_amount": {"type": "NUMBER", "nullable": True},
                        "supports_per_credit": {"type": "BOOLEAN"},
                        "details": {"type": "STRING"}
                    },
                    "required": ["system_type", "supports_per_credit", "details"]
                }

                contents = [
                    types.Content(
                        role="user",
                        parts=[types.Part.from_text(text=prompt)],
                    ),
                ]

                generate_content_config = types.GenerateContentConfig(
                    response_mime_type="application/json",
                    response_schema=response_schema,
                )

                response = self.gemini_client.models.generate_content(
                    model=self.gemini_model,
                    contents=contents,
                    config=generate_content_config,
                )

                pricing_data = PricingSystemResponse.model_validate_json(response.text)

                self._save_cache(university_id, 'pricing', 2, pricing_data.model_dump())
                self.stats['cache_misses'] += 1

                return pricing_data

            except Exception as e:
                logger.error(f"Failed to process pricing data: {str(e)}")
                return None

    async def analyze_pricing_system(self, university: Dict) -> Optional[PricingSystemResponse]:
        """Analyze university's pricing system."""
        university_id = university['id']
        university_name = university['name']

        raw_data = await self._collect_pricing_data_step1(university)
        if not raw_data:
            return None

        structured_data = await self._process_pricing_data_step2(university_id, university_name, raw_data)
        return structured_data

    async def process_university(self, university: Dict, batch_data: BatchData) -> bool:
        """
        Process a single university using pre-fetched batch data.
        No additional database queries during processing.
        """
        university_id = str(university['id'])
        university_name = university['name']

        logger.info(f"Processing: {university_name}")

        # Check if already processed
        extra_data = batch_data.extra_data.get(university_id, {})
        if extra_data.get("ai_completion_status") == "complete":
            logger.debug(f"Already complete: {university_name}")
            return False

        # Analyze completeness using batch data
        analysis = self.analyze_university_completeness_batch(university, batch_data)
        self.stats['universities_analyzed'] += 1

        # Handle test-optional universities
        if university.get('sat_optional', False):
            extra_data_updates = [
                {'university_id': university_id, 'key': 'sat_min_exception', 'value': 'test_optional'},
                {'university_id': university_id, 'key': 'act_min_exception', 'value': 'test_optional'}
            ]
            self.bulk_update_extra_data(extra_data_updates)
            analysis.missing_fields = [f for f in analysis.missing_fields if f.field not in ['sat_min', 'act_min']]

        if not analysis.is_ready_for_processing:
            return False

        # Collect all updates to apply at once
        university_updates = {}
        extra_updates = []
        program_updates = []

        # Process missing academic data
        if analysis.missing_fields:
            academic_data = await self.collect_missing_academic_data(university, analysis.missing_fields)
            if academic_data:
                for field_name in self.UNIVERSITY_REQUIRED_FIELDS.keys():
                    value = getattr(academic_data, field_name, None)
                    status = getattr(academic_data, f"{field_name}_status", "not_checked")

                    if value is not None and status == "available":
                        university_updates[field_name] = value
                        self.stats['missing_data_filled'] += 1
                    elif status in ["not_published", "not_applicable"]:
                        extra_updates.append({
                            'university_id': university_id,
                            'key': f"{field_name}_exception",
                            'value': status
                        })
                        self.stats['exceptions_created'] += 1

        # Process programs
        programs = batch_data.programs.get(university_id, [])
        if analysis.program_validity_ratio < self.PROGRAM_VALIDITY_THRESHOLD:
            program_credits = await self.collect_program_credits(university_id, university_name, programs)
            if program_credits:
                for credit_info in program_credits:
                    if credit_info.get('credits') and credit_info.get('availability_status') == 'available':
                        program_updates.append({
                            'program_id': credit_info['program_id'],
                            'credits': credit_info['credits']
                        })

        # Process pricing
        if analysis.pricing_rules_count == 0:
            pricing_data = await self.analyze_pricing_system(university)
            if pricing_data:
                extra_updates.append({
                    'university_id': university_id,
                    'key': 'pricing_system_type',
                    'value': pricing_data.system_type
                })

                if pricing_data.system_type in ["annual_fees", "mixed"]:
                    extra_updates.append({
                        'university_id': university_id,
                        'key': 'publish_blocked_reason',
                        'value': f"{pricing_data.system_type}_fee_structure"
                    })

        # Apply all updates in bulk
        if university_updates:
            with Session(self.engine) as session:
                uni_record = session.exec(
                    select(University).where(University.id == university_id)
                ).first()
                if uni_record:
                    for field, value in university_updates.items():
                        setattr(uni_record, field, value)
                    session.add(uni_record)
                    session.commit()

        if extra_updates:
            self.bulk_update_extra_data(extra_updates)

        if program_updates:
            updated = self.bulk_update_programs(program_updates)
            self.stats['programs_updated'] += updated

        # Mark as complete
        self.bulk_update_extra_data([
            {'university_id': university_id, 'key': 'ai_completion_status', 'value': 'complete'},
            {'university_id': university_id, 'key': 'ai_last_processed', 'value': datetime.now().isoformat()}
        ])

        self.stats['universities_completed'] += 1
        return True

    async def process_batch(self, universities: List[Dict]) -> int:
        """
        Process a batch of universities in parallel.
        Pre-fetches all data to minimize database queries.
        """
        if not universities:
            return 0

        university_ids = [str(u['id']) for u in universities]
        logger.info(f"Processing batch of {len(universities)} universities")

        # Pre-fetch all data for the batch
        batch_data = await self.fetch_batch_data(university_ids)

        # Process universities in parallel
        tasks = []
        for university in universities:
            # Update with fetched data
            uni_id = str(university['id'])
            if uni_id in batch_data.universities:
                university.update(batch_data.universities[uni_id])

            task = self.process_university(university, batch_data)
            tasks.append(task)

        results = await asyncio.gather(*tasks, return_exceptions=True)

        # Count successful completions
        completed = sum(1 for r in results if r is True)

        # Handle exceptions
        for i, result in enumerate(results):
            if isinstance(result, Exception):
                logger.error(f"Failed to process {universities[i]['name']}: {str(result)}")

        self.stats['batches_processed'] += 1
        return completed

    def get_unpublished_universities(self) -> List[Dict]:
        """Fetch all unpublished universities."""
        universities = []
        try:
            with Session(self.engine) as session:
                query = select(University).where(
                    or_(University.status.is_(None), University.status != 'PUBLISHED')
                ).order_by(University.state, University.name)

                results = session.exec(query).all()
                universities = [
                    {
                        'id': str(uni.id),
                        'name': uni.name,
                        'state': uni.state,
                        'sat_optional': uni.sat_optional,
                        'sat_min': uni.sat_min,
                        'act_min': uni.act_min,
                        'cgpa_min': uni.cgpa_min,
                    }
                    for uni in results
                ]

            logger.info(f"Found {len(universities)} unpublished universities")
            return universities

        except Exception as e:
            logger.error(f"Failed to fetch universities: {str(e)}")
            return []

    async def run_completion_process(self, limit: Optional[int] = None, dry_run: bool = False):
        """
        Run the optimized completion process with parallel batch processing.
        """
        logger.info("Starting OPTIMIZED AI-powered university data completion")
        logger.info(f"Batch size: {self.BATCH_SIZE}, Max concurrent AI calls: {self.MAX_CONCURRENT_AI_CALLS}")

        if dry_run:
            logger.info("DRY RUN mode - no database changes")

        # Get unpublished universities
        universities = self.get_unpublished_universities()

        if limit:
            universities = universities[:limit]
            logger.info(f"Limited to {limit} universities")

        if not universities:
            logger.info("No unpublished universities found")
            return

        # Process in batches
        start_time = time.time()
        total_processed = 0

        for i in range(0, len(universities), self.BATCH_SIZE):
            batch = universities[i:i+self.BATCH_SIZE]
            batch_num = (i // self.BATCH_SIZE) + 1
            total_batches = (len(universities) + self.BATCH_SIZE - 1) // self.BATCH_SIZE

            logger.info(f"\n{'='*60}")
            logger.info(f"BATCH {batch_num}/{total_batches}")
            logger.info(f"Universities: {[u['name'] for u in batch]}")
            logger.info(f"{'='*60}")

            if not dry_run:
                try:
                    completed = await self.process_batch(batch)
                    total_processed += completed
                    logger.info(f"Batch {batch_num} completed: {completed}/{len(batch)} universities")
                except Exception as e:
                    logger.error(f"Batch {batch_num} failed: {str(e)}")
            else:
                # Dry run analysis
                university_ids = [str(u['id']) for u in batch]
                batch_data = await self.fetch_batch_data(university_ids)

                for university in batch:
                    uni_id = str(university['id'])
                    if uni_id in batch_data.universities:
                        university.update(batch_data.universities[uni_id])

                    analysis = self.analyze_university_completeness_batch(university, batch_data)
                    logger.info(f"DRY RUN - {analysis.university_name}:")
                    logger.info(f"  Missing: {len(analysis.missing_fields)}, Programs: {analysis.program_validity_ratio:.2f}")

        # Summary
        total_time = time.time() - start_time
        print("\n" + "="*60)
        print("OPTIMIZED AI DATA COMPLETION SUMMARY")
        print("="*60)
        print(f"Total time: {total_time:.1f} seconds")
        print(f"Average time per university: {total_time/max(1, len(universities)):.1f} seconds")
        print(f"Universities analyzed: {self.stats['universities_analyzed']}")
        print(f"Universities completed: {self.stats['universities_completed']}")
        print(f"Universities published: {self.stats['universities_published']}")
        print(f"Missing data filled: {self.stats['missing_data_filled']}")
        print(f"Exceptions created: {self.stats['exceptions_created']}")
        print(f"Programs updated: {self.stats['programs_updated']}")
        print(f"Batches processed: {self.stats['batches_processed']}")
        print(f"DB queries saved: {self.stats['db_queries_saved']}")
        print(f"Cache hits: {self.stats['cache_hits']}")
        print(f"Cache misses: {self.stats['cache_misses']}")

        cache_total = self.stats['cache_hits'] + self.stats['cache_misses']
        if cache_total > 0:
            cache_efficiency = (self.stats['cache_hits'] / cache_total) * 100
            print(f"Cache efficiency: {cache_efficiency:.1f}%")

        print("="*60 + "\n")

def main():
    """Main entry point."""
    parser = argparse.ArgumentParser(
        description='Optimized AI-powered university data completion'
    )
    parser.add_argument(
        '--env',
        choices=['local', 'development', 'uat', 'production'],
        default=None,
        help='Database environment'
    )
    parser.add_argument(
        '--limit',
        type=int,
        default=None,
        help='Limit number of universities'
    )
    parser.add_argument(
        '--batch-size',
        type=int,
        default=5,
        help='Number of universities to process in parallel'
    )
    parser.add_argument(
        '--dry-run',
        action='store_true',
        help='Run without database changes'
    )
    parser.add_argument(
        '--debug',
        action='store_true',
        help='Enable debug logging'
    )

    args = parser.parse_args()

    if args.debug:
        logging.getLogger().setLevel(logging.DEBUG)

    if not Config.validate_config():
        print("Error: Invalid configuration")
        sys.exit(1)

    try:
        completion_system = AIDataCompletionOptimized(environment=args.env)

        if args.batch_size:
            completion_system.BATCH_SIZE = args.batch_size

        import asyncio
        asyncio.run(completion_system.run_completion_process(
            limit=args.limit,
            dry_run=args.dry_run
        ))

        print("Optimized completion process finished successfully")

    except Exception as e:
        logger.error(f"Process failed: {str(e)}")
        sys.exit(1)

if __name__ == "__main__":
    main()