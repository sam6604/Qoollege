#!/usr/bin/env python3
"""
AI-Powered University Data Completion System

This script analyzes unpublished universities for missing essential data,
uses Gemini AI with Google Search to find and fill missing information,
handles exceptions when data isn't available, and publishes completed universities.
"""

import argparse
import logging
import sys
import time
import json
import os
from datetime import datetime
from pathlib import Path
from typing import Dict, List, Any, Optional, Tuple
from dataclasses import dataclass

# Add parent directories to path to import app modules
sys.path.append(str(Path(__file__).parent.parent.parent))
sys.path.append(str(Path(__file__).parent.parent))

from sqlmodel import Session, select, and_, or_, create_engine
from google import genai
from google.genai import types
from pydantic import BaseModel
from config import Config

# Import models after path is set
from app.models.university import University, UniversityExtraData, Program
from app.models.pricing_rules import PricingRule
from app.models.user import User

# Setup logging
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

class AcademicDataResponse(BaseModel):
    """Structured response for academic data from Gemini."""
    class Config:
        extra = "forbid"  # Forbid additional properties
    
    sat_min: Optional[int] = None
    act_min: Optional[int] = None
    cgpa_min: Optional[float] = None
    sat_min_status: Optional[str] = None  # "available" | "not_published" | "not_applicable"
    act_min_status: Optional[str] = None  # "available" | "not_published" | "not_applicable"  
    cgpa_min_status: Optional[str] = None  # "available" | "not_published" | "not_applicable"

class ProgramCreditsResponse(BaseModel):
    """Structured response for program credits data."""
    program_id: str
    program_title: str
    credits: Optional[float] = None
    credits_availability: str  # "available" | "not_published" | "variable"

class PricingSystemResponse(BaseModel):
    """Structured response for pricing system analysis."""
    class Config:
        extra = "forbid"  # Forbid additional properties
        
    system_type: str  # "per_credit" | "annual_fees" | "mixed" | "not_available"
    annual_fees_amount: Optional[float] = None
    supports_per_credit: bool = False
    details: str = ""

