# Pricing System Test Suite

This document describes the comprehensive test suite for the new pricing system implementation.

## Overview

The pricing system test suite covers:
- **Model validation** - Pydantic schema validation for pricing fields
- **Database operations** - SQLModel functionality with pricing data
- **Cascade delete** - Program deletion cascading to related entities
- **API integration** - API-level validation and responses
- **Migration logic** - Data migration and upgrade scenarios

## Test Files

### 1. `test_pricing_system.py`
**Core pricing system functionality tests**

- ✅ `TestPricingType` - Enum functionality and defaults
- ✅ `TestProgramModel` - Program model with pricing fields
- ✅ `TestProgramSchema` - Pydantic validation for pricing data
- ✅ `TestFlatFeePricingRuleModel` - FlatFeePricingRule model functionality
- ✅ `TestMigrationDataHandling` - Migration logic for existing data
- ✅ `TestPricingSystemIntegration` - Integration between models
- ✅ `TestPricingValidationEdgeCases` - Edge cases and validation

**Key Test Scenarios:**
```python
# Test pricing type validation
program = ProgramSchema(
    title="CS Program",
    level=4,
    pricing_type="FLAT_FEE",
    flat_fee_in_state=20000.0,
    flat_fee_out_of_state=35000.0
)

# Test migration logic
if credits is not None and credits > 0:
    pricing_type = "CREDIT_BASED"
else:
    pricing_type = "UNKNOWN"
```

### 2. `test_cascade_delete.py`
**Database-level cascade delete tests**

- ✅ `TestCascadeDeleteDatabase` - Real database cascade operations
- ✅ `TestCascadeDeletePerformance` - Performance testing with bulk data

**Cascade Delete Chain:**
```
Program → PIQ → PIQSubmission → PIQDraft + UserContextQNA
```

**Key Test Scenarios:**
```python
# Delete program with complete cascade chain
program = create_program()
piq = create_piq(program_id=program.id)
submission = create_submission(piq_id=piq.id)
draft = create_draft(submission_id=submission.id)

# Delete program - all should cascade delete
session.delete(program)
session.commit()

# Verify all related entities deleted
assert session.query(PIQ).filter(PIQ.id == piq.id).count() == 0
assert session.query(PIQDraft).filter(PIQDraft.id == draft.id).count() == 0
```

### 3. `test_pricing_api.py`
**API-level integration tests**

- ✅ `TestProgramPricingAPI` - Program CRUD with pricing fields
- ✅ `TestFlatFeePricingRuleAPI` - Pricing rule API functionality
- ✅ `TestPricingSystemAPIIntegration` - Cross-model API integration
- ✅ `TestPricingValidationAPI` - API validation responses
- ✅ `TestPricingSystemErrorHandling` - Error response testing

### 4. `test_flat_fee_pricing_api.py`
**HTTP API tests for FlatFeePricingRule endpoints**

- ✅ `TestFlatFeePricingRuleHTTPAPI` - Complete HTTP API testing
  - Default pricing rule CRUD operations
  - Degree-specific override CRUD operations
  - Authentication and authorization testing
  - Validation and error handling
  - University existence verification

### 5. `test_program_pricing_integration.py`
**Integration tests for Program pricing in University API**

- ✅ `TestProgramPricingIntegrationAPI` - Program pricing integration
  - University creation with pricing programs
  - Program pricing field updates via university API
  - Pricing type transitions (credit ↔ flat fee)
  - Mixed pricing types in single university
  - Complete validation testing

**Key Test Scenarios:**
```python
# Test API validation for flat fee requirements
response = client.post("/programs", json={
    "title": "Business Program",
    "pricing_type": "FLAT_FEE",
    "flat_fee_in_state": 18000.0
    # Missing flat_fee_out_of_state - should fail
})
assert response.status_code == 422
```

## Running Tests

### Quick Start
```bash
# Run all pricing system tests
cd qoollege-be/backend
python run_pricing_tests.py

# Run with verbose output
python run_pricing_tests.py --verbose

# Run with coverage reporting
python run_pricing_tests.py --coverage

# Run specific test file
python run_pricing_tests.py --specific test_pricing_system
```

### Individual Test Files
```bash
# Core pricing tests
pytest tests/test_pricing_system.py -v

# Cascade delete tests
pytest tests/test_cascade_delete.py -v

# API integration tests
pytest tests/test_pricing_api.py -v
```

