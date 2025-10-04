#!/usr/bin/env python3
"""
Example Usage of University Validator

This script shows how to use the UniversityValidator utility class
with mock data to understand the validation logic.

Usage:
    python scripts/validation/example_usage.py
"""

import sys
import os
import uuid

# Add the parent directory to the path so we can import from app
sys.path.append(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))

from app.utils.university_validator import UniversityValidator


class MockUniversity:
    """Mock University class for testing."""
    def __init__(self, name="Test University", sat_optional=False, sat_min=None, act_min=None, cgpa_min=None):
        self.id = uuid.uuid4()
        self.name = name
        self.sat_optional = sat_optional
        self.sat_min = sat_min
        self.act_min = act_min
        self.cgpa_min = cgpa_min
        self.state = "CA"
        self.status = "DRAFT"


class MockProgram:
    """Mock Program class for testing."""
    def __init__(self, title="Computer Science", level=1, credits=120):
        self.id = uuid.uuid4()
        self.title = title
        self.level = level
        self.credits = credits


class MockPricingRule:
    """Mock PricingRule class for testing."""
    def __init__(self, cost_in_state=500.0, cost_out_state=1000.0, designation=None):
        self.id = uuid.uuid4()
        self.designation = designation
        self.cost_per_credit_in_state = cost_in_state
        self.cost_per_credit_out_of_state = cost_out_state


class MockAthletics:
    """Mock Athletics class for testing."""
    def __init__(self, title="Basketball", gender="M", division="I"):
        self.id = uuid.uuid4()
        self.title = title
        self.gender = gender
        self.division = division


def test_valid_university():
    """Test a university that should pass all validation."""
    print("="*60)
    print("TEST 1: Valid University (Should be publishable)")
    print("="*60)

    validator = UniversityValidator()

    # Create a valid university
    university = MockUniversity(
        name="Stanford University",
        sat_optional=False,
        sat_min=1400,
        act_min=32,
        cgpa_min=3.8
    )

    # Create valid programs
    programs = [
        MockProgram("Computer Science", level=1, credits=120),
        MockProgram("Mathematics", level=1, credits=120),
        MockProgram("Physics", level=2, credits=60),
    ]

    # Create valid pricing rules
    pricing_rules = [
        MockPricingRule(cost_in_state=500.0, cost_out_state=1000.0, designation="UNDERGRADUATE"),
        MockPricingRule(cost_in_state=800.0, cost_out_state=1500.0, designation="GRADUATE"),
    ]

    # Create valid athletics
    athletics = [
        MockAthletics("Basketball", "M", "I"),
        MockAthletics("Soccer", "F", "I"),
        MockAthletics("Tennis", "M", "II"),
    ]

    # Validate
    summary = validator.validate_university_for_publishing(
        university=university,
        programs=programs,
        pricing_rules=pricing_rules,
        athletics=athletics
    )

    print(f"University: {university.name}")
    print(validator.get_validation_summary_text(summary))
    print()


def test_sat_optional_university():
    """Test a university with SAT optional (should skip score requirements)."""
    print("="*60)
    print("TEST 2: SAT Optional University (Should be publishable)")
    print("="*60)

    validator = UniversityValidator()

    # Create a university with SAT optional (no scores required)
    university = MockUniversity(
        name="Test-Optional University",
        sat_optional=True,  # This should skip score validation
        sat_min=None,
        act_min=None,
        cgpa_min=None
    )

    programs = [MockProgram("Liberal Arts", level=1, credits=120)]
    pricing_rules = [MockPricingRule()]
    athletics = [MockAthletics()]

    summary = validator.validate_university_for_publishing(
        university=university,
        programs=programs,
        pricing_rules=pricing_rules,
        athletics=athletics
    )

    print(f"University: {university.name}")
    print(validator.get_validation_summary_text(summary))
    print()


