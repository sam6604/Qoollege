# Validate and Fill Implementation Plan

## Overview

Create a new `validate_and_fill.py` script that intelligently identifies missing test-related data for unpublished universities and uses AI to either fill the gaps or create documented exceptions, enabling more universities to be published.

**IMPORTANT**: Publishing criteria now depends ONLY on:
1. **Programs validation** (90% threshold)
2. **Test requirements** (SAT/ACT/CGPA with exceptions allowed)

Pricing validation is REMOVED - we calculate pricing based on pricing type, not validate it.

## Architecture Design

### Core Components

1. **ValidateAndFillScript Class**
   - Similar structure to `UniversityValidationScript`
   - Uses existing `UniversityValidator` to identify gaps
   - Integrates AI-powered data collection
   - Handles exception management via `universities_extra_data`

2. **AI Integration**
   - Two-step Gemini AI process (like existing ai_data_completion)
   - Step 1: Raw data collection with Google Search
   - Step 2: Structured processing into JSON
   - Caching system for AI responses

3. **Exception Management**
   - Stores exceptions in `universities_extra_data` table
   - Exception types: `not_published`, `not_applicable`, `test_optional`
   - Updates validation logic to consider exceptions as valid

## Test-Related Data Flow

### Phase 1: Gap Analysis
1. Run `UniversityValidator` on unpublished universities
2. Identify universities with missing test data (`sat_min`, `act_min`, `cgpa_min`)
3. Filter for universities that have good programs (≥90% validity)

### Phase 2: AI Data Collection
For each university with missing test data:

```
University Missing SAT/ACT/CGPA
    ↓
Check Program Validity ≥90%
    ↓
    Yes → Continue
    No  → Skip (not ready for publishing)
    ↓
AI Searches University Website
    ↓
┌─────────────────┬────────────────────┬─────────────────────┐
│   Data Found    │  Not Published     │  Should Publish     │
│   & Extracted   │  by University     │  But Not Found      │
├─────────────────┼────────────────────┼─────────────────────┤
│ Update university│ Create exception   │ Keep unpublishable  │
│ record with data │ Allow publishing   │ Log for manual      │
│ Mark publishable │                    │ review              │
└─────────────────┴────────────────────┴─────────────────────┘

Publishing Decision = Programs Valid (≥90%) AND Tests Valid (data or exception)
NOTE: No pricing validation required
```

### Phase 3: Validation Logic Update
- Current: `field_valid = field_value is not None and field_value != 0`
- New: `field_valid = (field_value is not None and field_value != 0) OR has_exception`

## Corner Cases & Edge Scenarios

### Data Completeness Issues
1. **Partial Test Data**
   - University has SAT but missing ACT/CGPA
   - Handle each field independently
   - Don't assume all are missing if one is found

2. **Conflicting Information**
   - Different pages show different requirements
   - AI finds multiple possible values
   - Store as range or most recent/authoritative source

3. **Format Variations**
   - Total SAT vs section scores (e.g., 1200 vs 600+600)
   - ACT composite vs individual sections
   - GPA scales (4.0 vs 5.0 vs 100-point)
   - Standardize to common format

### Policy & Requirement Variations
4. **Test Optional Policies**
   - University doesn't require tests (especially post-COVID)
   - Create `test_optional` exception
   - Still allow publishing

5. **Conditional Requirements**
   - "SAT 1200 OR GPA 3.5 OR ACT 25"
   - Extract minimum thresholds where possible
   - Document complex conditions as exceptions

6. **Program-Specific Requirements**
   - Engineering requires higher scores than liberal arts
   - Graduate vs undergraduate requirements
   - Use university-wide minimums where available

7. **Student Type Variations**
   - Transfer students vs freshmen
   - In-state vs out-of-state
   - International students
   - Focus on general freshman admission requirements

### Technical & Data Issues
8. **Website Access Problems**
   - University website down/blocked
   - Information behind login/paywall
   - PDF documents not searchable
   - Retry logic and fallback strategies

