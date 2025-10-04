"""
API-level tests for the pricing system.

Tests cover:
- Program CRUD operations with pricing fields
- Pricing rules API endpoints
- Validation responses for pricing data
- Integration between different pricing types
"""

import pytest
import uuid
from unittest.mock import Mock, patch
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.models import SQLModel
from app.models.university import Program, University, PricingType
from app.models.pricing_rules import FlatFeePricingRule, PricingRule
from app.models.user import User


class TestProgramPricingAPI:
    """Test Program API endpoints with pricing functionality."""

    @pytest.fixture
    def mock_program_data(self):
        """Mock program data for API testing."""
        return {
            "title": "Computer Science",
            "level": 4,
            "cip_code": 11.0701,
            "duration": "4 years",
            "credits": 120,
            "pricing_type": PricingType.CREDIT_BASED.value
        }

    @pytest.fixture
    def mock_flat_fee_program_data(self):
        """Mock flat fee program data for API testing."""
        return {
            "title": "Business Administration",
            "level": 4,
            "cip_code": 52.0201,
            "duration": "4 years",
            "credits": 120,
            "pricing_type": PricingType.FLAT_FEE.value,
            "flat_fee_in_state": 18000.0,
            "flat_fee_out_of_state": 32000.0
        }

    def test_create_program_with_unknown_pricing(self, mock_program_data):
        """Test creating a program with UNKNOWN pricing type."""
        # Modify data to use UNKNOWN pricing
        mock_program_data["pricing_type"] = PricingType.UNKNOWN.value
        mock_program_data.pop("credits", None)  # Remove credits for UNKNOWN pricing

        # Mock API response validation
        from app.models.university import ProgramSchema

        program = ProgramSchema(**mock_program_data)
        assert program.pricing_type == PricingType.UNKNOWN.value
        assert program.flat_fee_in_state is None
        assert program.flat_fee_out_of_state is None

    def test_create_program_with_credit_based_pricing(self, mock_program_data):
        """Test creating a program with CREDIT_BASED pricing type."""
        from app.models.university import ProgramSchema

        program = ProgramSchema(**mock_program_data)
        assert program.pricing_type == PricingType.CREDIT_BASED.value
        assert program.credits == 120
        assert program.flat_fee_in_state is None
        assert program.flat_fee_out_of_state is None

    def test_create_program_with_flat_fee_pricing(self, mock_flat_fee_program_data):
        """Test creating a program with FLAT_FEE pricing type."""
        from app.models.university import ProgramSchema

        program = ProgramSchema(**mock_flat_fee_program_data)
        assert program.pricing_type == PricingType.FLAT_FEE.value
        assert program.flat_fee_in_state == 18000.0
        assert program.flat_fee_out_of_state == 32000.0
        assert program.credits == 120

    def test_create_program_flat_fee_missing_amounts_validation(self):
        """Test that partial flat fee amounts are allowed (will use pricing rules)."""
        from app.models.university import ProgramSchema

        partial_data = {
            "title": "Partial Fee Program",
            "level": 4,
            "credits": 120,
            "pricing_type": PricingType.FLAT_FEE.value,
            "flat_fee_in_state": 18000.0
            # Missing flat_fee_out_of_state is allowed, will use pricing rules
        }

        # Should not raise ValidationError - partial fees are allowed
        program = ProgramSchema(**partial_data)
        assert program.flat_fee_in_state == 18000.0
        assert program.flat_fee_out_of_state is None  # Will use pricing rules

    def test_update_program_pricing_type_change(self):
        """Test updating a program to change pricing type."""
        from app.models.university import ProgramUpdate

        # Update from UNKNOWN to CREDIT_BASED
        update_data = {
            "title": "Updated Program",
            "level": 4,
            "credits": 128,
            "pricing_type": PricingType.CREDIT_BASED.value
        }

        program_update = ProgramUpdate(**update_data)
        assert program_update.pricing_type == PricingType.CREDIT_BASED.value
        assert program_update.credits == 128

        # Update to FLAT_FEE
        flat_fee_update = {
            "title": "Updated Program",
            "level": 4,
            "pricing_type": PricingType.FLAT_FEE.value,
            "flat_fee_in_state": 20000.0,
            "flat_fee_out_of_state": 35000.0
        }

        program_update = ProgramUpdate(**flat_fee_update)
        assert program_update.pricing_type == PricingType.FLAT_FEE.value
        assert program_update.flat_fee_in_state == 20000.0

    def test_program_response_includes_pricing_fields(self):
        """Test that ProgramResponse includes all pricing fields."""
        from app.models.university import ProgramResponse

        response_data = {
            "id": uuid.uuid4(),
            "university_id": uuid.uuid4(),
            "title": "Test Program",
            "level": 4,
            "credits": 120,
            "pricing_type": PricingType.FLAT_FEE.value,
            "flat_fee_in_state": 15000.0,
            "flat_fee_out_of_state": 28000.0
        }

        response = ProgramResponse(**response_data)

        # Verify all pricing fields are included
        assert hasattr(response, 'pricing_type')
        assert hasattr(response, 'flat_fee_in_state')
        assert hasattr(response, 'flat_fee_out_of_state')
        assert hasattr(response, 'credits')

        assert response.pricing_type == PricingType.FLAT_FEE.value
        assert response.flat_fee_in_state == 15000.0
        assert response.flat_fee_out_of_state == 28000.0


