# Phase 2 Implementation Plan - Program Credits AI Search

## Overview

Extend the validate_and_fill system to search for and fill missing program credit information using AI. This will help universities reach the 90% program validity threshold required for publishing.

## Current State Analysis

### What Phase 1 Accomplished
- Test data (SAT/ACT/CGPA) AI search and exception handling
- University-level validation and publishing
- Exception storage in `universities_extra_data`
- Two-step AI process (search → extract)

### Phase 2 Scope
- **Target**: Programs missing credit information
- **Goal**: Help universities reach 90% program validity threshold
- **Method**: AI search for program credit requirements
- **Fallback**: Program-level exceptions (not university-level)

## Gap Analysis

### Program Validity Issues
From testing, common program invalidity causes:
1. **Missing Credits**: `credits` field is NULL or 0
2. **Missing Title**: `title` field is empty
3. **Missing Level**: `level` field is 0 or NULL

### Focus Area: Credits Only
Phase 2 will focus **only on missing credits** because:
- Credits can be found via AI search on university websites
- Title/Level are harder to determine programmatically
- Credits have the biggest impact on program validity

## Architecture Design

### Data Models

```python
@dataclass
class ProgramCreditGap:
    """Represents a program missing credit information."""
    program_id: str
    program_title: str
    program_level: int
    current_credits: Optional[float]
    pricing_type: str
    degree_type: str  # derived from level

@dataclass
class UniversityProgramAnalysis:
    """Analysis of program credit gaps for a university."""
    university_id: str
    university_name: str
    total_programs: int
    valid_programs: int
    programs_needing_credits: List[ProgramCreditGap]
    estimated_validity_after_fill: float
    is_worth_processing: bool  # will it reach 90% if all credits found?

class ProgramCreditsResponse(BaseModel):
    """AI response for program credit requirements."""
    programs: List[ProgramCreditResult]
    source_urls: List[str] = []
    confidence: float = 0.0
    notes: Optional[str] = None

class ProgramCreditResult(BaseModel):
    """Individual program credit result."""
    program_title: str
    program_level: int
    credits: Optional[float] = None
    credits_status: str  # 'found', 'not_published', 'variable', 'not_applicable'
    credit_range_min: Optional[float] = None  # if variable credits
    credit_range_max: Optional[float] = None
    notes: Optional[str] = None
```

## Program Analysis Logic

### Step 1: Identify Credit Gaps
```python
def analyze_program_credit_gaps(university_id: str) -> UniversityProgramAnalysis:
    """
    Analyze which programs are missing credits and if filling them would help.

    Logic:
    1. Get all programs for university
    2. Identify programs missing credits (credits IS NULL OR credits <= 0)
    3. Calculate current validity ratio
    4. Estimate post-fill validity (assume all credits found)
    5. Only process if estimated validity >= 90%
    """
```

### Step 2: AI Search Strategy
```python
# Group programs by degree level for efficient searching
programs_by_level = {
    1: [],  # Certificates
    2: [],  # Associates
    3: [],  # Bachelors
    4: [],  # Masters
    5: []   # Doctorate
}

# Search by level to get better context
for level, programs in programs_by_level.items():
    ai_response = search_program_credits(university, level, programs)
```

## AI Integration Design

### Two-Step Process (Enhanced)

#### Step 1: Raw Program Search
```
Search {university_name} website for credit hour requirements for the following programs:

CERTIFICATE PROGRAMS (Level 1):
- Medical Assistant Certificate
- Welding Technology Certificate

ASSOCIATE DEGREE PROGRAMS (Level 2):
- Associate of Applied Science in Nursing
- Associate of Arts in General Studies

Focus on finding:
1. Total credit hours required for completion
2. Minimum credit requirements
3. Whether credits are fixed or variable
4. Any program-specific credit policies

Look for:
- Academic catalogs
- Program pages
- Degree requirements
- Student handbooks
- Course catalogs
```

#### Step 2: Structured Extraction
```json
{
  "programs": [
    {
      "program_title": "Medical Assistant Certificate",
      "program_level": 1,
      "credits": 36.0,
      "credits_status": "found",
      "notes": "36 credit hours required"
    },
    {
      "program_title": "Nursing Program",
      "program_level": 2,
      "credits": null,
      "credits_status": "variable",
      "credit_range_min": 60.0,
      "credit_range_max": 75.0,
      "notes": "60-75 credits depending on prerequisites"
    }
  ],
  "confidence": 0.85,
  "source_urls": ["https://university.edu/catalog"]
}
```

## Exception Handling Strategy

### Program-Level Exceptions
Unlike university-level test exceptions, program credits need **program-level** exception tracking:

```sql
-- New approach: Store in program-specific extra data
CREATE TABLE program_extra_data (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    program_id UUID NOT NULL REFERENCES programs(id),
    key VARCHAR NOT NULL,
    value TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(program_id, key)
);

-- Examples:
INSERT INTO program_extra_data (program_id, key, value) VALUES
('uuid', 'credits_exception', 'not_published'),
('uuid', 'credits_exception', 'variable_credits'),
('uuid', 'credits_range', '60-75'),
('uuid', 'credits_note', 'Credits vary by prerequisite completion');
```

### Exception Types for Program Credits
```python
PROGRAM_CREDIT_EXCEPTION_TYPES = {
    'not_published': 'University does not publish credit requirements',
    'variable_credits': 'Credit requirements vary by student/track',
    'contact_institution': 'Must contact institution for requirements',
    'program_discontinued': 'Program no longer offered',
    'transfer_dependent': 'Credits depend on transfer student status',
    'concentration_dependent': 'Credits vary by concentration/major'
}
```

## Validation Logic Updates

### Enhanced Program Validation
```python
def validate_program_enhanced(program, program_extra_data):
    """
    Enhanced program validation that considers exceptions.

    Current logic: credits > 0
    New logic: (credits > 0) OR (has_valid_credits_exception)
    """

    # Existing validation
    has_credits = program.credits and program.credits > 0

    # New exception checking
    credits_exception = program_extra_data.get('credits_exception')
    has_credits_exception = credits_exception in PROGRAM_CREDIT_EXCEPTION_TYPES

    # Enhanced validity
    credits_valid = has_credits or has_credits_exception

    return {
        'credits_valid': credits_valid,
        'has_actual_credits': has_credits,
        'has_exception': has_credits_exception,
        'exception_type': credits_exception
    }
```

## Implementation Phases

### Phase 2A: Core Infrastructure
- [ ] Create program credit gap analysis
- [ ] Design AI prompts for program credit search
- [ ] Implement program-level exception storage
- [ ] Update validation logic to handle program exceptions

### Phase 2B: AI Integration
- [ ] Implement two-step program credit AI search
- [ ] Add caching for program credit responses
- [ ] Handle variable credit scenarios
- [ ] Batch processing for efficiency

### Phase 2C: Integration & Testing
- [ ] Integrate with existing validate_and_fill.py
- [ ] Add program processing to command interface
- [ ] Comprehensive testing with real data
- [ ] Performance optimization

## Command Interface Extensions

### New Command Options
```bash
# Process both test data AND program credits
python validate_and_fill.py --all-unpublished --fill-programs

# Process only program credits (skip test data)
python validate_and_fill.py --all-unpublished --programs-only

# Combined with existing options
python validate_and_fill.py --state CA --fill-programs --limit 20 --dry-run
```

### Processing Flow Options
```bash
# Phase 1 only (current behavior)
python validate_and_fill.py --all-unpublished

# Phase 1 + Phase 2
python validate_and_fill.py --all-unpublished --fill-programs

# Phase 2 only
python validate_and_fill.py --all-unpublished --programs-only
```

## Enhanced Gap Analysis

### University Readiness for Program Processing
```python
def is_university_ready_for_program_processing(university_analysis):
    """
    Determine if university is worth processing for program credits.

    Criteria:
    1. Has programs missing credits
    2. Current validity + potential fills would reach >= 90%
    3. Test requirements already satisfied (or have exceptions)
    4. Pricing type is not UNKNOWN
    """

    current_valid = university_analysis.valid_programs
    total_programs = university_analysis.total_programs
    programs_needing_credits = len(university_analysis.programs_needing_credits)

    # Best case scenario: all missing credits are found
    potential_valid = current_valid + programs_needing_credits
    potential_ratio = potential_valid / total_programs if total_programs > 0 else 0

    return {
        'is_worth_processing': potential_ratio >= 0.90,
        'current_ratio': current_valid / total_programs,
        'potential_ratio': potential_ratio,
        'programs_to_process': programs_needing_credits
    }
```

## AI Prompt Optimization

### Batch Processing Strategy
Instead of searching each program individually:

```python
# Group programs by academic level for context
degree_levels = {
    1: "Certificate Programs",
    2: "Associate Degree Programs",
    3: "Bachelor Degree Programs",
    4: "Master Degree Programs",
    5: "Doctoral Programs"
}

# Search multiple programs in one AI call
prompt = f"""
Search {university_name} for credit hour requirements for these {degree_levels[level]}:

{chr(10).join([f"- {program.title}" for program in programs_at_level])}

Find the total credit hours required for each program completion.
"""
```

### Smart Search Strategies
1. **Academic Catalog Search**: Target official catalog pages
2. **Program Page Search**: Look for individual program pages
3. **Degree Requirements**: Search for "degree requirements" sections
4. **Student Handbook**: Check handbook for credit policies

## Error Handling & Recovery

### AI Search Failures
```python
def handle_program_search_failure(university, programs, error):
    """
    Handle cases where AI cannot find program credit information.

    Strategies:
    1. Try alternative search terms
    2. Search for similar programs at other universities
    3. Use industry standard credits as fallback
    4. Create appropriate exceptions
    """
```