9. **Date Sensitivity**
   - Requirements change by academic year
   - COVID temporary waivers
   - Cache expiration and refresh strategies

10. **International Variations**
    - Universities using different testing systems
    - Non-US equivalent tests (IB, A-levels)
    - Create `non_us_testing` exceptions

### Data Quality Issues
11. **Ambiguous Language**
    - "Recommended" vs "Required"
    - "Minimum" vs "Average" vs "Competitive"
    - Apply conservative interpretation

12. **Missing Context**
    - Requirements without specifying test type
    - Scores without specifying scale
    - Use AI to infer context from university type/region

## Exception Types & Handling

### Exception Categories
```python
EXCEPTION_TYPES = {
    'not_published': 'University does not publish this requirement publicly',
    'test_optional': 'University has test-optional admission policy',
    'not_applicable': 'Requirement not applicable to this university type',
    'non_us_testing': 'University uses non-US testing systems',
    'conditional': 'Complex conditional requirements documented separately',
    'data_unavailable': 'Data exists but not accessible via web scraping'
}
```

### Exception Storage
```sql
-- Examples in universities_extra_data table
INSERT INTO universities_extra_data (university_id, key, value) VALUES
('uuid', 'sat_min_exception', 'test_optional'),
('uuid', 'act_min_exception', 'not_published'),
('uuid', 'cgpa_min_exception', 'conditional'),
('uuid', 'test_policy_notes', 'Test optional for 2024-2025 admission cycle');
```

## Validation Logic Changes

### Current Logic (university_validator.py)
```python
def validate_field(self, value, field_name):
    return value is not None and value != 0
```

### New Logic (with exceptions)
```python
def validate_field(self, value, field_name, university_id, extra_data):
    has_value = value is not None and value != 0
    has_exception = self._has_valid_exception(university_id, field_name, extra_data)
    return has_value or has_exception

def _has_valid_exception(self, university_id, field_name, extra_data):
    exception_key = f"{field_name}_exception"
    exception = extra_data.get(exception_key)
    return exception in VALID_EXCEPTION_TYPES
```

## Pricing Validation Removal

### Current State
The validator currently checks for pricing availability:
- Validates if programs have calculable pricing
- Checks pricing rules and flat fee pricing rules
- Includes pricing in publishing criteria

### Required Changes
1. **Remove from UniversityValidator**:
   - Remove `pricing_validation` from `validate_university_for_publishing`
   - Remove `pricing_availability` checks
   - Remove pricing from `can_be_published` logic

2. **Simplify Publishing Criteria**:
   ```python
   # OLD: 4 criteria including pricing
   can_be_published = (
       university_valid and
       programs_count > 0 and
       programs_validity_ratio >= 0.90 and
       pricing_validation.is_valid  # REMOVE THIS
   )

   # NEW: Only 2 criteria
   can_be_published = (
       university_valid and  # Has test data or exceptions
       programs_count > 0 and
       programs_validity_ratio >= 0.90
   )
   ```

3. **Pricing Calculation (not validation)**:
   - Calculate pricing based on `pricing_type` field
   - If CREDIT_BASED: use pricing rules
   - If FLAT_FEE: use flat fee rules
   - If UNKNOWN: block publishing (pricing type must be determined)

## Implementation Phases

### Phase 0: Remove Pricing Validation
- [ ] Update `UniversityValidator` to remove all pricing validation
- [ ] Remove pricing from publishing criteria
- [ ] Update validation summary to exclude pricing
- [ ] Test that universities publish without pricing rules

### Phase 1: Core Infrastructure
- [ ] Create `validate_and_fill.py` script structure
- [ ] Integrate with updated `UniversityValidator`
- [ ] Set up AI client (Gemini) with caching
- [ ] Database connection and session management

### Phase 2: Test Data Processing
- [ ] Implement test data gap identification
- [ ] Create AI prompts for test requirement searching
- [ ] Build structured response parsing
- [ ] Exception detection and classification