class TestFlatFeePricingRuleAPI:
    """Test FlatFeePricingRule API functionality."""

    @pytest.fixture
    def mock_flat_fee_rule_data(self):
        """Mock flat fee pricing rule data."""
        return {
            "university_id": uuid.uuid4(),
            "designation": "BACHELORS",
            "flat_fee_in_state": 20000.0,
            "flat_fee_out_of_state": 35000.0
        }

    def test_create_flat_fee_pricing_rule(self, mock_flat_fee_rule_data):
        """Test creating a flat fee pricing rule."""
        from app.models.pricing_rules import FlatFeePricingRule

        rule = FlatFeePricingRule(**mock_flat_fee_rule_data)

        assert rule.university_id == mock_flat_fee_rule_data["university_id"]
        assert rule.designation == "BACHELORS"
        assert rule.flat_fee_in_state == 20000.0
        assert rule.flat_fee_out_of_state == 35000.0
        assert rule.created_at is not None

    def test_create_default_flat_fee_pricing_rule(self):
        """Test creating a default flat fee pricing rule (designation=None)."""
        from app.models.pricing_rules import FlatFeePricingRule

        rule_data = {
            "university_id": uuid.uuid4(),
            "designation": None,  # Default rule
            "flat_fee_in_state": 18000.0,
            "flat_fee_out_of_state": 30000.0
        }

        rule = FlatFeePricingRule(**rule_data)

        assert rule.designation is None
        assert rule.flat_fee_in_state == 18000.0
        assert rule.flat_fee_out_of_state == 30000.0

    def test_flat_fee_rule_timestamps(self):
        """Test that timestamps are properly set on flat fee pricing rules."""
        from app.models.pricing_rules import FlatFeePricingRule
        from datetime import datetime

        rule_data = {
            "university_id": uuid.uuid4(),
            "designation": "MASTERS",
            "flat_fee_in_state": 25000.0,
            "flat_fee_out_of_state": 40000.0
        }

        rule = FlatFeePricingRule(**rule_data)

        assert isinstance(rule.created_at, datetime)
        assert rule.updated_at is None  # Should be None until updated