def test_invalid_programs():
    """Test a university with invalid programs (should fail 90% threshold)."""
    print("="*60)
    print("TEST 3: University with Invalid Programs (Should NOT be publishable)")
    print("="*60)

    validator = UniversityValidator()

    university = MockUniversity(
        name="Invalid Programs University",
        sat_optional=True
    )

    # Create mostly invalid programs (only 1 out of 5 valid = 20% < 90% threshold)
    programs = [
        MockProgram("Valid Program", level=1, credits=120),  # Valid
        MockProgram("", level=1, credits=120),              # Invalid - no title
        MockProgram("Program 3", level=0, credits=120),     # Invalid - level 0
        MockProgram("Program 4", level=1, credits=0),       # Invalid - 0 credits
        MockProgram(None, level=1, credits=120),            # Invalid - None title
    ]

    pricing_rules = [MockPricingRule()]
    athletics = [MockAthletics()]

    summary = validator.validate_university_for_publishing(
        university=university,
        programs=programs,
        pricing_rules=pricing_rules,
        athletics=athletics
    )

    print(f"University: {university.name}")
    print(validator.get_validation_summary_text(summary))
    print()


def test_invalid_pricing_rules():
    """Test a university with invalid pricing rules (should fail 100% requirement)."""
    print("="*60)
    print("TEST 4: University with Invalid Pricing Rules (Should NOT be publishable)")
    print("="*60)

    validator = UniversityValidator()

    university = MockUniversity(
        name="Invalid Pricing University",
        sat_optional=True
    )

    programs = [MockProgram()]

    # Create pricing rules where one is invalid
    pricing_rules = [
        MockPricingRule(cost_in_state=500.0, cost_out_state=1000.0),  # Valid
        MockPricingRule(cost_in_state=0.0, cost_out_state=1000.0),    # Invalid - 0 cost
    ]

    athletics = [MockAthletics()]

    summary = validator.validate_university_for_publishing(
        university=university,
        programs=programs,
        pricing_rules=pricing_rules,
        athletics=athletics
    )

    print(f"University: {university.name}")
    print(validator.get_validation_summary_text(summary))
    print()


def test_no_programs():
    """Test a university with no programs (should fail)."""
    print("="*60)
    print("TEST 5: University with No Programs (Should NOT be publishable)")
    print("="*60)

    validator = UniversityValidator()

    university = MockUniversity(
        name="No Programs University",
        sat_optional=True
    )

    programs = []  # No programs
    pricing_rules = [MockPricingRule()]
    athletics = [MockAthletics()]

    summary = validator.validate_university_for_publishing(
        university=university,
        programs=programs,
        pricing_rules=pricing_rules,
        athletics=athletics
    )

    print(f"University: {university.name}")
    print(validator.get_validation_summary_text(summary))
    print()


def test_university_score_validation():
    """Test university with invalid scores when SAT is not optional."""
    print("="*60)
    print("TEST 6: University with Invalid Scores (Should NOT be publishable)")
    print("="*60)

    validator = UniversityValidator()

    university = MockUniversity(
        name="Invalid Scores University",
        sat_optional=False,  # Scores are required
        sat_min=0,           # Invalid - 0 score
        act_min=None,        # Invalid - None when required
        cgpa_min=3.5         # Valid
    )

    programs = [MockProgram()]
    pricing_rules = [MockPricingRule()]
    athletics = [MockAthletics()]

    summary = validator.validate_university_for_publishing(
        university=university,
        programs=programs,
        pricing_rules=pricing_rules,
        athletics=athletics
    )

    print(f"University: {university.name}")
    print(validator.get_validation_summary_text(summary))
    print()


def main():
    """Run all validation tests."""
    print("University Validator - Example Usage")
    print("This demonstrates the validation logic with mock data\n")

    test_valid_university()
    test_sat_optional_university()
    test_invalid_programs()
    test_invalid_pricing_rules()
    test_no_programs()
    test_university_score_validation()

    print("="*60)
    print("SUMMARY")
    print("="*60)
    print("The UniversityValidator implements the same validation logic as")
    print("the data processing pipeline:")
    print()
    print("✅ University must have valid data (scores if SAT not optional)")
    print("✅ Must have at least 1 program")
    print("✅ Must have at least 1 pricing rule")
    print("✅ ≥90% of programs must be valid")
    print("✅ 100% of pricing rules must be valid")
    print("✅ ≥90% of athletics must be valid (if any exist)")
    print()
    print("This utility can be used in:")
    print("- API endpoints for real-time validation")
    print("- Background jobs for batch processing")
    print("- Admin interfaces for data quality checks")


if __name__ == "__main__":
    main()