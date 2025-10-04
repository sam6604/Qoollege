# Phase 2 Enhanced Implementation Plan - Complete Program & Pricing AI System

## Overview

This is a **comprehensive AI-powered system** that processes all invalid programs to:
1. **Classify pricing type** (CREDIT_BASED vs FLAT_FEE) for each program
2. **Fill missing credits** for credit-based programs
3. **Fill missing flat fees** for flat-fee programs
4. **Create appropriate pricing rules** at the university level as fallback
5. **Determine program validity** after AI processing

This is a **complex, multi-AI-call system** that will make multiple intelligent decisions per university.

## Program Level System (Existing)

```python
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
        'designation': 'DOCTORAL',  # Note: DOCTORAL vs DOCTORATE
        'description': 'Doctoral Programs'
    }
}
```

## Architecture Design

### Core Classes

```python
class ProgramPricingProcessor:
    """Separate class to handle complex program pricing logic."""

    def __init__(self, ai_client, db_manager):
        self.ai_client = ai_client
        self.db_manager = db_manager
        self.cache_manager = PricingCacheManager()

    def process_university_programs(self, university_id: str) -> ProgramProcessingResult
    def classify_program_pricing_types(self, programs: List[Program]) -> PricingClassificationResult
    def fill_credit_program_data(self, programs: List[Program]) -> CreditProgramResult
    def fill_flat_fee_program_data(self, programs: List[Program]) -> FlatFeeResult
    def create_fallback_pricing_rules(self, university_id: str, results: ProcessingResults)
```

### Data Models

```python
@dataclass
class InvalidProgram:
    """Represents an invalid program to be processed."""
    program_id: str
    title: str
    level: int
    current_credits: Optional[float]
    current_pricing_type: str  # UNKNOWN, CREDIT_BASED, FLAT_FEE
    current_flat_fee_in_state: Optional[float]
    current_flat_fee_out_of_state: Optional[float]
    designation: str  # derived from level
    invalid_reasons: List[str]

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
    estimated_validity_improvement: float

class PricingClassificationResponse(BaseModel):
    """AI response for pricing type classification."""
    programs: List[ProgramPricingClassification]
    university_pricing_pattern: str  # "mixed", "primarily_credit", "primarily_flat_fee"
    confidence: float
    reasoning: str

class ProgramPricingClassification(BaseModel):
    """Individual program pricing classification."""
    program_title: str
    program_level: int
    pricing_type: str  # "CREDIT_BASED", "FLAT_FEE", "UNKNOWN"
    confidence: float
    reasoning: str

class CreditProgramDataResponse(BaseModel):
    """AI response for credit-based program data."""
    programs: List[CreditProgramData]
    source_urls: List[str] = []
    confidence: float

class CreditProgramData(BaseModel):
    """Credit and cost data for credit-based programs."""
    program_title: str
    program_level: int
    credits: Optional[float] = None
    credits_status: str  # "found", "not_published", "variable"
    cost_per_credit_estimate: Optional[float] = None
    cost_source: str = "ai_estimate"  # "university_website", "ai_estimate", "industry_standard"

class FlatFeeProgramDataResponse(BaseModel):
    """AI response for flat-fee program data."""
    programs: List[FlatFeeProgramData]
    source_urls: List[str] = []
    confidence: float

class FlatFeeProgramData(BaseModel):
    """Flat fee data for flat-fee programs."""
    program_title: str
    program_level: int
    flat_fee_in_state: Optional[float] = None
    flat_fee_out_of_state: Optional[float] = None
    fee_status: str  # "found", "not_published", "same_for_both"
```

## Complete AI Processing Workflow

### Step 1: Program Analysis & Classification

```python
def analyze_invalid_programs(university_id: str) -> ProgramProcessingResult:
    """
    Analyze all invalid programs for a university and determine processing strategy.

    Process:
    1. Get all invalid programs for university
    2. Group by level for efficient processing
    3. Estimate potential validity improvement
    4. Only proceed if improvement would reach >= 90%
    """

    invalid_programs = get_invalid_programs(university_id)
    current_validity = get_current_program_validity(university_id)

    # Quick calculation: if all invalid programs were fixed
    total_programs = get_total_programs(university_id)
    potential_validity = (current_validity + len(invalid_programs)) / total_programs

    if potential_validity < 0.90:
        return "not_worth_processing"

    return classify_and_process_programs(invalid_programs)
```