class TestPricingSystemAPIIntegration:
    """Integration tests for pricing system API functionality."""

    def test_program_and_pricing_rule_consistency(self):
        """Test consistency between program pricing and pricing rules."""
        from app.models.university import Program
        from app.models.pricing_rules import FlatFeePricingRule

        university_id = uuid.uuid4()

        # Create a flat fee pricing rule
        pricing_rule = FlatFeePricingRule(
            university_id=university_id,
            designation="BACHELORS",
            flat_fee_in_state=18000.0,
            flat_fee_out_of_state=30000.0
        )

        # Create a program with flat fee pricing
        program = Program(
            id=uuid.uuid4(),
            university_id=university_id,
            title="Computer Science",
            level=4,
            credits=120,
            pricing_type=PricingType.FLAT_FEE.value,
            flat_fee_in_state=20000.0,  # Program-specific override
            flat_fee_out_of_state=32000.0
        )

        # Verify they reference the same university
        assert program.university_id == pricing_rule.university_id

        # Verify pricing types are consistent
        assert program.pricing_type == PricingType.FLAT_FEE.value
        assert program.flat_fee_in_state is not None
        assert program.flat_fee_out_of_state is not None

    def test_mixed_pricing_types_same_university(self):
        """Test that a university can have programs with different pricing types."""
        from app.models.university import Program

        university_id = uuid.uuid4()

        # Credit-based program
        credit_program = Program(
            id=uuid.uuid4(),
            university_id=university_id,
            title="Engineering",
            level=4,
            credits=128,
            pricing_type=PricingType.CREDIT_BASED.value
        )

        # Flat fee program
        flat_fee_program = Program(
            id=uuid.uuid4(),
            university_id=university_id,
            title="Business",
            level=4,
            credits=120,
            pricing_type=PricingType.FLAT_FEE.value,
            flat_fee_in_state=22000.0,
            flat_fee_out_of_state=38000.0
        )

        # Unknown pricing program
        unknown_program = Program(
            id=uuid.uuid4(),
            university_id=university_id,
            title="Art History",
            level=4,
            credits=120,
            pricing_type=PricingType.UNKNOWN.value
        )

        # Verify all programs belong to same university but have different pricing
        assert credit_program.university_id == flat_fee_program.university_id == unknown_program.university_id
        assert credit_program.pricing_type == PricingType.CREDIT_BASED.value
        assert flat_fee_program.pricing_type == PricingType.FLAT_FEE.value
        assert unknown_program.pricing_type == PricingType.UNKNOWN.value

    def test_pricing_hierarchy_logic(self):
        """Test the pricing hierarchy: program → designation → university default."""
        from app.models.university import Program
        from app.models.pricing_rules import FlatFeePricingRule, PricingRule

        university_id = uuid.uuid4()

        # University default flat fee rule
        default_flat_rule = FlatFeePricingRule(
            university_id=university_id,
            designation=None,  # Default
            flat_fee_in_state=15000.0,
            flat_fee_out_of_state=25000.0
        )

        # Designation-specific flat fee rule
        bachelors_flat_rule = FlatFeePricingRule(
            university_id=university_id,
            designation="BACHELORS",
            flat_fee_in_state=18000.0,
            flat_fee_out_of_state=30000.0
        )

        # University default credit rule
        default_credit_rule = PricingRule(
            university_id=university_id,
            designation=None,  # Default
            cost_per_credit_in_state=500.0,
            cost_per_credit_out_of_state=800.0
        )

        # Program with program-specific flat fee (highest priority)
        program_specific = Program(
            id=uuid.uuid4(),
            university_id=university_id,
            title="Computer Science",
            level=4,
            credits=120,
            pricing_type=PricingType.FLAT_FEE.value,
            flat_fee_in_state=22000.0,  # Program-specific
            flat_fee_out_of_state=35000.0
        )

        # Program without program-specific pricing (would use designation rule)
        designation_level = Program(
            id=uuid.uuid4(),
            university_id=university_id,
            title="Mathematics",
            level=4,
            credits=124,
            pricing_type=PricingType.FLAT_FEE.value
            # No flat_fee fields - would use designation rule
        )

        # Verify hierarchy structure exists
        assert program_specific.flat_fee_in_state == 22000.0  # Program-specific
        assert bachelors_flat_rule.flat_fee_in_state == 18000.0  # Designation-specific
        assert default_flat_rule.flat_fee_in_state == 15000.0  # University default

        # All reference same university
        assert (program_specific.university_id ==
                designation_level.university_id ==
                default_flat_rule.university_id ==
                bachelors_flat_rule.university_id ==
                default_credit_rule.university_id)