### Data Quality Issues
1. **Conflicting Information**: Multiple credit values found
2. **Outdated Information**: Old catalog vs current requirements
3. **Variable Credits**: Range-based or conditional credits
4. **Prerequisites Impact**: Credits vary by transfer/prerequisites

## Success Metrics

### Phase 2 Goals
- **Primary**: Help universities reach 90% program validity
- **Secondary**: Reduce manual program data entry
- **Efficiency**: Process 50+ programs per university in single AI call

### Expected Outcomes
```
PHASE 2 PROGRAM CREDITS SUMMARY
===============================================
Universities analyzed: 150
Universities needing program credits: 89
Program credits found: 445 programs
Program exceptions created: 67 programs
Universities reaching 90% validity: 73
Additional universities published: 73
===============================================
```

## Integration with Phase 1

### Combined Processing Flow
```python
def process_university_complete(university_id):
    """
    Complete processing: test data + program credits.

    Flow:
    1. Analyze test data gaps (Phase 1)
    2. Analyze program credit gaps (Phase 2)
    3. Process test data if needed
    4. Process program credits if beneficial
    5. Check publishing eligibility
    6. Publish if all criteria met
    """
```

### Unified Statistics
```python
self.stats = {
    # Phase 1 stats
    'test_data_filled': 0,
    'test_exceptions_created': 0,

    # Phase 2 stats
    'program_credits_filled': 0,
    'program_exceptions_created': 0,
    'programs_processed': 0,

    # Combined stats
    'universities_published': 0,
    'ai_calls_made': 0,
    'processing_time': 0
}
```

## Database Schema Changes

### Option 1: New Table (Recommended)
```sql
CREATE TABLE program_extra_data (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    program_id UUID NOT NULL REFERENCES programs(id),
    key VARCHAR NOT NULL,
    value TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(program_id, key)
);

CREATE INDEX idx_program_extra_data_program_id ON program_extra_data(program_id);
CREATE INDEX idx_program_extra_data_key ON program_extra_data(key);
```

### Option 2: Extend Existing Table
```sql
-- Add program_id to existing universities_extra_data
ALTER TABLE universities_extra_data
ADD COLUMN program_id UUID REFERENCES programs(id);

-- Allow either university_id OR program_id (not both)
ALTER TABLE universities_extra_data
DROP CONSTRAINT universities_extra_data_university_id_key_key;

-- New composite uniqueness constraint
ALTER TABLE universities_extra_data
ADD CONSTRAINT check_single_reference
CHECK ((university_id IS NOT NULL AND program_id IS NULL) OR
       (university_id IS NULL AND program_id IS NOT NULL));
```

## Risk Assessment

### Technical Risks
1. **AI Accuracy**: Program names may not match exactly
2. **Performance**: Large universities with 100+ programs
3. **Rate Limits**: Gemini API usage could spike
4. **Data Quality**: Inconsistent credit information online

### Mitigation Strategies
1. **Fuzzy Matching**: Match program names flexibly
2. **Batch Processing**: Group programs to reduce API calls
3. **Caching**: Aggressive caching of program credit responses
4. **Fallback Logic**: Industry standards when data unavailable

### Business Logic Risks
1. **Over-Processing**: Processing universities that won't reach 90%
2. **Exception Abuse**: Creating too many exceptions vs finding data
3. **Data Conflicts**: AI finds different credits than reality

### Quality Controls
1. **Confidence Thresholds**: Only apply high-confidence results
2. **Manual Review Queues**: Flag uncertain results
3. **Audit Trails**: Track all AI-driven changes
4. **Rollback Capability**: Ability to revert problematic changes

## Future Enhancements (Phase 3+)

### Advanced Features
1. **Program Title/Level Correction**: AI search for missing titles
2. **Program Categorization**: Auto-categorize program types
3. **Curriculum Mapping**: Map programs to CIP codes
4. **Transfer Credit Analysis**: Handle transfer student scenarios

### Integration Opportunities
1. **Real-time Validation**: API endpoints for live validation
2. **Scheduled Updates**: Regular program catalog updates
3. **University Partnerships**: Direct data feeds from institutions
4. **Machine Learning**: Learn from patterns in program structures

## Implementation Timeline

### Week 1-2: Phase 2A (Core Infrastructure)
- Program gap analysis
- Exception handling design
- Database schema updates
- Validation logic enhancement

### Week 3-4: Phase 2B (AI Integration)
- AI prompt development
- Two-step program search
- Response parsing and validation
- Caching implementation

### Week 5-6: Phase 2C (Integration & Testing)
- Command interface updates
- Integration with Phase 1
- Comprehensive testing
- Performance optimization

### Week 7: Deployment & Monitoring
- Production deployment
- Monitoring setup
- Documentation updates
- Team training

This comprehensive plan provides a roadmap for implementing AI-powered program credit filling to help universities reach the 90% program validity threshold required for publishing.