### Step 2: AI Pricing Type Classification

**This is the first major AI call - classifies ALL invalid programs at once**

```python
def classify_program_pricing_types(programs: List[InvalidProgram]) -> PricingClassificationResult:
    """
    Use AI to classify whether each program uses credit-based or flat-fee pricing.

    Strategy: Single AI call for all programs to maintain context and consistency.
    """

    classification_prompt = f"""
    Analyze the following programs from {university_name} to determine their pricing structure.

    PROGRAMS TO CLASSIFY:

    LEVEL 1 - CERTIFICATE PROGRAMS:
    {format_programs_by_level(programs, level=1)}

    LEVEL 2 - ASSOCIATE DEGREE PROGRAMS:
    {format_programs_by_level(programs, level=2)}

    LEVEL 3 - BACHELOR DEGREE PROGRAMS:
    {format_programs_by_level(programs, level=3)}

    LEVEL 4 - MASTER DEGREE PROGRAMS:
    {format_programs_by_level(programs, level=4)}

    LEVEL 5 - DOCTORAL PROGRAMS:
    {format_programs_by_level(programs, level=5)}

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
    """

    return ai_client.classify_programs(classification_prompt)
```

### Step 3: Credit-Based Program Processing

**Second AI call - processes only CREDIT_BASED programs**

```python
def process_credit_based_programs(programs: List[InvalidProgram]) -> CreditProgramResult:
    """
    For programs classified as CREDIT_BASED, find:
    1. Missing credits (if needed)
    2. Cost per credit (for pricing rules)
    """

    credit_search_prompt = f"""
    Search {university_name} website for credit and pricing information for these CREDIT-BASED programs:

    {format_credit_programs(programs)}

    For each program, find:
    1. TOTAL CREDITS required for completion
    2. COST PER CREDIT HOUR (tuition per credit)
    3. Whether costs differ for in-state vs out-of-state students

    Search for:
    - Academic catalogs
    - Tuition and fees pages
    - Program requirement pages
    - Student handbooks
    - Financial aid information

    Return structured data with credits and cost information.
    """

    return ai_client.search_credit_data(credit_search_prompt)
```

### Step 4: Flat-Fee Program Processing

**Third AI call - processes only FLAT_FEE programs**

```python
def process_flat_fee_programs(programs: List[InvalidProgram]) -> FlatFeeResult:
    """
    For programs classified as FLAT_FEE, find:
    1. Total program cost (flat fee)
    2. In-state vs out-of-state differences
    """

    flat_fee_search_prompt = f"""
    Search {university_name} website for flat fee pricing information for these programs:

    {format_flat_fee_programs(programs)}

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
    """

    return ai_client.search_flat_fee_data(flat_fee_search_prompt)
```

## Database Updates & Pricing Rules Creation

### Update Programs

```python
def apply_program_updates(results: ProgramProcessingResult):
    """
    Apply all program updates based on AI results.
    """

    # Update credit-based programs
    for program_data in results.credit_programs_data:
        if program_data.credits and program_data.credits > 0:
            update_program(
                program_id=program_data.program_id,
                credits=program_data.credits,
                pricing_type='CREDIT_BASED'
            )

    # Update flat-fee programs
    for program_data in results.flat_fee_programs_data:
        if program_data.flat_fee_in_state and program_data.flat_fee_out_of_state:
            update_program(
                program_id=program_data.program_id,
                flat_fee_in_state=program_data.flat_fee_in_state,
                flat_fee_out_of_state=program_data.flat_fee_out_of_state,
                pricing_type='FLAT_FEE'
            )
```

### Create Pricing Rules (Fallback System)

**This is the most complex part - creating university-level pricing rules**

