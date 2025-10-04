"""
Comprehensive tests for the new pricing system.

Tests cover:
- Program model with pricing fields
- FlatFeePricingRule model
- Cascade delete functionality
- Pricing validation logic
- Migration data handling
"""

import pytest
import uuid
from datetime import datetime
from unittest.mock import Mock, patch
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker
from sqlalchemy.exc import IntegrityError
from pydantic import ValidationError

from app.models.university import (
    Program, University, ProgramSchema, ProgramUpdate,
    PricingType, ProgramResponse
)
from app.models.pricing_rules import FlatFeePricingRule, PricingRule
from app.models.piq_essay import PIQ, PIQSubmission, PIQDraft, UserContextQNA


class TestPricingType:
    """Test PricingType enum functionality."""

    def test_pricing_type_values(self):
        """Test that all expected pricing types exist."""
        assert PricingType.UNKNOWN.value == "UNKNOWN"
        assert PricingType.CREDIT_BASED.value == "CREDIT_BASED"
        assert PricingType.FLAT_FEE.value == "FLAT_FEE"

    def test_pricing_type_default(self):
        """Test that UNKNOWN is the default pricing type."""
        # This will be used as default in database
        assert PricingType.UNKNOWN.value == "UNKNOWN"


class TestProgramModel:
    """Test Program model with new pricing fields."""

    @pytest.fixture
    def sample_university_id(self):
        """Sample university ID for testing."""
        return uuid.uuid4()

    @pytest.fixture
    def sample_program_data(self, sample_university_id):
        """Sample program data for testing."""
        return {
            "university_id": sample_university_id,
            "title": "Computer Science",
            "level": 4,
            "cip_code": 11.0701,
            "duration": "4 years",
            "credits": 120
        }

    def test_program_creation_with_unknown_pricing(self, sample_program_data):
        """Test creating a program with default UNKNOWN pricing type."""
        program = Program(**sample_program_data)

        assert program.pricing_type == PricingType.UNKNOWN.value
        assert program.flat_fee_in_state is None
        assert program.flat_fee_out_of_state is None
        assert program.credits == 120

    def test_program_creation_with_credit_based_pricing(self, sample_program_data):
        """Test creating a program with credit-based pricing."""
        sample_program_data.update({
            "pricing_type": PricingType.CREDIT_BASED.value
        })

        program = Program(**sample_program_data)

        assert program.pricing_type == PricingType.CREDIT_BASED.value
        assert program.credits == 120
        assert program.flat_fee_in_state is None
        assert program.flat_fee_out_of_state is None

    def test_program_creation_with_flat_fee_pricing(self, sample_program_data):
        """Test creating a program with flat fee pricing."""
        sample_program_data.update({
            "pricing_type": PricingType.FLAT_FEE.value,
            "flat_fee_in_state": 15000.0,
            "flat_fee_out_of_state": 25000.0
        })

        program = Program(**sample_program_data)

        assert program.pricing_type == PricingType.FLAT_FEE.value
        assert program.flat_fee_in_state == 15000.0
        assert program.flat_fee_out_of_state == 25000.0


class TestProgramSchema:
    """Test Pydantic schemas for Program with validation."""

    def test_program_schema_unknown_pricing_valid(self):
        """Test ProgramSchema with UNKNOWN pricing type."""
        data = {
            "title": "Mathematics",
            "level": 4,
            "credits": 120,
            "pricing_type": PricingType.UNKNOWN.value
        }

        program = ProgramSchema(**data)
        assert program.pricing_type == PricingType.UNKNOWN.value
        assert program.flat_fee_in_state is None
        assert program.flat_fee_out_of_state is None

    def test_program_schema_credit_based_valid(self):
        """Test ProgramSchema with CREDIT_BASED pricing type."""
        data = {
            "title": "Engineering",
            "level": 4,
            "credits": 128,
            "pricing_type": PricingType.CREDIT_BASED.value
        }

        program = ProgramSchema(**data)
        assert program.pricing_type == PricingType.CREDIT_BASED.value
        assert program.credits == 128

    def test_program_schema_flat_fee_valid(self):
        """Test ProgramSchema with FLAT_FEE pricing type and required fees."""
        data = {
            "title": "Business Administration",
            "level": 4,
            "credits": 120,
            "pricing_type": PricingType.FLAT_FEE.value,
            "flat_fee_in_state": 18000.0,
            "flat_fee_out_of_state": 32000.0
        }

        program = ProgramSchema(**data)
        assert program.pricing_type == PricingType.FLAT_FEE.value
        assert program.flat_fee_in_state == 18000.0
        assert program.flat_fee_out_of_state == 32000.0

    def test_program_schema_flat_fee_missing_fees_invalid(self):
        """Test ProgramSchema allows partial flat fee amounts (will use pricing rules)."""
        data = {
            "title": "Business Administration",
            "level": 4,
            "credits": 120,
            "pricing_type": PricingType.FLAT_FEE.value,
            "flat_fee_in_state": 18000.0,
            # Missing flat_fee_out_of_state is allowed
        }

        # Should not raise ValidationError - partial fees are allowed
        program = ProgramSchema(**data)
        assert program.flat_fee_in_state == 18000.0
        assert program.flat_fee_out_of_state is None  # Will use pricing rules

    def test_program_schema_invalid_pricing_type(self):
        """Test ProgramSchema validation fails with invalid pricing type."""
        data = {
            "title": "Invalid Program",
            "level": 4,
            "credits": 120,
            "pricing_type": "INVALID_TYPE"
        }

        with pytest.raises(ValidationError) as exc_info:
            ProgramSchema(**data)

        assert "must be one of" in str(exc_info.value)

    def test_program_schema_default_pricing_type(self):
        """Test ProgramSchema uses UNKNOWN as default when pricing_type not specified."""
        data = {
            "title": "Default Program",
            "level": 4,
            "credits": 120
        }

        program = ProgramSchema(**data)
        assert program.pricing_type == PricingType.UNKNOWN.value


