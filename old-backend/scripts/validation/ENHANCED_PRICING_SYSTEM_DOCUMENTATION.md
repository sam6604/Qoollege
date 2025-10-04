# Enhanced Pricing System Documentation

## Overview

This document outlines the comprehensive pricing system implemented for university program validation and publishing. The system intelligently handles both credit-based and flat-fee programs with AI-powered data discovery and smart fallback mechanisms.

## System Architecture

### Core Components

1. **Program Pricing Processor** (`program_pricing_processor.py`)
   - AI-powered pricing type classification
   - Credit and flat-fee data discovery
   - Cost per credit search for missing pricing rules
   - University processing reports generation

2. **Pricing Rule Creator** (`pricing_rule_creator.py`)
   - Program updates with fallback logic
   - Pricing rule creation and management
   - Smart redundancy avoidance

3. **Enhanced Validation** (Updated `get_invalid_programs`)
   - Pricing table fallback consideration
   - Accurate program validity calculation
   - Publishing eligibility determination

## Pricing Models

### Credit-Based Programs

**Flow:**
1. **Classification**: AI determines program is credit-based
2. **Credits Discovery**: AI searches for and fills program credits
3. **Cost Per Credit**: Check `pricing_rules` table for cost_per_credit by level/designation
4. **AI Search**: If missing, use AI with Google Search to find and save cost_per_credit
5. **Cost Calculation**: Total cost = credits × cost_per_credit (calculated at query time)

**Database Storage:**
- `programs` table: `credits`, `pricing_type = 'CREDIT_BASED'`
- `pricing_rules` table: `cost_per_credit_in_state`, `cost_per_credit_out_of_state` by designation

**Validation Logic:**
- Program is valid if:
  - Has credits AND
  - Pricing rules table has cost_per_credit for program level

### Flat-Fee Programs

**Flow:**
1. **Classification**: AI determines program is flat-fee based
2. **Fee Discovery**: AI searches for program-specific flat fees
3. **Fallback Check**: Compare with `flat_fee_pricing_rules` table
4. **Smart Storage**: Only store in programs table if different from pricing rule
5. **Fallback Usage**: Programs without fees automatically use pricing rule

**Database Storage:**
- `programs` table: `flat_fee_in_state`, `flat_fee_out_of_state`, `pricing_type = 'FLAT_FEE'` (only if different from pricing rule)
- `flat_fee_pricing_rules` table: Level-based fallback fees

**Validation Logic:**
- Program is valid if:
  - Has program-specific fees OR
  - Flat fee pricing rules table has fees for program level

## AI Integration

### Google Search Integration
- **Cost Per Credit Search**: Searches for university-specific cost per credit by program level
- **Two-Step Process**: Search → Structure → Save
- **Automatic Triggering**: Runs when cost_per_credit missing for program levels
- **Intelligent Prompts**: Level-specific searches with designation mapping

### AI Call Optimization
- **Cached Results**: Classification and data search results cached
- **Batch Processing**: Multiple programs processed per AI call
- **Smart Triggering**: Only makes additional calls when pricing data missing

## Database Schema

### Programs Table
```sql
programs (
    id UUID PRIMARY KEY,
    university_id UUID,
    title VARCHAR,
    level INTEGER,
    credits INTEGER,                    -- For credit-based programs
    flat_fee_in_state DECIMAL,         -- Only if different from pricing rule
    flat_fee_out_of_state DECIMAL,     -- Only if different from pricing rule
    pricing_type VARCHAR               -- 'CREDIT_BASED' | 'FLAT_FEE' | 'UNKNOWN'
)
```

### Pricing Rules Table
```sql
pricing_rules (
    id UUID PRIMARY KEY,
    university_id UUID,
    designation VARCHAR,               -- 'BACHELORS', 'ASSOCIATES', etc.
    cost_per_credit_in_state DECIMAL,
    cost_per_credit_out_of_state DECIMAL,
    notes TEXT
)
```

### Flat Fee Pricing Rules Table
```sql
flat_fee_pricing_rules (
    id UUID PRIMARY KEY,
    university_id UUID,
    designation VARCHAR,               -- 'BACHELORS', 'ASSOCIATES', etc.
    flat_fee_in_state DECIMAL,
    flat_fee_out_of_state DECIMAL,
    notes TEXT
)
```

## Level to Designation Mapping

```python
PROGRAM_LEVELS = {
    1: 'UNDERGRADUATE_CERTIFICATE',
    2: 'ASSOCIATES',
    3: 'BACHELORS',
    4: 'MASTERS',
    5: 'DOCTORAL',
    6: 'PROFESSIONAL',
    7: 'POST_GRADUATE_CERTIFICATE',
    8: 'OTHER'
}
```

## Enhanced Validation Logic

### Before Enhancement
- Credit-based: Only checked for credits
- Flat-fee: Not validated for pricing
- Programs marked invalid even with pricing rule fallbacks

### After Enhancement
- **Credit-based validation**:
  ```python
  # Valid if has credits AND (has cost_per_credit in pricing_rules OR AI can find it)
  if credits AND (pricing_rule.cost_per_credit OR ai_search_successful):
      program_valid = True
  ```

- **Flat-fee validation**:
  ```python
  # Valid if has program fees OR has pricing rule fallback
  if program.flat_fee OR pricing_rule.flat_fee:
      program_valid = True
  ```