### Test Categories
```bash
# Unit tests only (fast)
pytest tests/test_pricing_system.py::TestPricingType -v

# Database tests (slower)
pytest tests/test_cascade_delete.py::TestCascadeDeleteDatabase -v

# API validation tests
pytest tests/test_pricing_api.py::TestPricingValidationAPI -v
```

## Test Coverage Areas

### ✅ Pricing Types
- `UNKNOWN` - Default for undecided pricing
- `CREDIT_BASED` - Per-credit pricing model
- `FLAT_FEE` - Fixed fee pricing model

### ✅ Model Validation
- Required fields for each pricing type
- Invalid pricing type rejection
- Flat fee amount validation
- Edge cases (zero fees, missing data)

### ✅ Database Operations
- Program creation with pricing fields
- FlatFeePricingRule CRUD operations
- Unique constraints (university + designation)
- Foreign key relationships

### ✅ Cascade Delete Chain
- Program → PIQ deletion
- PIQ → PIQSubmission deletion
- PIQSubmission → PIQDraft deletion
- PIQSubmission → UserContextQNA deletion
- Performance with bulk data

### ✅ Migration Logic
- Existing programs with credits → `CREDIT_BASED`
- Programs without credits → `UNKNOWN`
- Data integrity during migration
- Rollback scenarios

### ✅ API Integration
- Program CRUD with pricing fields
- Pricing rule management APIs
- Cross-model consistency
- Error response validation

## Test Data Fixtures

### Sample Program Data
```python
{
    "title": "Computer Science",
    "level": 4,
    "cip_code": 11.0701,
    "duration": "4 years",
    "credits": 120,
    "pricing_type": "CREDIT_BASED"
}
```

### Sample Flat Fee Program
```python
{
    "title": "Business Administration",
    "level": 4,
    "pricing_type": "FLAT_FEE",
    "flat_fee_in_state": 18000.0,
    "flat_fee_out_of_state": 32000.0
}
```

### Sample Flat Fee Pricing Rule
```python
{
    "university_id": "uuid4()",
    "designation": "BACHELORS",
    "flat_fee_in_state": 20000.0,
    "flat_fee_out_of_state": 35000.0
}
```

## Expected Test Results

### Successful Test Run
```
============================================================
📊 TEST SUMMARY
============================================================
tests/test_pricing_system.py: ✅ PASSED
tests/test_cascade_delete.py: ✅ PASSED
tests/test_pricing_api.py: ✅ PASSED
tests/test_flat_fee_pricing_api.py: ✅ PASSED
tests/test_program_pricing_integration.py: ✅ PASSED

Overall: 5/5 test files passed
🎉 All pricing system tests passed!
```

### Performance Benchmarks
- **Model validation**: < 1ms per operation
- **Single cascade delete**: < 100ms
- **Bulk cascade delete** (100 entities): < 5 seconds
- **Migration logic**: < 10ms per program

## Test Maintenance

### Adding New Tests
1. Follow existing test patterns
2. Use descriptive test names
3. Include both positive and negative test cases
4. Add performance tests for bulk operations

### Test Data Management
- Use fixtures for reusable test data
- Clean up database after each test
- Use in-memory SQLite for fast tests

### Continuous Integration
```yaml
# Example CI configuration
- name: Run Pricing System Tests
  run: |
    cd qoollege-be/backend
    python run_pricing_tests.py --coverage
```

## Troubleshooting

### Common Issues

**ImportError: No module named 'app'**
```bash
# Ensure you're in the backend directory
cd qoollege-be/backend
export PYTHONPATH=.
```

**Database connection errors**
```bash
# Tests use in-memory SQLite by default
# Check that SQLModel imports are working
python -c "from app.models import SQLModel; print('OK')"
```

**Validation errors in tests**
```bash
# Check that all required fields are provided
# Verify pricing type enum values match exactly
```

### Debug Mode
```bash
# Run tests with debug output
pytest tests/test_pricing_system.py -v -s --tb=long
```

## Future Test Enhancements

- [ ] Performance stress tests with 10k+ programs
- [ ] Concurrent deletion testing
- [ ] API rate limiting tests
- [ ] Integration with actual university data
- [ ] Cross-browser API testing
- [ ] Security testing for pricing data access