### Phase 3: Validation Logic Updates
- [ ] Modify `UniversityValidator` to handle exceptions
- [ ] Update validation methods to check extra_data
- [ ] Test validation with mixed data/exception scenarios

### Phase 4: Integration & Testing
- [ ] Command-line interface (similar to validate_universities.py)
- [ ] Dry-run mode for testing
- [ ] Comprehensive logging and statistics
- [ ] Error handling and retry logic

## Command-Line Interface

```bash
# Process all unpublished universities
python validate_and_fill.py --all-unpublished

# Process specific state
python validate_and_fill.py --state CA --limit 20

# Dry run mode
python validate_and_fill.py --dry-run --limit 5

# Focus on specific missing data types
python validate_and_fill.py --fill-types sat,act,cgpa

# Environment specification
python validate_and_fill.py --env uat --debug
```

## AI Prompt Strategy

### Step 1: Raw Data Collection Prompt
```
Search for admission requirements for [UNIVERSITY_NAME] ([STATE]).
Focus specifically on:
1. SAT score requirements (minimum, average, or recommended)
2. ACT score requirements (minimum, average, or recommended)
3. GPA requirements (minimum CGPA for admission)

Look for:
- Official admissions pages
- Freshman requirements
- Current academic year requirements
- Whether tests are required, recommended, or optional

Return detailed findings with specific numbers and sources.
```

### Step 2: Structured Processing Prompt
```json
{
  "sat_min": 1200,
  "act_min": 25,
  "cgpa_min": 3.0,
  "sat_status": "available|not_published|test_optional",
  "act_status": "available|not_published|test_optional",
  "cgpa_status": "available|not_published|test_optional",
  "notes": "Additional context about requirements"
}
```

## Error Handling & Recovery

### API Failures
- Exponential backoff for AI API calls
- Circuit breaker pattern for repeated failures
- Fallback to cached data when available
- Graceful degradation and error logging

### Database Failures
- Transaction rollback on validation errors
- Partial progress persistence
- Recovery from connection timeouts
- Data integrity validation

### Validation Failures
- Continue processing other universities
- Detailed error reporting per university
- Manual review queue for complex cases
- Statistics on success/failure rates

## Monitoring & Reporting

### Real-time Progress
- University processing status
- AI API call statistics
- Cache hit/miss rates
- Exception creation counts

### Final Summary Report
```
===============================================================
VALIDATE AND FILL SUMMARY
===============================================================
Universities processed: 150
Test data filled: 89 universities
Exceptions created: 34 universities
Universities published: 123 (82% success rate)
Processing time: 45 minutes

Publishing Criteria Met:
- Program validity (≥90%): 145 universities
- Test requirements (data or exceptions): 123 universities
- NOTE: Pricing not validated (calculated separately)

Missing Data Filled:
- SAT requirements: 67 universities
- ACT requirements: 52 universities
- CGPA requirements: 78 universities

Exception Types Created:
- test_optional: 28 universities
- not_published: 15 universities
- conditional: 6 universities
===============================================================
```

## Future Extensions

### Program-Level Processing (Phase 2)
- Extend to handle missing program credits
- Program-specific admission requirements
- Degree completion requirements

### Advanced AI Features
- Multi-source validation (cross-reference multiple sites)
- Historical requirement tracking
- Confidence scoring for AI responses
- Human-in-the-loop validation for uncertain cases

### Integration Enhancements
- Real-time validation API endpoint
- Automated scheduling for regular updates
- Integration with university data feeds
- Notification system for requirement changes

## Risk Mitigation

### Data Quality Risks
- **Risk**: AI provides incorrect information
- **Mitigation**: Multi-source validation, confidence thresholds, manual review queues

### Performance Risks
- **Risk**: AI API rate limits slow processing
- **Mitigation**: Efficient caching, batch processing, parallel execution

### Business Logic Risks
- **Risk**: Over-permissive exception creation
- **Mitigation**: Conservative exception criteria, audit trails, periodic review

### Integration Risks
- **Risk**: Changes break existing validation
- **Mitigation**: Comprehensive testing, feature flags, gradual rollout