### New Invalid Reasons
- `missing_cost_per_credit`: No cost_per_credit in pricing rules
- `missing_flat_fee`: No fees in program OR pricing rules
- `missing_credits`: Still applies for credit-based programs

## Processing Workflow

### Phase 1: University Data Processing
1. Analyze university gaps
2. Fetch missing test requirements with AI
3. Apply test data updates
4. Create exceptions as needed

### Phase 2: Program Processing
1. **Classification**: AI determines pricing types for invalid programs
2. **Credit Processing**: For credit-based programs:
   - Search and fill credits
   - Check for existing cost_per_credit rules
   - AI search for missing cost_per_credit data
   - Update programs table with credits only
3. **Flat-Fee Processing**: For flat-fee programs:
   - Search and fill flat fees
   - Check against pricing rule fallbacks
   - Store only if different from pricing rule
   - Set pricing_type appropriately
4. **Pricing Rule Creation**: Create university-level fallback rules

### Phase 3: Final Validation & Publishing
1. **Re-validation**: Use enhanced validation logic
2. **Publishing Check**:
   - Pricing type not UNKNOWN ✓
   - Program validity ≥ 90% ✓ (now accurately calculated)
   - Test requirements met ✓
3. **Auto-Publishing**: Set status to 'PUBLISHED' if eligible

## Key Features

### Smart Redundancy Avoidance
- **Flat-fee programs**: Don't store fees in programs table if same as pricing rule
- **Cost calculation**: Done at query time, not stored
- **Efficient storage**: Minimal data duplication

### AI-Powered Discovery
- **Automatic search**: Finds missing cost_per_credit data
- **University-specific**: Searches by university name and program level
- **Structured results**: Saves properly formatted data to pricing rules

### Fallback Mechanisms
- **Credit-based**: Falls back to pricing_rules table for cost calculation
- **Flat-fee**: Falls back to flat_fee_pricing_rules table for pricing
- **Graceful degradation**: Programs remain valid with fallback pricing

### Accurate Validation
- **Considers all pricing sources**: Program table + pricing rule tables
- **Realistic validity**: Only marks programs invalid when truly unpriceable
- **Publishing ready**: Universities publish when 90% programs actually have pricing

## Usage Examples

### Processing University Programs
```bash
# Process all unpublished universities with program enhancement
python validate_and_fill.py --all-unpublished --fill-programs

# Process specific university
python validate_and_fill.py --university-id 12345 --fill-programs

# Programs only (skip test data)
python validate_and_fill.py --all-unpublished --programs-only
```

### Cost Calculation Examples

#### Credit-Based Program
```python
# Program: Bachelor's in Computer Science (Level 3, 120 credits)
# Pricing Rule: BACHELORS = $500/credit in-state, $750/credit out-of-state

total_cost_in_state = 120 * 500 = $60,000
total_cost_out_of_state = 120 * 750 = $90,000
```

#### Flat-Fee Program with Fallback
```python
# Program: Associate's in Nursing (Level 2)
# Program table: flat_fee = NULL (uses fallback)
# Pricing Rule: ASSOCIATES = $25,000 in-state, $35,000 out-of-state

displayed_cost = pricing_rule.flat_fee  # $25,000/$35,000
```

#### Flat-Fee Program with Override
```python
# Program: Master's in Business (Level 4)
# Program table: flat_fee = $45,000/$55,000
# Pricing Rule: MASTERS = $40,000/$50,000

displayed_cost = program.flat_fee  # $45,000/$55,000 (overrides rule)
```

## Monitoring & Reports

### Processing Reports
- Generated for each university processed
- Stored in `processing_reports/` directory
- Include classification results, data search results, and processing statistics

### Cache System
- Classification results cached
- Credit and flat-fee data cached
- Prevents redundant AI calls
- Includes university names for better tracking

### Statistics Tracking
- Universities processed
- Programs classified
- AI calls made
- Pricing rules created
- Universities published

## Error Handling

### AI Failures
- Graceful degradation when AI unavailable
- Cached results used when possible
- Manual processing fallback options

### Data Validation
- JSON parsing with error recovery
- Database transaction rollbacks on failure
- Comprehensive logging for debugging

### Invalid Programs
- Clear invalid reasons provided
- Programs remain processable if basic data present
- Exception handling for edge cases

## Benefits

### For Universities
- **Higher publish rate**: More universities meet 90% program validity threshold
- **Accurate pricing**: Realistic cost calculations for students
- **Reduced manual work**: AI fills missing pricing data automatically

### For Students
- **Consistent pricing**: Reliable cost information across programs
- **Transparent costs**: Clear in-state vs out-of-state pricing
- **Complete data**: Fewer programs with missing pricing information

### For System
- **Efficient processing**: Smart caching and batch operations
- **Scalable AI usage**: Optimized API calls and fallback mechanisms
- **Maintainable code**: Clear separation of concerns and comprehensive logging

## Conclusion

The enhanced pricing system provides a robust, AI-powered solution for university program pricing validation and publishing. By implementing smart fallback mechanisms, accurate validation logic, and automated data discovery, the system significantly improves the publishing rate while maintaining data quality and user experience.

The system is designed to handle the complexity of university pricing models while providing a simple, reliable interface for cost calculation and program validation. With comprehensive error handling, monitoring, and reporting, it provides the foundation for scalable university data management.