class AIDataCompletion:
    # Required fields for university validation
    UNIVERSITY_REQUIRED_FIELDS = {
        'sat_min': 'number',
        'act_min': 'number', 
        'cgpa_min': 'number',
    }
    
    # Program validation threshold (from validator.py)
    PROGRAM_VALIDITY_THRESHOLD = 0.90
    
    def __init__(self, environment: str = None):
        """
        Initialize the AI data completion system.
        
        Args:
            environment: Optional environment override ('local', 'development', 'uat', 'production')
        """
        # Gemini client setup
        if not Config.GEMINI_API_KEY:
            raise ValueError("GEMINI_API_KEY not found in configuration")
            
        self.gemini_client = genai.Client(api_key=Config.GEMINI_API_KEY)
        self.gemini_model = "gemini-2.5-pro"
        
        # Database engine - use specified environment or default
        self.environment = environment
        self.db_url = Config.get_database_url(environment)
        print(f"Using environment: {environment or Config.ENVIRONMENT}")
        print(f"Using database URL: {self.db_url}")
        self.engine = create_engine(self.db_url)
        
        # Cache directory setup
        self.cache_dir = Path(__file__).parent / "cache"
        self.cache_dir.mkdir(exist_ok=True)
        
        # Statistics tracking
        self.stats = {
            'universities_analyzed': 0,
            'universities_completed': 0,
            'universities_published': 0,
            'missing_data_filled': 0,
            'exceptions_created': 0,
            'programs_updated': 0,
            'cache_hits': 0,
            'cache_misses': 0
        }

    def _get_cache_filename(self, university_id: str, cache_type: str, step: int) -> Path:
        """
        Generate cache filename for university data.
        
        Args:
            university_id: University UUID
            cache_type: Type of cache ('academic', 'programs', 'pricing')  
            step: Step number (1 for raw data, 2 for structured data)
            
        Returns:
            Path to cache file
        """
        filename = f"{university_id}_{cache_type}_step{step}.json"
        return self.cache_dir / filename
    
    def _save_cache(self, university_id: str, cache_type: str, step: int, data: Any) -> bool:
        """
        Save response data to cache file.
        
        Args:
            university_id: University UUID
            cache_type: Type of cache ('academic', 'programs', 'pricing')
            step: Step number (1 for raw data, 2 for structured data)
            data: Data to cache (string for step 1, dict/list for step 2)
            
        Returns:
            True if saved successfully, False otherwise
        """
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
                
            logger.debug(f"💾 Cached {cache_type} step {step} data for university {university_id}")
            return True
            
        except Exception as e:
            logger.error(f"Failed to save cache for {university_id} {cache_type} step {step}: {str(e)}")
            return False
    
    def _load_cache(self, university_id: str, cache_type: str, step: int) -> Optional[Any]:
        """
        Load response data from cache file.
        
        Args:
            university_id: University UUID
            cache_type: Type of cache ('academic', 'programs', 'pricing')
            step: Step number (1 for raw data, 2 for structured data)
            
        Returns:
            Cached data if exists, None otherwise
        """
        try:
            cache_file = self._get_cache_filename(university_id, cache_type, step)
            
            if not cache_file.exists():
                return None
                
            with open(cache_file, 'r', encoding='utf-8') as f:
                cache_data = json.load(f)
            
            # Validate cache structure
            if not all(key in cache_data for key in ['timestamp', 'university_id', 'cache_type', 'step', 'data']):
                logger.warning(f"Invalid cache structure in {cache_file}")
                return None
                
            # Validate cache matches request
            if (cache_data['university_id'] != university_id or 
                cache_data['cache_type'] != cache_type or 
                cache_data['step'] != step):
                logger.warning(f"Cache mismatch in {cache_file}")
                return None
            
            cache_timestamp = cache_data.get('timestamp', 'Unknown')
            logger.info(f"📂 CACHE HIT: Found cached {cache_type} step {step} data for university {university_id} (saved: {cache_timestamp})")
            if cache_type == 'programs' and step == 2 and isinstance(cache_data['data'], list):
                logger.info(f"   📋 Cache contains {len(cache_data['data'])} programs with credit data")
            self.stats['cache_hits'] += 1
            return cache_data['data']
            
        except Exception as e:
            logger.error(f"Failed to load cache for {university_id} {cache_type} step {step}: {str(e)}")
            return None
    
    def _cache_exists(self, university_id: str, cache_type: str) -> Tuple[bool, bool]:
        """
        Check if both step 1 and step 2 cache exist for given university and cache type.
        
        Args:
            university_id: University UUID  
            cache_type: Type of cache ('academic', 'programs', 'pricing')
            
        Returns:
            Tuple of (step1_exists, step2_exists)
        """
        step1_exists = self._get_cache_filename(university_id, cache_type, 1).exists()
        step2_exists = self._get_cache_filename(university_id, cache_type, 2).exists()
        return step1_exists, step2_exists

    def get_unpublished_universities(self) -> List[Dict]:
        """
        Fetch all unpublished universities from database.
        
        Returns:
            List of university records
        """
        universities = []
        try:
            with Session(self.engine) as session:
                # Use SQLModel query syntax
                query = select(University).where(
                    (University.status.is_(None)) | (University.status != 'PUBLISHED')
                ).order_by(University.state, University.name)
                
                results = session.exec(query).all()
                universities = [
                    {
                        'id': str(uni.id),
                        's_card_id': uni.s_card_id,
                        'name': uni.name,
                        'state': uni.state,
                        'sat_optional': uni.sat_optional,
                        'sat_min': uni.sat_min,
                        'sat_avg': uni.sat_avg,
                        'sat_perc25': uni.sat_perc25,
                        'sat_perc50': uni.sat_perc50,
                        'sat_perc75': uni.sat_perc75,
                        'act_min': uni.act_min,
                        'act_avg': uni.act_avg,
                        'act_perc25': uni.act_perc25,
                        'act_perc50': uni.act_perc50,
                        'act_perc75': uni.act_perc75,
                        'cgpa_min': uni.cgpa_min,
                        'cgpa_avg': uni.cgpa_avg,
                        'created_at': uni.created_at,
                        'updated_at': uni.updated_at
                    }
                    for uni in results
                ]
                
            logger.info(f"Found {len(universities)} unpublished universities")
            return universities
            
        except Exception as e:
            logger.error(f"Failed to fetch unpublished universities: {str(e)}")
            return []

    def analyze_university_completeness(self, university: Dict) -> UniversityAnalysis:
        """
        Analyze what data is missing for a university.
        
        Args:
            university: University record from database
            
        Returns:
            UniversityAnalysis with missing fields and completion status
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
        
        # Check program validity ratio
        program_stats = self._get_program_statistics(university_id)
        programs_count = program_stats['total_count']
        valid_programs_count = program_stats['valid_count']
        program_validity_ratio = valid_programs_count / programs_count if programs_count > 0 else 0
        
        # Check pricing rules count
        pricing_rules_count = self._get_pricing_rules_count(university_id)
        
        # Determine if ready for processing
        is_ready_for_processing = (
            len(missing_fields) > 0 or  # Has missing academic data
            program_validity_ratio < self.PROGRAM_VALIDITY_THRESHOLD or  # Programs need work
            pricing_rules_count == 0  # No pricing rules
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

    def _get_program_statistics(self, university_id: str) -> Dict[str, int]:
        """Get program statistics for a university."""
        try:
            with Session(self.engine) as session:
                # Get all programs for this university
                all_programs = session.exec(
                    select(Program).where(Program.university_id == university_id)
                ).all()
                
                total_count = len(all_programs)
                
                # Count valid programs (following validator.py logic)
                valid_count = 0
                for program in all_programs:
                    if (program.title and program.title.strip() != "" and
                        program.level is not None and program.level != 0 and
                        program.credits is not None and program.credits != 0):
                        valid_count += 1
                
                return {
                    'total_count': total_count,
                    'valid_count': valid_count
                }
        except Exception as e:
            logger.error(f"Error getting program stats for {university_id}: {type(e).__name__}: {str(e)}")
            logger.error(f"Exception details: {e.__class__.__module__}.{e.__class__.__name__}")
            return {'total_count': 0, 'valid_count': 0}

    def _get_pricing_rules_count(self, university_id: str) -> int:
        """Get pricing rules count for a university."""
        try:
            with Session(self.engine) as session:
                count = session.exec(
                    select(PricingRule).where(PricingRule.university_id == university_id)
                ).all()
                
                return len(count)
        except Exception as e:
            logger.error(f"Error getting pricing rules count for {university_id}: {type(e).__name__}: {str(e)}")
            logger.error(f"Exception details: {e.__class__.__module__}.{e.__class__.__name__}")
            return 0

    async def _collect_academic_data_step1(self, university: Dict, missing_fields: List[DataGap]) -> Optional[str]:
        """
        Step 1: Use Gemini AI with search tools to collect raw academic data.
        
        Args:
            university: University record
            missing_fields: List of missing academic fields
            
        Returns:
            Raw text data from Gemini search or None if failed
        """
        university_id = university['id']
        university_name = university['name']
        university_url = university.get('school_url', 'N/A')
        
        # Check cache first
        cached_data = self._load_cache(university_id, 'academic', 1)
        if cached_data:
            return cached_data
        
        missing_field_names = [gap.field for gap in missing_fields]
        
        prompt = f"""
        University: {university_name}
        Website: {university_url}
        
        I need to find the following missing academic admission requirements for this university:
        {', '.join(missing_field_names)}
        
        Please search for the most current admission requirements and provide detailed information about:
        1. SAT minimum score requirements
        2. ACT minimum score requirements
        3. GPA/CGPA minimum requirements
        
        IMPORTANT: For each field, determine the data availability status:
        - "available": The university publishes this requirement and you found the specific value
        - "not_published": The university exists but does NOT publish this specific requirement publicly
        - "not_applicable": This requirement doesn't apply (e.g., test-optional schools for SAT/ACT)
        
        NOTE: If a university doesn't publish minimum requirements (common for many schools), 
        this is VALID and should be marked as "not_published". This is NOT a failure - many 
        universities use holistic admissions without published minimums.
        
        Search thoroughly on the university's official website, admission pages, and academic catalogs.
        If you cannot find published minimums after thorough search, mark as "not_published".
        Please provide all findings in a comprehensive text format.
        """
        
        try:
            contents = [
                types.Content(
                    role="user",
                    parts=[types.Part.from_text(text=prompt)],
                ),
            ]

            tools = [
                types.Tool(url_context=types.UrlContext()),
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

            # Save to cache
            self._save_cache(university_id, 'academic', 1, response.text)
            self.stats['cache_misses'] += 1
            
            logger.info(f"Successfully collected raw academic data for {university_name}")
            return response.text

        except Exception as e:
            self.stats['cache_misses'] += 1
            logger.error(f"Failed to collect raw academic data for {university_name}: {str(e)}")
            return None

    async def _process_academic_data_step2(self, university_id: str, university_name: str, raw_data: str, missing_fields: List[DataGap]) -> Optional[AcademicDataResponse]:
        """
        Step 2: Process raw collected data into structured JSON format.
        
        Args:
            university_id: University ID for caching
            university_name: Name of the university
            raw_data: Raw text data from step 1
            missing_fields: List of missing academic fields
            
        Returns:
            AcademicDataResponse with structured data or None if failed
        """
        # Check cache first
        cached_data = self._load_cache(university_id, 'academic', 2)
        if cached_data:
            return AcademicDataResponse(**cached_data)
        
        missing_field_names = [gap.field for gap in missing_fields]
        
        prompt = f"""
        Based on the following collected data about {university_name}, extract and structure the academic admission requirements.
        
        Raw collected data:
        {raw_data}
        
        I need you to extract the following specific fields: {', '.join(missing_field_names)}
        
        For each field, provide:
        1. The numeric value if available (or null if not)
        2. The data availability status - MUST be one of these three:
           - "available": Found and published by the university
           - "not_published": University doesn't publish this requirement (VALID for auto-publish)
           - "not_applicable": Requirement doesn't apply (e.g., test-optional)
        
        IMPORTANT: "not_published" is a VALID status that allows auto-publishing. Many universities
        don't publish minimum requirements and use holistic admissions. This is normal and acceptable.
        
        Format the response as a JSON object with:
        - sat_min (integer) - minimum SAT score required or null
        - act_min (integer) - minimum ACT score required or null
        - cgpa_min (float) - minimum GPA/CGPA required or null
        - sat_min_status (string) - "available", "not_published", or "not_applicable"
        - act_min_status (string) - "available", "not_published", or "not_applicable"  
        - cgpa_min_status (string) - "available", "not_published", or "not_applicable"
        
        If a university doesn't publish minimums, set value to null and status to "not_published".
        This allows the university to be auto-published with appropriate exceptions noted.
        """
        
        try:
            # Create a simplified schema using Gemini API format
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

            # Parse the response
            academic_data = AcademicDataResponse.model_validate_json(response.text)
            
            # Save to cache
            self._save_cache(university_id, 'academic', 2, academic_data.model_dump())
            self.stats['cache_misses'] += 1
            
            logger.info(f"Successfully processed academic data for {university_name}")
            return academic_data

        except Exception as e:
            self.stats['cache_misses'] += 1
            logger.error(f"Failed to process academic data for {university_name}: {str(e)}")
            return None

    async def collect_missing_academic_data(self, university: Dict, missing_fields: List[DataGap]) -> Optional[AcademicDataResponse]:
        """
        Two-step process to collect missing academic data for a university.
        
        Args:
            university: University record
            missing_fields: List of missing academic fields
            
        Returns:
            AcademicDataResponse with found data and availability status
        """
        university_id = university['id']
        university_name = university['name']
        
        # Step 1: Collect raw data with search tools
        raw_data = await self._collect_academic_data_step1(university, missing_fields)
        if not raw_data:
            return None
        
        # Step 2: Process raw data into structured format
        structured_data = await self._process_academic_data_step2(university_id, university_name, raw_data, missing_fields)
        return structured_data

    async def _collect_program_credits_step1(self, university_id: str, university_name: str, programs_to_update: List[Dict]) -> Optional[str]:
        """
        Step 1: Use Gemini AI with search tools to collect raw program credits data.
        
        Args:
            university_id: University ID for caching
            university_name: University name
            programs_to_update: List of programs needing credit information
            
        Returns:
            Raw text data about program credits or None if failed
        """
        # Check cache first
        cached_data = self._load_cache(university_id, 'programs', 1)
        if cached_data:
            return cached_data
            
        program_list = "\n".join([
            f"- {prog['title']} (Level: {prog.get('level', 'Unknown')})"
            for prog in programs_to_update
        ])
        
        prompt = f"""
        University: {university_name}
        
        I need to find the credit hour requirements for these specific programs:
        {program_list}
        
        Please search thoroughly on the university's official website for each program's credit requirements.
        Look for information about:
        - Total credit hours needed to complete each program
        - Course catalog descriptions
        - Academic program pages
        - Degree requirements
        
        For each program, provide detailed information about the credit requirements you find.
        
        IMPORTANT: If a university doesn't publish credit requirements for certain programs,
        this is VALID and should be noted as "not_published". This is common and allows 
        the university to still be auto-published with appropriate exceptions.
        
        Search the university's academic catalog, program pages, and official documentation.
        """
        
        try:
            contents = [
                types.Content(
                    role="user",
                    parts=[types.Part.from_text(text=prompt)],
                ),
            ]

            tools = [
                types.Tool(url_context=types.UrlContext()),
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

            # Save to cache
            self._save_cache(university_id, 'programs', 1, response.text)
            self.stats['cache_misses'] += 1
            
            logger.info(f"Successfully collected raw program credits data for {university_name}")
            return response.text

        except Exception as e:
            self.stats['cache_misses'] += 1
            logger.error(f"Failed to collect raw program credits data for {university_name}: {str(e)}")
            return None

    async def _process_program_credits_step2(self, university_id: str, university_name: str, raw_data: str, programs_to_update: List[Dict]) -> List[Dict]:
        """
        Step 2: Process raw program credits data into structured format.
        
        Args:
            university_id: University ID for caching
            university_name: University name  
            raw_data: Raw text data from step 1
            programs_to_update: List of programs needing credit information
            
        Returns:
            List of structured program credit data
        """
        # Check cache first
        cached_data = self._load_cache(university_id, 'programs', 2)
        if cached_data:
            return cached_data
            
        program_list = "\n".join([
            f"ID: {prog['id']} - {prog['title']} (Level: {prog.get('level', 'Unknown')})"
            for prog in programs_to_update
        ])
        
        prompt = f"""
        Based on the following collected data about {university_name}, extract credit requirements for each program.
        
        Raw collected data:
        {raw_data}
        
        Programs to extract credits for:
        {program_list}
        
        Please analyze this data and create a JSON response with an array of objects, each containing:
        - program_id: The ID from the program list above
        - program_title: The program title
        - credits: The number of credit hours required (number) or null if not found
        - availability_status: "available", "not_published", or "variable"
        
        Format as a JSON object with a "programs" array.
        Only include programs for which you found information.
        """
        
        try:
            # Create simplified schema for program credits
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

            # Parse the JSON response
            import json
            result_data = json.loads(response.text)
            program_credits = result_data.get("programs", [])
            
            # Save to cache
            self._save_cache(university_id, 'programs', 2, program_credits)
            self.stats['cache_misses'] += 1
            
            logger.info(f"🔍 Successfully processed program credits for {university_name}: found {len(program_credits)} programs with credit info")
            for i, prog in enumerate(program_credits, 1):
                credits_value = prog.get('credits')
                credits_display = 'None' if credits_value is None else credits_value
                status = prog.get('availability_status', 'N/A')
                
                # Add emoji based on status and credits
                if credits_value is not None and status == 'available':
                    emoji = "✅"
                elif status in ['not_published', 'variable']:
                    emoji = "📋"
                else:
                    emoji = "❓"
                    
                logger.info(f"   {emoji} {i}. ID: {prog.get('program_id', 'N/A')} | Title: '{prog.get('program_title', 'N/A')}' | Credits: {credits_display} | Status: {status}")
            
            return program_credits

        except Exception as e:
            self.stats['cache_misses'] += 1
            logger.error(f"Failed to process program credits data for {university_name}: {str(e)}")
            return []

    async def collect_program_credits(self, university_id: str, university_name: str) -> List[Dict]:
        """
        Two-step process to collect missing program credits data.
        
        Args:
            university_id: University ID
            university_name: University name
            
        Returns:
            List of structured program credit data
        """
        # Get programs with missing credits using SQLModel
        programs_to_update = []
        try:
            with Session(self.engine) as session:
                # Query programs with missing or zero credits
                programs = session.exec(
                    select(Program).where(
                        and_(
                            Program.university_id == university_id,
                            or_(
                                Program.credits.is_(None),
                                Program.credits == 0
                            )
                        )
                    )
                ).all()
                
                programs_to_update = [
                    {
                        'id': str(program.id),
                        'title': program.title,
                        'level': program.level,
                        'cip_code': program.cip_code,
                        'credits': program.credits,
                        'duration': program.duration
                    }
                    for program in programs
                ]
                
        except Exception as e:
            logger.error(f"Error fetching programs for {university_name}: {type(e).__name__}: {str(e)}")
            logger.error(f"Exception details: {e.__class__.__module__}.{e.__class__.__name__}")
            return []
        
        if not programs_to_update:
            logger.info(f"No programs need credit updates for {university_name}")
            return []
        
        logger.info(f"📊 Found {len(programs_to_update)} programs needing credit information:")
        for i, prog in enumerate(programs_to_update, 1):
            credits_value = prog.get('credits')
            credits_display = 'None' if credits_value is None else (0 if credits_value == 0 else credits_value)
            duration_display = f" | Duration: {prog.get('duration', 'N/A')}" if prog.get('duration') else ""
            cip_display = f" | CIP: {prog.get('cip_code', 'N/A')}" if prog.get('cip_code') else ""
            logger.info(f"   {i}. ID: {prog['id']} | Title: '{prog['title']}' | Level: {prog.get('level', 'N/A')} | Credits: {credits_display}{duration_display}{cip_display}")
        logger.info("-" * 60)
        
        # Step 1: Collect raw data with search tools
        raw_data = await self._collect_program_credits_step1(university_id, university_name, programs_to_update)
        if not raw_data:
            return []
        
        # Step 2: Process raw data into structured format
        structured_data = await self._process_program_credits_step2(university_id, university_name, raw_data, programs_to_update)
        return structured_data

    def update_program_credits(self, university_id: str, program_credits: List[Dict]) -> int:
        """
        Update program credits in database based on collected data.
        
        Args:
            university_id: University ID
            program_credits: List of program credit data from Gemini
            
        Returns:
            Number of programs successfully updated
        """
        updated_count = 0
        exceptions_count = 0
        
        logger.info(f"💾 Starting database updates for {len(program_credits)} programs:")
        
        try:
            with Session(self.engine) as session:
                for i, credit_info in enumerate(program_credits, 1):
                    program_id = credit_info.get('program_id')
                    program_title = credit_info.get('program_title', 'Unknown')
                    credits = credit_info.get('credits')
                    availability_status = credit_info.get('availability_status', 'unknown')
                    
                    logger.info(f"   Processing {i}/{len(program_credits)}: ID={program_id}, Title='{program_title}', Credits={credits}, Status={availability_status}")
                    
                    if not program_id:
                        logger.warning(f"   ⚠️ SKIPPED: Missing program_id for '{program_title}'")
                        continue
                    
                    # Get the program record
                    program = session.exec(
                        select(Program).where(Program.id == program_id)
                    ).first()
                    
                    if not program:
                        logger.warning(f"   ⚠️ SKIPPED: Program {program_id} not found in database")
                        continue
                    
                    logger.info(f"   📝 Found program in DB: '{program.title}' (Current credits: {program.credits})")
                    
                    # Only update if we have actual credit data
                    if credits is not None and availability_status == "available":
                        old_credits = program.credits
                        program.credits = credits
                        session.add(program)
                        updated_count += 1
                        logger.info(f"   ✅ UPDATED: '{program.title}' credits: {old_credits} → {credits}")
                    elif availability_status in ["not_published", "variable"]:
                        # Store exception in extra_data for programs without published credits
                        exception_key = f"program_{program_id}_credits_exception"
                        self._add_or_update_extra_data(
                            session, university_id,
                            exception_key, 
                            availability_status
                        )
                        exceptions_count += 1
                        logger.info(f"   📋 EXCEPTION: Created '{exception_key}' = '{availability_status}' for '{program.title}'")
                    else:
                        logger.info(f"   ➖ NO ACTION: No actionable credit data for '{program.title}'")
                
                # Commit all changes
                session.commit()
                logger.info(f"💾 DATABASE COMMIT SUCCESSFUL:")
                logger.info(f"   ✅ Programs updated with credits: {updated_count}")
                logger.info(f"   📋 Exceptions created: {exceptions_count}")
                logger.info(f"   📊 Total processed: {len(program_credits)}")
                logger.info("-" * 60)
                
                # Verify updates were saved by re-querying
                if updated_count > 0:
                    logger.info(f"🔍 VERIFICATION - Re-checking updated programs in database:")
                    verified_count = 0
                    for credit_info in program_credits:
                        if credit_info.get('credits') is not None and credit_info.get('availability_status') == "available":
                            program_id = credit_info.get('program_id')
                            expected_credits = credit_info.get('credits')
                            program = session.exec(
                                select(Program).where(Program.id == program_id)
                            ).first()
                            if program:
                                verified_count += 1
                                if program.credits == expected_credits:
                                    logger.info(f"   ✓ VERIFIED: '{program.title}' has {program.credits} credits in DB (matches expected {expected_credits})")
                                else:
                                    logger.warning(f"   ⚠️ MISMATCH: '{program.title}' has {program.credits} credits in DB (expected {expected_credits})")
                    logger.info(f"   📊 Verified {verified_count} programs successfully updated in database")
                    logger.info("-" * 60)
                
                return updated_count
                
        except Exception as e:
            logger.error(f"Failed to update program credits: {type(e).__name__}: {str(e)}")
            logger.error(f"Exception details: {e.__class__.__module__}.{e.__class__.__name__}")
            return 0

    async def _collect_pricing_data_step1(self, university: Dict) -> Optional[str]:
        """
        Step 1: Use Gemini AI with search tools to collect raw pricing data.
        
        Args:
            university: University record
            
        Returns:
            Raw text data about pricing system or None if failed
        """
        university_id = university['id']
        university_name = university['name']
        university_url = university.get('school_url', 'N/A')
        
        # Check cache first
        cached_data = self._load_cache(university_id, 'pricing', 1)
        if cached_data:
            return cached_data
        
        prompt = f"""
        University: {university_name}
        Website: {university_url}
        
        I need to analyze this university's tuition and fee structure. Please search thoroughly for:
        
        1. How does the university charge tuition?
           - Per credit hour pricing
           - Fixed annual/semester tuition
           - Mixed systems for different programs
        
        2. Specific pricing information:
           - Credit hour rates (in-state, out-of-state)
           - Annual tuition amounts
           - Different pricing for undergraduate vs graduate programs
        
        3. Any special pricing structures or exceptions
        
        Search thoroughly on the university's tuition pages, financial aid information, 
        academic catalogs, and business office websites. Provide comprehensive details 
        about their pricing structure.
        """
        
        try:
            contents = [
                types.Content(
                    role="user",
                    parts=[types.Part.from_text(text=prompt)],
                ),
            ]

            tools = [
                types.Tool(url_context=types.UrlContext()),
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

            # Save to cache
            self._save_cache(university_id, 'pricing', 1, response.text)
            self.stats['cache_misses'] += 1
            
            logger.info(f"Successfully collected raw pricing data for {university_name}")
            return response.text

        except Exception as e:
            self.stats['cache_misses'] += 1
            logger.error(f"Failed to collect raw pricing data for {university_name}: {str(e)}")
            return None

    async def _process_pricing_data_step2(self, university_id: str, university_name: str, raw_data: str) -> Optional[PricingSystemResponse]:
        """
        Step 2: Process raw pricing data into structured format.
        
        Args:
            university_id: University ID for caching
            university_name: Name of the university
            raw_data: Raw text data from step 1
            
        Returns:
            PricingSystemResponse with structured analysis
        """
        # Check cache first
        cached_data = self._load_cache(university_id, 'pricing', 2)
        if cached_data:
            return PricingSystemResponse(**cached_data)
        prompt = f"""
        Based on the following collected data about {university_name}, analyze and categorize their pricing system.
        
        Raw collected data:
        {raw_data}
        
        Please analyze this data and provide a structured response with:
        
        1. system_type: Must be one of:
           - "per_credit": University primarily charges per credit hour
           - "annual_fees": University uses fixed annual/semester tuition
           - "mixed": University uses both systems for different programs
           - "not_available": Pricing information not found or unclear
        
        2. annual_fees_amount: If annual fees system, what is the typical amount? (null if not applicable)
        
        3. supports_per_credit: Boolean - does the university offer any per-credit pricing options?
        
        4. details: Brief summary of the pricing structure findings
        
        Format as JSON with these exact field names.
        """
        
        try:
            # Create a simplified schema using Gemini API format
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
            
            # Save to cache
            self._save_cache(university_id, 'pricing', 2, pricing_data.model_dump())
            self.stats['cache_misses'] += 1
            
            logger.info(f"Successfully processed pricing data for {university_name}")
            return pricing_data

        except Exception as e:
            self.stats['cache_misses'] += 1
            logger.error(f"Failed to process pricing data for {university_name}: {str(e)}")
            return None

    async def analyze_pricing_system(self, university: Dict) -> Optional[PricingSystemResponse]:
        """
        Two-step process to analyze university's pricing system.
        
        Args:
            university: University record
            
        Returns:
            PricingSystemResponse with pricing system analysis
        """
        university_id = university['id']
        university_name = university['name']
        
        # Step 1: Collect raw pricing data with search tools
        raw_data = await self._collect_pricing_data_step1(university)
        if not raw_data:
            return None
        
        # Step 2: Process raw data into structured format
        structured_data = await self._process_pricing_data_step2(university_id, university_name, raw_data)
        return structured_data

    def update_university_data(self, university_id: str, academic_data: AcademicDataResponse):
        """
        Update university data in database and create exceptions in extra_data.
        
        Args:
            university_id: University ID
            academic_data: Academic data response from Gemini
        """
        try:
            with Session(self.engine) as session:
                # Get the university record
                university = session.exec(
                    select(University).where(University.id == university_id)
                ).first()
                
                if not university:
                    logger.error(f"University {university_id} not found")
                    return
                
                # Update available academic data
                for field_name in self.UNIVERSITY_REQUIRED_FIELDS.keys():
                    value = getattr(academic_data, field_name, None)
                    availability = getattr(academic_data, f"{field_name}_status", "not_checked")
                    
                    if value is not None and availability == "available":
                        # Update the field on the university object
                        setattr(university, field_name, value)
                        self.stats['missing_data_filled'] += 1
                        logger.info(f"Updated {field_name} = {value} for university {university_id}")
                    elif availability in ["not_published", "not_applicable"]:
                        # Create exception in extra_data
                        self._add_or_update_extra_data(
                            session, university_id, 
                            f"{field_name}_exception", 
                            availability
                        )
                        self.stats['exceptions_created'] += 1
                        logger.info(f"Created exception {field_name}_exception = {availability} for university {university_id}")
                
                session.add(university)
                session.commit()
                logger.info(f"Updated academic data for university {university_id}")
                
        except Exception as e:
            logger.error(f"Failed to update university {university_id}: {type(e).__name__}: {str(e)}")
            logger.error(f"Exception details: {e.__class__.__module__}.{e.__class__.__name__}")
            
            # Try to provide more context
            try:
                logger.error(f"Failed while updating academic data for university {university_id}")
                logger.error(f"Academic data received: {academic_data}")
            except:
                pass

    def _add_or_update_extra_data(self, session: Session, university_id: str, key: str, value: str):
        """Add or update extra data for a university."""
        # Check if key already exists
        existing = session.exec(
            select(UniversityExtraData).where(
                and_(
                    UniversityExtraData.university_id == university_id,
                    UniversityExtraData.key == key
                )
            )
        ).first()
        
        if existing:
            existing.value = value
            existing.updated_at = datetime.now()
        else:
            extra_data = UniversityExtraData(
                university_id=university_id,
                key=key,
                value=value
            )
            session.add(extra_data)

    def validate_completed_university(self, university_id: str) -> bool:
        """
        Validate if a university is now ready for publishing after data completion.
        
        Args:
            university_id: University ID to validate
            
        Returns:
            True if ready for publishing, False otherwise
        """
        try:
            with Session(self.engine) as session:
                # Get updated university data
                university = session.exec(
                    select(University).where(University.id == university_id)
                ).first()
                
                if not university:
                    return False
                
                # Check required fields or exceptions
                # IMPORTANT: Universities can be published with exceptions for unpublished data
                # This is valid - many universities don't publish minimum requirements
                for field_name in self.UNIVERSITY_REQUIRED_FIELDS.keys():
                    value = getattr(university, field_name, None)
                    
                    # Check if field has value
                    has_value = value is not None and value != 0
                    
                    # Check if there's an exception (not_published, not_applicable, test_optional)
                    exception_entry = session.exec(
                        select(UniversityExtraData).where(
                            and_(
                                UniversityExtraData.university_id == university_id,
                                UniversityExtraData.key == f"{field_name}_exception"
                            )
                        )
                    ).first()
                    has_exception = exception_entry is not None
                    
                    # Must have either value or exception - both are valid for publishing
                    if not (has_value or has_exception):
                        logger.debug(f"Field {field_name} has no value and no exception - not ready for publishing")
                        return False
                    elif has_exception:
                        logger.debug(f"Field {field_name} validated via exception: {exception_entry.value}")
                
                # Check program validity ratio
                program_stats = self._get_program_statistics(university_id)
                if program_stats['total_count'] == 0:
                    return False
                
                program_validity_ratio = program_stats['valid_count'] / program_stats['total_count']
                if program_validity_ratio < self.PROGRAM_VALIDITY_THRESHOLD:
                    return False
                
                # Check for publish blocks due to annual fees or mixed fee structures
                publish_blocked = session.exec(
                    select(UniversityExtraData).where(
                        and_(
                            UniversityExtraData.university_id == university_id,
                            UniversityExtraData.key == "publish_blocked_reason"
                        )
                    )
                ).first()
                
                if publish_blocked:
                    logger.info(f"University {university_id} blocked from publishing: {publish_blocked.value}")
                    return False
                
                # Check pricing rules or annual fees exception
                pricing_rules_count = self._get_pricing_rules_count(university_id)
                has_pricing_exception = session.exec(
                    select(UniversityExtraData).where(
                        and_(
                            UniversityExtraData.university_id == university_id,
                            UniversityExtraData.key == "pricing_system_type"
                        )
                    )
                ).first() is not None
                
                if pricing_rules_count == 0 and not has_pricing_exception:
                    return False
                
                return True
                
        except Exception as e:
            logger.error(f"Error validating university {university_id}: {str(e)}")
            return False

    def publish_university(self, university_id: str) -> bool:
        """
        Publish a completed university.
        
        Args:
            university_id: University ID to publish
            
        Returns:
            True if published successfully, False otherwise
        """
        try:
            with Session(self.engine) as session:
                # Double-check for publish blocks before publishing
                publish_blocked = session.exec(
                    select(UniversityExtraData).where(
                        and_(
                            UniversityExtraData.university_id == university_id,
                            UniversityExtraData.key == "publish_blocked_reason"
                        )
                    )
                ).first()
                
                if publish_blocked:
                    logger.warning(f"Attempted to publish blocked university {university_id}: {publish_blocked.value}")
                    return False
                
                # Get admin user - check through UserRole relationship
                from app.models.user_role import UserRole
                
                # Find a user with admin role
                admin_user_role = session.exec(
                    select(UserRole).where(UserRole.role == 'SUPERUSER')
                ).first()
                
                if not admin_user_role:
                    logger.warning("No admin user role found, trying to find any active user for assignment")
                    # Fallback: get any active user
                    admin_user = session.exec(
                        select(User).where(User.is_active == True)
                    ).first()
                    
                    if not admin_user:
                        logger.error("No active user found for university assignment")
                        return False
                        
                    logger.info(f"Using fallback user {admin_user.email} for university assignment")
                else:
                    # Get the user from the admin role
                    admin_user = session.exec(
                        select(User).where(User.id == admin_user_role.user_id)
                    ).first()
                    
                    if not admin_user:
                        logger.error(f"Admin user {admin_user_role.user_id} not found")
                        return False
                        
                    logger.debug(f"Found admin user {admin_user.email} for university assignment")
                
                # Get the university record
                university = session.exec(
                    select(University).where(University.id == university_id)
                ).first()
                
                if not university:
                    logger.error(f"University {university_id} not found in database")
                    return False
                
                # Store original status for logging
                original_status = university.status
                
                # Update university status
                university.status = 'PUBLISHED'
                university.assigned_to = admin_user.id
                university.updated_at = datetime.now()
                
                session.add(university)
                session.commit()
                
                self.stats['universities_published'] += 1
                logger.info(f"Successfully published university {university.name} (ID: {university_id})")
                logger.info(f"Status changed from '{original_status}' to 'PUBLISHED', assigned to {admin_user.email}")
                return True
                
        except Exception as e:
            logger.error(f"Failed to publish university {university_id}: {type(e).__name__}: {str(e)}")
            logger.error(f"Exception details: {e.__class__.__module__}.{e.__class__.__name__}")
            
            # Try to get more context about the university for debugging
            try:
                with Session(self.engine) as debug_session:
                    university = debug_session.exec(
                        select(University).where(University.id == university_id)
                    ).first()
                    if university:
                        logger.error(f"University context - Name: {university.name}, Current Status: {university.status}")
                    else:
                        logger.error(f"University {university_id} not found during error debugging")
            except Exception as debug_e:
                logger.error(f"Could not fetch university context for debugging: {debug_e}")
                
            return False

    async def process_university(self, university: Dict) -> bool:
        """
        Process a single university through the data completion pipeline.
        
        Args:
            university: University record
            
        Returns:
            True if university was successfully processed and published
        """
        university_id = str(university['id'])
        university_name = university['name']
        
        # Clear demarcation for university processing
        logger.info("="*80)
        logger.info(f"🎯 PROCESSING UNIVERSITY: {university_name}")
        logger.info(f"📍 University ID: {university_id}")
        logger.info(f"📍 State: {university.get('state', 'Unknown')}")
        logger.info("="*80)
        
        # Check if AI processing was already completed BEFORE marking as pending
        with Session(self.engine) as session:
            ai_status_entry = session.exec(
                select(UniversityExtraData).where(
                    and_(
                        UniversityExtraData.university_id == university_id,
                        UniversityExtraData.key == "ai_completion_status"
                    )
                )
            ).first()
            
            if ai_status_entry and ai_status_entry.value == "complete":
                logger.info(f"✅ University {university_name} AI processing already complete - skipping")
                logger.info("-"*80)
                return False
        
        # Mark AI completion as in progress (only if not already complete)
        with Session(self.engine) as session:
            self._add_or_update_extra_data(session, university_id, "ai_completion_status", "pending")
            self._add_or_update_extra_data(session, university_id, "ai_processing_started", datetime.now().isoformat())
            session.commit()
        logger.info(f"🔄 Marked {university_name} as AI processing in progress")
        
        # Analyze completeness
        analysis = self.analyze_university_completeness(university)
        self.stats['universities_analyzed'] += 1
        
        # Check if university is test-optional and create exceptions for SAT/ACT
        if university.get('sat_optional', False):
            logger.info(f"🎯 University {university_name} is test-optional")
            with Session(self.engine) as session:
                # Create exceptions for SAT and ACT since they're optional
                self._add_or_update_extra_data(session, university_id, "sat_min_exception", "test_optional")
                self._add_or_update_extra_data(session, university_id, "act_min_exception", "test_optional")
                session.commit()
            logger.info(f"📝 Created test_optional exceptions for SAT and ACT")
            self.stats['exceptions_created'] += 2
            
            # Remove SAT and ACT from missing fields if they're there
            analysis.missing_fields = [
                field for field in analysis.missing_fields 
                if field.field not in ['sat_min', 'act_min']
            ]
        
        if not analysis.is_ready_for_processing:
            # Still mark as complete since no processing is needed
            with Session(self.engine) as session:
                self._add_or_update_extra_data(session, university_id, "ai_completion_status", "complete")
                self._add_or_update_extra_data(session, university_id, "ai_last_processed", datetime.now().isoformat())
                session.commit()
            logger.info(f"✅ University {university_name} doesn't need processing - marked as complete")
            logger.info("-"*80)
            return False
        
        # Process missing academic data
        if analysis.missing_fields:
            logger.info(f"🔍 STEP 1: Collecting missing academic data")
            logger.info(f"   Missing fields: {[f.field for f in analysis.missing_fields]}")
            academic_data = await self.collect_missing_academic_data(university, analysis.missing_fields)
            
            if academic_data:
                logger.info(f"📝 STEP 1 RESULT: Academic data collected successfully")
                self.update_university_data(university_id, academic_data)
            else:
                logger.warning(f"⚠️ STEP 1 RESULT: Failed to collect academic data")
        
        # Process programs if below threshold
        if analysis.program_validity_ratio < self.PROGRAM_VALIDITY_THRESHOLD:
            logger.info(f"🔍 STEP 2: Collecting program credits")
            logger.info(f"   Current program validity: {analysis.program_validity_ratio:.2f} (need {self.PROGRAM_VALIDITY_THRESHOLD:.2f})")
            logger.info(f"   Programs: {analysis.valid_programs_count}/{analysis.programs_count} valid")
            program_credits = await self.collect_program_credits(university_id, university_name)
            
            # Update program credits in database
            if program_credits:
                updated_count = self.update_program_credits(university_id, program_credits)
                logger.info(f"📝 STEP 2 RESULT: Updated {updated_count} programs with credit information")
                self.stats['programs_updated'] += updated_count
            else:
                logger.warning(f"📝 STEP 2 RESULT: No program credits found to update")
        
        # Process pricing rules if none exist
        if analysis.pricing_rules_count == 0:
            logger.info(f"🔍 STEP 3: Analyzing pricing system")
            logger.info(f"   Current pricing rules: {analysis.pricing_rules_count}")
            pricing_data = await self.analyze_pricing_system(university)
            
            if pricing_data:
                if pricing_data.system_type == "annual_fees":
                    logger.info(f"📝 STEP 3 RESULT: Found annual fees system - BLOCKING PUBLISH")
                    logger.info(f"   System type: {pricing_data.system_type}")
                    logger.info(f"   Annual fees: ${pricing_data.annual_fees_amount}")
                    # Store annual fees information in extra_data as exception
                    with Session(self.engine) as session:
                        self._add_or_update_extra_data(session, university_id, "pricing_system_type", "annual_fees")
                        self._add_or_update_extra_data(session, university_id, "publish_blocked_reason", "annual_tuition_fees")
                        if pricing_data.annual_fees_amount:
                            self._add_or_update_extra_data(session, university_id, "annual_fees_amount", str(pricing_data.annual_fees_amount))
                        session.commit()
                    logger.info(f"💾 Stored annual fees information and publish block in database")
                elif pricing_data.system_type == "mixed":
                    logger.info(f"📝 STEP 3 RESULT: Found mixed fee system - BLOCKING PUBLISH") 
                    logger.info(f"   System type: {pricing_data.system_type}")
                    # Store mixed system information in extra_data as exception
                    with Session(self.engine) as session:
                        self._add_or_update_extra_data(session, university_id, "pricing_system_type", "mixed")
                        self._add_or_update_extra_data(session, university_id, "publish_blocked_reason", "mixed_fee_structure")
                        session.commit()
                    logger.info(f"💾 Stored mixed fee system information and publish block in database")
                else:
                    # Per-credit or other acceptable pricing system
                    with Session(self.engine) as session:
                        self._add_or_update_extra_data(session, university_id, "pricing_system_type", pricing_data.system_type)
                        session.commit()
                    logger.info(f"💾 Stored pricing system type: {pricing_data.system_type}")
            else:
                logger.warning(f"⚠️ STEP 3 RESULT: Could not determine pricing system")
        
        # Validate and publish if ready
        logger.info(f"🔍 STEP 4: Final validation and publishing")
        if self.validate_completed_university(university_id):
            logger.info(f"✅ Validation passed - attempting to publish")
            if self.publish_university(university_id):
                self.stats['universities_completed'] += 1
                # Mark AI completion as complete
                with Session(self.engine) as session:
                    self._add_or_update_extra_data(session, university_id, "ai_completion_status", "complete")
                    self._add_or_update_extra_data(session, university_id, "ai_last_processed", datetime.now().isoformat())
                    session.commit()
                logger.info(f"✅ Marked {university_name} as AI processing complete")
                logger.info(f"🎉 SUCCESS: {university_name} completed and published!")
                logger.info("="*80)
                return True
            else:
                logger.error(f"❌ FAILED: Could not publish {university_name}")
        else:
            logger.warning(f"⚠️ Validation failed - {university_name} not ready for publishing")
        
        # Even if not published, mark as processed
        with Session(self.engine) as session:
            self._add_or_update_extra_data(session, university_id, "ai_completion_status", "complete")
            self._add_or_update_extra_data(session, university_id, "ai_last_processed", datetime.now().isoformat())
            session.commit()
        logger.info(f"✅ Marked {university_name} as AI processing complete (but not published)")
        
        logger.info(f"📝 RESULT: {university_name} processed but not published")
        logger.info("-"*80)
        return False

    async def run_completion_process(self, limit: Optional[int] = None, dry_run: bool = False):
        """
        Run the complete data completion process.
        
        Args:
            limit: Optional limit on number of universities to process
            dry_run: If True, don't make actual database changes
        """
        logger.info("Starting AI-powered university data completion process")
        
        if dry_run:
            logger.info("Running in DRY RUN mode - no database changes will be made")
        
        # Get unpublished universities
        universities = self.get_unpublished_universities()
        
        if limit:
            universities = universities[:limit]
            logger.info(f"Limited processing to {limit} universities")
        
        if not universities:
            logger.info("No unpublished universities found")
            return
        
        # Process each university
        start_time = time.time()
        for i, university in enumerate(universities, 1):
            print(f"\n🏛️  UNIVERSITY {i}/{len(universities)}")
            print("="*100)
            
            if not dry_run:
                try:
                    await self.process_university(university)
                except Exception as e:
                    university_id = str(university['id'])
                    university_name = university['name']
                    logger.error(f"❌ CRITICAL ERROR processing {university_name}: {type(e).__name__}: {str(e)}")
                    
                    # Mark AI processing as failed but keep it pending for retry
                    try:
                        with Session(self.engine) as session:
                            self._add_or_update_extra_data(session, university_id, "ai_completion_status", "pending")
                            self._add_or_update_extra_data(session, university_id, "ai_last_error", datetime.now().isoformat())
                            self._add_or_update_extra_data(session, university_id, "ai_error_message", str(e)[:500])  # Limit error message length
                            session.commit()
                        logger.info(f"⚠️ Marked {university_name} AI processing as pending (due to error)")
                    except Exception as db_error:
                        logger.error(f"Failed to update error status: {db_error}")
                    
                    logger.error("="*80)
            else:
                # In dry run, just analyze
                analysis = self.analyze_university_completeness(university)
                logger.info(f"🧪 DRY RUN - Would process: {analysis.university_name}")
                logger.info(f"   Missing fields: {len(analysis.missing_fields)}")
                logger.info(f"   Program validity: {analysis.program_validity_ratio:.2f}")
                logger.info(f"   Pricing rules: {analysis.pricing_rules_count}")
                logger.info("-"*80)
        
        # Print summary
        total_time = time.time() - start_time
        print("\n" + "="*60)
        print("AI DATA COMPLETION SUMMARY")
        print("="*60)
        print(f"Total time: {total_time:.1f} seconds")
        print(f"Universities analyzed: {self.stats['universities_analyzed']}")
        print(f"Universities completed: {self.stats['universities_completed']}")
        print(f"Universities published: {self.stats['universities_published']}")
        print(f"Missing data fields filled: {self.stats['missing_data_filled']}")
        print(f"Exceptions created: {self.stats['exceptions_created']}")
        print(f"Programs updated: {self.stats['programs_updated']}")
        print(f"Cache hits: {self.stats['cache_hits']}")
        print(f"Cache misses: {self.stats['cache_misses']}")
        cache_efficiency = (self.stats['cache_hits'] / max(1, self.stats['cache_hits'] + self.stats['cache_misses'])) * 100
        print(f"Cache efficiency: {cache_efficiency:.1f}%")
        print("="*60 + "\n")

def main():
    """Main entry point with argument parsing."""
    parser = argparse.ArgumentParser(
        description='AI-powered university data completion system'
    )
    parser.add_argument(
        '--env',
        choices=['local', 'development', 'uat', 'production'],
        default=None,
        help='Database environment to use (default: from .env file)'
    )
    parser.add_argument(
        '--limit',
        type=int,
        default=None,
        help='Limit number of universities to process'
    )
    parser.add_argument(
        '--dry-run',
        action='store_true',
        help='Run without making database changes'
    )
    parser.add_argument(
        '--debug',
        action='store_true',
        help='Enable debug logging'
    )
    
    args = parser.parse_args()
    
    # Set debug logging if requested
    if args.debug:
        logging.getLogger().setLevel(logging.DEBUG)
    
    # Validate configuration
    if not Config.validate_config():
        print("Error: Invalid configuration. Please check your .env file.")
        sys.exit(1)
    
    try:
        # Create completion system with optional environment override
        completion_system = AIDataCompletion(environment=args.env)
        
        # Run the process
        import asyncio
        asyncio.run(completion_system.run_completion_process(
            limit=args.limit,
            dry_run=args.dry_run
        ))
        
        print("Data completion process finished successfully.")
        
    except Exception as e:
        logger.error(f"Data completion process failed: {str(e)}")
        sys.exit(1)

if __name__ == "__main__":
    main()