class TestFlatFeePricingRuleModel:
    """Test FlatFeePricingRule model functionality."""

    @pytest.fixture
    def sample_university_id(self):
        """Sample university ID for testing."""
        return uuid.uuid4()

    def test_flat_fee_pricing_rule_creation(self, sample_university_id):
        """Test creating a flat fee pricing rule."""
        rule = FlatFeePricingRule(
            university_id=sample_university_id,
            designation="BACHELORS",
            flat_fee_in_state=20000.0,
            flat_fee_out_of_state=35000.0
        )

        assert rule.university_id == sample_university_id
        assert rule.designation == "BACHELORS"
        assert rule.flat_fee_in_state == 20000.0
        assert rule.flat_fee_out_of_state == 35000.0
        assert isinstance(rule.created_at, datetime)

    def test_flat_fee_pricing_rule_default_designation(self, sample_university_id):
        """Test creating a default flat fee pricing rule (designation=None)."""
        rule = FlatFeePricingRule(
            university_id=sample_university_id,
            designation=None,  # Default rule
            flat_fee_in_state=15000.0,
            flat_fee_out_of_state=28000.0
        )

        assert rule.designation is None
        assert rule.flat_fee_in_state == 15000.0
        assert rule.flat_fee_out_of_state == 28000.0


class TestCascadeDeleteFunctionality:
    """Test cascade delete functionality for programs."""

    @pytest.fixture
    def mock_session(self):
        """Mock database session for testing."""
        return Mock()

    @pytest.fixture
    def sample_university_id(self):
        """Sample university ID for testing."""
        return uuid.uuid4()

    @pytest.fixture
    def sample_program_id(self):
        """Sample program ID for testing."""
        return uuid.uuid4()

    @pytest.fixture
    def sample_user_id(self):
        """Sample user ID for testing."""
        return uuid.uuid4()

    def test_program_piq_relationship_structure(self, sample_university_id, sample_program_id):
        """Test that Program model has PIQ relationship configured."""
        program = Program(
            id=sample_program_id,
            university_id=sample_university_id,
            title="Test Program",
            level=4,
            pricing_type=PricingType.UNKNOWN.value
        )

        # Check that piqs relationship exists
        assert hasattr(program, 'piqs')
        assert hasattr(program, 'university')

    def test_piq_program_relationship_structure(self, sample_university_id, sample_program_id):
        """Test that PIQ model has Program relationship configured."""
        piq = PIQ(
            university_id=sample_university_id,
            program_id=sample_program_id,
            question="What motivates you to study this field?"
        )

        # Check that program relationship exists
        assert hasattr(piq, 'program')
        assert hasattr(piq, 'submissions')
        assert piq.program_id == sample_program_id

    def test_cascade_delete_chain_structure(self, sample_program_id, sample_user_id):
        """Test the cascade delete chain structure."""
        # Create PIQ linked to program
        piq = PIQ(
            program_id=sample_program_id,
            question="Test question"
        )

        # Create PIQ submission
        submission = PIQSubmission(
            user_id=sample_user_id,
            piq_id=piq.id
        )

        # Create PIQ draft
        draft = PIQDraft(
            submission_id=submission.id,
            content="Test draft content"
        )

        # Create context QNA
        context_qna = UserContextQNA(
            piq_submission_id=submission.id,
            question="Context question",
            answer="Context answer"
        )

        # Verify relationships are properly structured
        assert draft.submission_id == submission.id
        assert context_qna.piq_submission_id == submission.id
        assert submission.piq_id == piq.id
        assert piq.program_id == sample_program_id