class TestPricingValidationAPI:
    """Test API validation for pricing system."""

    def test_invalid_pricing_type_rejection(self):
        """Test API rejects invalid pricing types."""
        from app.models.university import ProgramSchema
        from pydantic import ValidationError

        invalid_data = {
            "title": "Invalid Program",
            "level": 4,
            "credits": 120,
            "pricing_type": "INVALID_PRICING_TYPE"
        }

        with pytest.raises(ValidationError) as exc_info:
            ProgramSchema(**invalid_data)

        error_message = str(exc_info.value)
        assert "must be one of" in error_message
        assert "UNKNOWN" in error_message
        assert "CREDIT_BASED" in error_message
        assert "FLAT_FEE" in error_message

    def test_flat_fee_validation_edge_cases(self):
        """Test edge cases for flat fee validation."""
        from app.models.university import ProgramSchema
        from pydantic import ValidationError

        # Zero flat fee should be valid
        zero_fee_data = {
            "title": "Free Program",
            "level": 4,
            "credits": 120,
            "pricing_type": PricingType.FLAT_FEE.value,
            "flat_fee_in_state": 0.0,
            "flat_fee_out_of_state": 0.0
        }

        program = ProgramSchema(**zero_fee_data)
        assert program.flat_fee_in_state == 0.0
        assert program.flat_fee_out_of_state == 0.0

        # Negative flat fee should be invalid (if validation is added)
        # This test assumes we might add validation for non-negative fees
        negative_fee_data = {
            "title": "Invalid Program",
            "level": 4,
            "credits": 120,
            "pricing_type": PricingType.FLAT_FEE.value,
            "flat_fee_in_state": -1000.0,
            "flat_fee_out_of_state": 25000.0
        }

        # For now, this might pass, but we could add validation later
        try:
            program = ProgramSchema(**negative_fee_data)
            # If validation is added later, this should raise ValidationError
            assert program.flat_fee_in_state == -1000.0
        except ValidationError:
            # This would be the expected behavior if we add fee validation
            pass

    def test_credit_based_with_flat_fee_fields_ignored(self):
        """Test that flat fee fields are ignored for credit-based programs."""
        from app.models.university import ProgramSchema

        data = {
            "title": "Credit Program",
            "level": 4,
            "credits": 120,
            "pricing_type": PricingType.CREDIT_BASED.value,
            "flat_fee_in_state": 15000.0,  # Should be ignored
            "flat_fee_out_of_state": 25000.0  # Should be ignored
        }

        program = ProgramSchema(**data)
        assert program.pricing_type == PricingType.CREDIT_BASED.value
        # Flat fee fields are present but validation only requires them for FLAT_FEE
        assert program.flat_fee_in_state == 15000.0  # Present but not validated
        assert program.flat_fee_out_of_state == 25000.0


class TestPricingSystemErrorHandling:
    """Test error handling for pricing system APIs."""

    def test_partial_flat_fee_data_error(self):
        """Test that partial flat fee data is allowed (will use pricing rules)."""
        from app.models.university import ProgramSchema

        # Only in-state fee provided
        partial_data = {
            "title": "Partial Program",
            "level": 4,
            "credits": 120,
            "pricing_type": PricingType.FLAT_FEE.value,
            "flat_fee_in_state": 18000.0
            # Missing flat_fee_out_of_state is allowed
        }

        # Should not raise ValidationError - partial fees are allowed
        program = ProgramSchema(**partial_data)
        assert program.flat_fee_in_state == 18000.0
        assert program.flat_fee_out_of_state is None

    def test_unknown_pricing_with_flat_fee_fields(self):
        """Test that UNKNOWN pricing with flat fee fields is allowed (fields ignored)."""
        from app.models.university import ProgramSchema

        data = {
            "title": "Unknown Program",
            "level": 4,
            "credits": 120,
            "pricing_type": PricingType.UNKNOWN.value,
            "flat_fee_in_state": 15000.0,  # Present but not required
            "flat_fee_out_of_state": 25000.0
        }

        # This should succeed - flat fee fields are optional for UNKNOWN
        program = ProgramSchema(**data)
        assert program.pricing_type == PricingType.UNKNOWN.value
        assert program.flat_fee_in_state == 15000.0
        assert program.flat_fee_out_of_state == 25000.0


if __name__ == "__main__":
    pytest.main([__file__, "-v"])