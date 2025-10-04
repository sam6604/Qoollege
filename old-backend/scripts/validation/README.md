# University Validation Utilities

This directory contains utilities for validating university data using the same logic as the data processing pipeline.

## Quick Start

```bash
# From the validation folder
cd scripts/validation

# Install dependencies
pip install -r requirements.txt

# Test configuration (check database connection)
python config.py

# Test the validation logic with mock data (no database required)
python example_usage.py

# Show configuration info
python validate_universities.py --config-info

# ===== DATABASE VALIDATION =====
# Both scripts now work with existing database schema using raw SQL queries

# Method 1: raw_validator.py (dedicated raw SQL implementation)
python raw_validator.py --env uat --all-unpublished --limit 10
python raw_validator.py --env local --state CA --limit 50
python raw_validator.py --university-id "uuid-here"

# Method 2: validate_universities.py (updated to use raw SQL)
python validate_universities.py --env uat --all-unpublished --limit 10
python validate_universities.py --env local --state CA --limit 50
python validate_universities.py --university-id "uuid-here"

# ===== DETAILED VALIDATION =====
# Add --detailed flag to see granular breakdown of each program/pricing rule/athletics
python raw_validator.py --env uat --all-unpublished --limit 1 --detailed
python validate_universities.py --university-id "uuid-here" --detailed

# Use in Python code (from anywhere in the backend)
from app.utils import UniversityValidator
validator = UniversityValidator()
summary = validator.validate_university_for_publishing(university, programs, pricing_rules, flat_fee_pricing_rules)
```

## Files

### `app/utils/university_validator.py`
Core validation utility class that can be used throughout the application.

**Key Classes:**
- `UniversityValidator` - Main validation class
- `UniversityValidationSummary` - Complete validation results
- `EntityValidationResult` - Individual entity validation results
- `FieldValidation` - Field-level validation results

### `scripts/validation/validate_universities.py`
CLI script for validating universities from the database.

**Features:**
- Validate single universities by ID
- Validate all universities in a state
- Validate all unpublished universities
- Detailed reporting

**Setup Required:**
You need to configure the database connection in the `get_database_session()` method.

### `scripts/validation/example_usage.py`
Standalone example showing how the validator works with mock data.

**Usage:**
```bash
python scripts/validation/example_usage.py
```

This runs through various test scenarios to demonstrate the validation logic.

## Detailed Validation Breakdown

Use the `--detailed` flag to see granular validation results:

### Basic Output:
```
❌ ABC Adult School (CA)
   Programs: 11/23 valid (47.8%)
   Failed Criteria:
     - Programs validity ratio 47.8% < 90%
```

### Detailed Output (with `--detailed`):
```
📊 DETAILED VALIDATION BREAKDOWN
==================================================

🏛️  UNIVERSITY VALIDATION: ✅

📚 PROGRAMS VALIDATION: 11/23 valid (47.8%)
   ❌ Invalid Programs (12):
     • Animated Media Design
       Failed Fields: credits
         - credits: Field credits is missing or invalid (value: None)
     • Medical Billing and Coding
       Failed Fields: credits
         - credits: Field credits is missing or invalid (value: None)
   ✅ Valid Programs (11) - Sample:
     • Accounting Technician
     • Administrative Assistant
     • Cosmetology (Theory State Board Preparation)

💵 PRICING AVAILABILITY: ✅ All programs have calculable pricing

🎯 PUBLISHING DECISION: ❌ CANNOT PUBLISH
   Reasons:
     • Programs validity ratio 47.8% < 90%
```

## Validation Rules

The validator implements the same rules as `qoollege-data/v3/validator.py`:

### University Data Validation
- **SAT Optional Logic**: If `sat_optional = True`, skip validation of score fields
- **Required Fields** (when SAT not optional):
  - `sat_min` - Must be non-zero
  - `act_min` - Must be non-zero
  - `cgpa_min` - Must be non-zero

### Publishing Criteria
A university can be published if **ALL** conditions are met:

1. ✅ **University data is valid**
2. ✅ **Has ≥1 program**
3. ✅ **≥90% of programs are valid** (including pricing type and availability validation)

**Note**: Program pricing validation ensures that each program has a valid pricing type (CREDIT_BASED or FLAT_FEE) and that pricing can be calculated for every program.

### Field Validation Rules
- **String fields**: Must not be None, empty, or whitespace-only
- **Number fields**: Must not be None or 0
- **Boolean fields**: Must be True/False (not None)

### Pricing Type Validation Rules
The validation system enforces strict pricing type requirements:

- **Required Pricing Type**: All programs must have a valid `pricing_type`
  - ✅ **Valid values**: `"CREDIT_BASED"` or `"FLAT_FEE"`
  - ❌ **Invalid values**: `"UNKNOWN"` or `null` will fail validation

### Comprehensive Pricing Availability Validation
The system ensures that **pricing can be calculated for every program**, guaranteeing that students can see costs:

#### **CREDIT_BASED Programs**
For credit-based programs, the system validates:
1. **Credits Required**: Program must have `credits > 0`
2. **Pricing Rule Required**: Must have either:
   - Matching pricing rule by designation (based on program level), OR
   - Default pricing rule (designation = null)

Program level to designation mapping:
- Level 1 → UNDERGRADUATE_CERTIFICATE
- Level 2 → ASSOCIATES
- Level 3 → BACHELORS
- Level 4 → MASTERS
- Level 5 → DOCTORATE

#### **FLAT_FEE Programs**
For flat fee programs, the system validates:
1. **Program-level pricing** (preferred): Both `flat_fee_in_state` AND `flat_fee_out_of_state` > 0, OR
2. **University-level pricing** (fallback): Must have either:
   - Matching flat fee pricing rule by designation, OR
   - Default flat fee pricing rule (designation = null)

### Validation Process
The pricing availability validation ensures:
- ✅ Every CREDIT_BASED program has credits × cost_per_credit calculation available
- ✅ Every FLAT_FEE program has explicit fees or fallback pricing rules
- ✅ No program is published without calculable pricing
- ❌ Programs without pricing calculation path fail validation

## Usage Examples

### In API Endpoints
```python
from app.utils import UniversityValidator

validator = UniversityValidator()

# Validate a university for publishing
summary = validator.validate_university_for_publishing(
    university=university_obj,
    programs=programs_list,
    pricing_rules=pricing_rules_list,  # Used for pricing availability check
    flat_fee_pricing_rules=flat_fee_pricing_rules_list  # Optional, for flat fee programs
)

if summary.can_be_published:
    # Proceed with publishing
    university.status = "PUBLISHED"
else:
    # Return validation errors
    return {"errors": summary.failed_criteria}
```

### In Background Jobs
```python
from app.utils import UniversityValidator

validator = UniversityValidator()

# Batch validate universities
publishable_universities = []

for university in unpublished_universities:
    summary = validator.validate_university_for_publishing(
        university=university,
        programs=university.programs,
        pricing_rules=university.pricing_rules,  # For pricing availability
        flat_fee_pricing_rules=university.flat_fee_pricing_rules  # Optional
    )

    if summary.can_be_published:
        publishable_universities.append(university)

# Batch publish valid universities
```

### Detailed Validation Results
```python
# Get detailed field-level validation
university_validation = validator.validate_university_data(university)

for field_validation in university_validation.field_validations:
    if not field_validation.is_valid:
        print(f"Field {field_validation.field_name}: {field_validation.error_message}")

# Get human-readable summary
summary_text = validator.get_validation_summary_text(summary)
print(summary_text)
```

## Command Line Usage

### Validate Single University
```bash
python scripts/validation/validate_universities.py --university-id "uuid-here"
```

### Validate by State
```bash
python scripts/validation/validate_universities.py --state CA --limit 50
```

### Validate All Unpublished
```bash
python scripts/validation/validate_universities.py --all-unpublished --limit 100
```

### Use Different Environment
```bash
python scripts/validation/validate_universities.py --env uat --all-unpublished --limit 10
```

## Backward Compatibility

The validation scripts handle backward compatibility for databases where the `flat_fee_pricing_rules` table hasn't been created yet:
- Automatically checks if the table exists before querying
- Returns empty results if table is missing (no errors)
- Validation continues to work for CREDIT_BASED programs
- FLAT_FEE programs without the table will fail validation (as expected)

## Configuration

### Environment Setup

1. **Copy and configure .env file:**
   ```bash
   # The .env file is already created with sample values
   # Edit it to match your database settings
   nano .env
   ```

2. **Available environments:**
   - `local` - Local development database
   - `development` - Development server
   - `uat` - UAT/staging environment
   - `production` - Production database

3. **Test your configuration:**
   ```bash
   python config.py
   ```
   This will test the database connection and show configuration details.

**Note:** The `--env` parameter overrides the default environment in `.env`. If you see "Environment: local" in the output but specified `--env uat`, check that your UAT database credentials are correctly configured in the `.env` file.

### Environment Variables

```bash
# Set default environment
ENVIRONMENT=local

# Database configurations for each environment
POSTGRES_USER_LOCAL=postgres
POSTGRES_PASSWORD_LOCAL=your_password
POSTGRES_SERVER_LOCAL=localhost
POSTGRES_PORT_LOCAL=5432
POSTGRES_DB_LOCAL=qoollege

# Validation settings
VALIDATION_BATCH_SIZE=50
VALIDATION_TIMEOUT_SECONDS=300
LOG_LEVEL=INFO
```

## Testing

Run the example script to see the validation logic in action:

```bash
cd /path/to/qoollege-be/backend
python scripts/validation/example_usage.py
```

This will show 6 different test scenarios demonstrating how the validation works.