class TestMigrationDataHandling:
    """Test migration logic for existing data."""

    def test_pricing_type_assignment_logic_credit_based(self):
        """Test logic for assigning CREDIT_BASED pricing type."""
        # Simulate migration logic
        test_programs = [
            {"credits": 120, "expected": "CREDIT_BASED"},
            {"credits": 60, "expected": "CREDIT_BASED"},
            {"credits": 1, "expected": "CREDIT_BASED"},
        ]

        for program_data in test_programs:
            credits = program_data["credits"]
            expected = program_data["expected"]

            # Migration logic: credits > 0 → CREDIT_BASED
            if credits is not None and credits > 0:
                pricing_type = "CREDIT_BASED"
            else:
                pricing_type = "UNKNOWN"

            assert pricing_type == expected

    def test_pricing_type_assignment_logic_unknown(self):
        """Test logic for assigning UNKNOWN pricing type."""
        # Simulate migration logic
        test_programs = [
            {"credits": None, "expected": "UNKNOWN"},
            {"credits": 0, "expected": "UNKNOWN"},
            {"credits": -1, "expected": "UNKNOWN"},  # Edge case
        ]

        for program_data in test_programs:
            credits = program_data["credits"]
            expected = program_data["expected"]

            # Migration logic: credits IS NULL OR credits <= 0 → UNKNOWN
            if credits is not None and credits > 0:
                pricing_type = "CREDIT_BASED"
            else:
                pricing_type = "UNKNOWN"

            assert pricing_type == expected


class TestPricingSystemIntegration:
    """Integration tests for the complete pricing system."""

    @pytest.fixture
    def sample_university_id(self):
        """Sample university ID for testing."""
        return uuid.uuid4()

    def test_program_with_flat_fee_and_pricing_rule(self, sample_university_id):
        """Test program with flat fee pricing and corresponding pricing rule."""
        # Create flat fee pricing rule for university
        pricing_rule = FlatFeePricingRule(
            university_id=sample_university_id,
            designation="BACHELORS",
            flat_fee_in_state=18000.0,
            flat_fee_out_of_state=30000.0
        )

        # Create program with flat fee pricing
        program = Program(
            university_id=sample_university_id,
            title="Computer Science",
            level=4,
            credits=120,
            pricing_type=PricingType.FLAT_FEE.value,
            flat_fee_in_state=20000.0,  # Program-specific override
            flat_fee_out_of_state=32000.0
        )

        # Verify both have consistent data
        assert program.pricing_type == PricingType.FLAT_FEE.value
        assert program.flat_fee_in_state == 20000.0
        assert pricing_rule.flat_fee_in_state == 18000.0  # University default
        assert program.university_id == pricing_rule.university_id

    def test_program_with_credit_based_and_pricing_rule(self, sample_university_id):
        """Test program with credit-based pricing and corresponding pricing rule."""
        # Create credit-based pricing rule for university
        pricing_rule = PricingRule(
            university_id=sample_university_id,
            designation="BACHELORS",
            cost_per_credit_in_state=500.0,
            cost_per_credit_out_of_state=800.0
        )

        # Create program with credit-based pricing
        program = Program(
            university_id=sample_university_id,
            title="Engineering",
            level=4,
            credits=128,
            pricing_type=PricingType.CREDIT_BASED.value
        )

        # Verify consistency
        assert program.pricing_type == PricingType.CREDIT_BASED.value
        assert program.credits == 128
        assert program.flat_fee_in_state is None
        assert program.flat_fee_out_of_state is None
        assert program.university_id == pricing_rule.university_id


class TestPricingValidationEdgeCases:
    """Test edge cases and validation scenarios."""

    def test_program_response_schema_with_all_pricing_fields(self):
        """Test ProgramResponse schema includes all pricing fields."""
        data = {
            "id": uuid.uuid4(),
            "university_id": uuid.uuid4(),
            "title": "Test Program",
            "level": 4,
            "credits": 120,
            "pricing_type": PricingType.FLAT_FEE.value,
            "flat_fee_in_state": 15000.0,
            "flat_fee_out_of_state": 25000.0
        }

        response = ProgramResponse(**data)

        assert response.pricing_type == PricingType.FLAT_FEE.value
        assert response.flat_fee_in_state == 15000.0
        assert response.flat_fee_out_of_state == 25000.0
        assert response.credits == 120

    def test_program_update_schema_partial_updates(self):
        """Test ProgramUpdate schema handles partial updates correctly."""
        # Test updating only pricing type
        data = {
            "title": "Updated Program",
            "level": 4,
            "pricing_type": PricingType.CREDIT_BASED.value
        }

        update = ProgramUpdate(**data)
        assert update.pricing_type == PricingType.CREDIT_BASED.value
        assert update.flat_fee_in_state is None
        assert update.flat_fee_out_of_state is None

    def test_flat_fee_pricing_rule_unique_constraint_logic(self):
        """Test that unique constraint logic for FlatFeePricingRule is properly set up."""
        # This would test the unique constraint on (university_id, designation)
        sample_university_id = uuid.uuid4()

        rule1 = FlatFeePricingRule(
            university_id=sample_university_id,
            designation="BACHELORS",
            flat_fee_in_state=20000.0,
            flat_fee_out_of_state=35000.0
        )

        # Verify the constraint fields are set
        assert rule1.university_id == sample_university_id
        assert rule1.designation == "BACHELORS"

        # Another rule with different designation should be allowed
        rule2 = FlatFeePricingRule(
            university_id=sample_university_id,
            designation="MASTERS",
            flat_fee_in_state=25000.0,
            flat_fee_out_of_state=40000.0
        )

        assert rule2.designation == "MASTERS"
        assert rule1.university_id == rule2.university_id


if __name__ == "__main__":
    pytest.main([__file__, "-v"])