```python
def create_fallback_pricing_rules(university_id: str, results: ProgramProcessingResult):
    """
    Create university-level pricing rules when AI finds cost information
    but programs don't have individual pricing.

    Strategy:
    1. Group cost data by program level (designation)
    2. Create pricing rules for each level that has cost data
    3. Create default pricing rule if multiple levels have same cost
    """

    # Analyze credit-based programs for pricing rules
    credit_costs_by_level = {}
    for program_data in results.credit_programs_data:
        if program_data.cost_per_credit_estimate:
            level = program_data.program_level
            designation = PROGRAM_LEVELS[level]['designation']

            if designation not in credit_costs_by_level:
                credit_costs_by_level[designation] = []
            credit_costs_by_level[designation].append(program_data.cost_per_credit_estimate)

    # Create pricing rules for each level
    for designation, costs in credit_costs_by_level.items():
        avg_cost = sum(costs) / len(costs)

        # Check if pricing rule already exists
        existing_rule = get_pricing_rule(university_id, designation)
        if not existing_rule:
            create_pricing_rule(
                university_id=university_id,
                designation=designation,
                cost_per_credit_in_state=avg_cost,
                cost_per_credit_out_of_state=avg_cost * 1.5  # Common multiplier
            )

    # Analyze flat-fee programs for flat fee pricing rules
    flat_fees_by_level = {}
    for program_data in results.flat_fee_programs_data:
        if program_data.flat_fee_in_state:
            level = program_data.program_level
            designation = PROGRAM_LEVELS[level]['designation']

            if designation not in flat_fees_by_level:
                flat_fees_by_level[designation] = []
            flat_fees_by_level[designation].append({
                'in_state': program_data.flat_fee_in_state,
                'out_of_state': program_data.flat_fee_out_of_state or program_data.flat_fee_in_state
            })

    # Create flat fee pricing rules for each level
    for designation, fees in flat_fees_by_level.items():
        avg_in_state = sum(f['in_state'] for f in fees) / len(fees)
        avg_out_of_state = sum(f['out_of_state'] for f in fees) / len(fees)

        existing_rule = get_flat_fee_pricing_rule(university_id, designation)
        if not existing_rule:
            create_flat_fee_pricing_rule(
                university_id=university_id,
                designation=designation,
                flat_fee_in_state=avg_in_state,
                flat_fee_out_of_state=avg_out_of_state
            )
```

## Integration with Phase 1

### Enhanced Command Interface

```python
# Phase 1 only (existing)
python validate_and_fill.py --all-unpublished

# Phase 1 + Phase 2 (comprehensive)
python validate_and_fill.py --all-unpublished --fill-programs

# Phase 2 only (programs and pricing only)
python validate_and_fill.py --all-unpublished --programs-only

# Advanced options
python validate_and_fill.py --all-unpublished --fill-programs --max-ai-calls 10
python validate_and_fill.py --state CA --fill-programs --dry-run --debug
```

### Combined Processing Flow

```python
def process_university_comprehensive(university_id: str) -> ComprehensiveResult:
    """
    Complete Phase 1 + Phase 2 processing.

    Flow:
    1. Phase 1: Test data analysis and filling
    2. Check if university needs program processing
    3. Phase 2: Program pricing classification and filling
    4. Create pricing rules as needed
    5. Final validation and publishing decision
    """

    # Phase 1: Test data processing
    test_results = process_test_data(university_id)

    # Phase 2: Program processing (only if beneficial)
    program_results = None
    if should_process_programs(university_id):
        program_processor = ProgramPricingProcessor(ai_client, db_manager)
        program_results = program_processor.process_university_programs(university_id)

        # Apply all updates
        apply_program_updates(program_results)
        create_fallback_pricing_rules(university_id, program_results)

    # Final validation and publishing
    final_validation = validate_university_complete(university_id)
    if final_validation.can_be_published:
        publish_university(university_id)

    return ComprehensiveResult(
        test_results=test_results,
        program_results=program_results,
        final_validation=final_validation,
        was_published=final_validation.can_be_published
    )
```

## AI Call Optimization

### Smart Caching Strategy

```python
class PricingCacheManager:
    """Advanced caching for pricing data."""

    def __init__(self):
        self.cache_dir = Path("pricing_cache")
        self.university_cache = {}  # In-memory cache

    def get_cached_classification(self, university_id: str, programs_hash: str):
        """Get cached pricing classification for similar program sets."""

    def get_cached_credit_data(self, university_id: str, programs: List[str]):
        """Get cached credit data for specific programs."""

    def get_cached_flat_fee_data(self, university_id: str, programs: List[str]):
        """Get cached flat fee data for specific programs."""
```

### Batch Processing Strategy

```python
def optimize_ai_calls(programs: List[InvalidProgram]) -> AICallPlan:
    """
    Create an optimized plan for AI calls.

    Strategy:
    1. Single classification call for all programs
    2. Batch credit programs by level for context
    3. Batch flat fee programs by type
    4. Use cached data when available
    """

    return AICallPlan(
        classification_call=ClassificationCall(programs=programs),
        credit_calls=group_credit_programs_for_batching(programs),
        flat_fee_calls=group_flat_fee_programs_for_batching(programs),
        estimated_total_calls=calculate_total_calls(programs)
    )
```

## Expected Processing Statistics

```python
# Complex university processing example:
PHASE 2 COMPREHENSIVE PROCESSING SUMMARY
========================================================
Universities analyzed: 150
Universities needing program processing: 89

PROGRAM PROCESSING:
- Invalid programs analyzed: 2,847
- Programs classified by AI: 2,847
- Credit-based programs: 1,923 (67.5%)
- Flat-fee programs: 924 (32.5%)

PROGRAM DATA FILLING:
- Credits filled: 1,445 programs
- Flat fees filled: 378 programs
- Could not determine: 234 programs

PRICING RULES CREATED:
- Credit-based pricing rules: 267 rules
- Flat-fee pricing rules: 89 rules
- Level-specific rules: 178 rules
- Default rules: 67 rules

FINAL RESULTS:
- Universities reaching 90% validity: +73
- Universities published: 73
- Total AI calls made: 445
- Processing time: 3.2 hours
========================================================
```

## File Structure

```
/scripts/validation/
├── validate_and_fill.py              # Main script (Phase 1)
├── program_pricing_processor.py      # NEW: Phase 2 processor
├── pricing_cache_manager.py          # NEW: Advanced caching
├── pricing_rule_creator.py           # NEW: Rule creation logic
├── phase2_enhanced_plan.md            # This document
├── pricing_cache/                     # AI response cache
│   ├── classifications/
│   ├── credit_data/
│   └── flat_fee_data/
└── ai_cache/                          # Phase 1 cache (existing)
```

## Risk Management

### Complex AI Decision Points

1. **Classification Accuracy**: Programs may be misclassified
   - **Mitigation**: Confidence thresholds, human review for low confidence

2. **Pricing Data Quality**: AI may find outdated or incorrect pricing
   - **Mitigation**: Source validation, cross-reference multiple sources

3. **Rule Creation Logic**: Creating too many or wrong pricing rules
   - **Mitigation**: Conservative rule creation, manual review queues

4. **Performance Impact**: Many AI calls could be expensive/slow
   - **Mitigation**: Aggressive caching, batch processing, rate limiting

### Quality Controls

```python
class QualityController:
    """Ensures quality of AI-driven decisions."""

    def validate_classification_confidence(self, results: PricingClassificationResponse):
        """Only apply classifications with high confidence."""

    def validate_pricing_data_reasonableness(self, pricing_data):
        """Check if pricing data falls within reasonable ranges."""

    def validate_rule_creation_necessity(self, university_id, proposed_rules):
        """Ensure pricing rules are actually needed."""
```

## Implementation Phases

### Phase 2A: Core Infrastructure (2-3 weeks)
- [ ] Create ProgramPricingProcessor class
- [ ] Implement program analysis and classification
- [ ] Design and test AI prompts for pricing classification
- [ ] Create data models and response parsing

### Phase 2B: AI Integration (2-3 weeks)
- [ ] Implement three-step AI processing workflow
- [ ] Build advanced caching system
- [ ] Create pricing rule generation logic
- [ ] Add quality controls and validation

### Phase 2C: Integration & Optimization (2 weeks)
- [ ] Integrate with existing validate_and_fill.py
- [ ] Add command-line options for Phase 2
- [ ] Performance optimization and batch processing
- [ ] Comprehensive testing with real data

### Phase 2D: Production Deployment (1 week)
- [ ] Production configuration and monitoring
- [ ] Cost analysis and budget controls
- [ ] Documentation and team training
- [ ] Gradual rollout with monitoring

This enhanced plan creates a **comprehensive AI-powered university data completion system** that handles the complex reality of university pricing structures while maintaining high data quality and processing efficiency.