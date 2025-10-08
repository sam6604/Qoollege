"""
University and Programs Data Validator Utility

This module provides validation functionality for university data that mirrors
the validation strategy used in the data processing pipeline. It can be used
both in API endpoints and standalone scripts.

The validation follows these rules:
1. University data validation with SAT optional logic
2. Program validation with 90% threshold
3. Publishing criteria: university valid AND programs ≥90% valid

Note: Pricing validation has been removed. Pricing type (CREDIT_BASED/FLAT_FEE)
must be set but pricing calculation is handled separately.
"""

from typing import Dict, List, Any, Tuple, Optional
from dataclasses import dataclass
from enum import Enum

from app.models.university import University, Program


class ValidationResult(str, Enum):
    VALID = "VALID"
    INVALID = "INVALID"


@dataclass
class FieldValidation:
    field_name: str
    is_valid: bool
    error_message: Optional[str] = None


@dataclass
class EntityValidationResult:
    is_valid: bool
    failed_fields: List[str]
    field_validations: List[FieldValidation]
    validation_status: ValidationResult


@dataclass
class DetailedValidationItem:
    entity_type: str  # 'program'
    entity_id: str
    entity_name: str
    is_valid: bool
    failed_fields: List[str]
    field_validations: List[FieldValidation]


@dataclass
class UniversityValidationSummary:
    university_valid: bool
    university_failed_fields: List[str]
    university_field_validations: List[FieldValidation]
    programs_count: int
    valid_programs_count: int
    programs_validity_ratio: float
    can_be_published: bool
    failed_criteria: List[str]
    # Detailed breakdowns
    program_details: List[DetailedValidationItem]


class UniversityValidator:
    """
    University validation utility that implements the same validation logic
    as the data processing pipeline but designed for use within the backend API.
    """

    def __init__(self):
        # Define university fields to validate - mirrors validator.py logic
        self.university_required_fields = {
            'sat_min': 'number',             # must be non-zero
            'act_min': 'number',             # must be non-zero
            'cgpa_min': 'number',            # must be non-zero
        }

        # Define program fields to validate
        self.program_required_fields = {
            'title': 'string',        # str - must have meaningful value
            'level': 'number',        # int - must be non-zero
            'credits': 'number',      # float - must be non-zero
        }

        # Validation thresholds - matches validator.py
        self.PROGRAM_VALIDITY_THRESHOLD = 0.90  # 90% of programs must be valid

    def validate_field_value_strict(self, value: Any, field_type: str) -> bool:
        """
        Validate a field value with strict rules (cannot be None, used for required fields).
        Mirrors the logic from validator.py validate_field_value_strict method.

        Args:
            value: The value to validate
            field_type: Either 'string', 'number', or 'boolean'

        Returns:
            bool: True if valid, False if invalid
        """
        # Strict validation - None is not acceptable
        if value is None:
            return False

        if field_type == 'string':
            # String should not be empty or just whitespace
            if isinstance(value, str):
                return value.strip() != ""
            else:
                # Convert to string and check
                return str(value).strip() != ""

        elif field_type == 'number':
            # Number should not be 0 and must be valid
            if isinstance(value, (int, float)):
                return value != 0
            else:
                # Try to convert to number
                try:
                    num_value = float(value)
                    return num_value != 0
                except (ValueError, TypeError):
                    return False

        elif field_type == 'boolean':
            # Boolean should be True or False (not None in strict mode)
            return isinstance(value, bool)

        return False

    def validate_university_data(self, university: University) -> EntityValidationResult:
        """
        Validate required columns in university data.

        Special rule: If sat_optional is True, skip validation of sat_min, act_min, and cgpa_min entirely.
        Mirrors validator.py validate_university_data method.

        Args:
            university: University model instance

        Returns:
            EntityValidationResult with validation details
        """
        failed_fields = []
        field_validations = []
        sat_optional = university.sat_optional

        for field_name, field_type in self.university_required_fields.items():
            # Skip validation of minimum score fields if SAT is optional
            if sat_optional and field_name in ['sat_min', 'act_min', 'cgpa_min']:
                field_validations.append(FieldValidation(
                    field_name=field_name,
                    is_valid=True,
                    error_message="Skipped due to SAT optional"
                ))
                continue

            field_value = getattr(university, field_name, None)

            # Validate strictly - they should have meaningful data
            is_field_valid = self.validate_field_value_strict(field_value, field_type)

            if not is_field_valid:
                failed_fields.append(field_name)
                field_validations.append(FieldValidation(
                    field_name=field_name,
                    is_valid=False,
                    error_message=f"Field {field_name} is missing or invalid (value: {field_value})"
                ))
            else:
                field_validations.append(FieldValidation(
                    field_name=field_name,
                    is_valid=True
                ))

        is_valid = len(failed_fields) == 0
        return EntityValidationResult(
            is_valid=is_valid,
            failed_fields=failed_fields,
            field_validations=field_validations,
            validation_status=ValidationResult.VALID if is_valid else ValidationResult.INVALID
        )

    def validate_program_data(self, program: Program) -> EntityValidationResult:
        """
        Validate program fields based on pricing type.
        - For FLAT_FEE programs: title, level required; credits ignored; flat fees checked if present
        - For other programs: title, level, credits required
        Mirrors validator.py validate_program_data method with flat fee support.

        Args:
            program: Program model instance

        Returns:
            EntityValidationResult with validation details
        """
        failed_fields = []
        field_validations = []

        # Get pricing type, default to UNKNOWN if not set
        pricing_type = getattr(program, 'pricing_type', 'UNKNOWN')

        # Validate pricing type - UNKNOWN is invalid
        if pricing_type == 'UNKNOWN':
            failed_fields.append('pricing_type')
            field_validations.append(FieldValidation(
                field_name='pricing_type',
                is_valid=False,
                error_message=f"Field pricing_type is UNKNOWN - must be CREDIT_BASED or FLAT_FEE (value: {pricing_type})"
            ))

        # Define required fields based on pricing type
        if pricing_type == 'FLAT_FEE':
            # For flat fee programs, credits is not required
            required_fields = {
                'title': 'string',
                'level': 'number'
            }

            # Validate flat fee fields if they are present (they can be null for flat fee programs)
            flat_fee_in_state = getattr(program, 'flat_fee_in_state', None)
            flat_fee_out_of_state = getattr(program, 'flat_fee_out_of_state', None)

            # If flat fees are provided, they must be valid positive numbers
            if flat_fee_in_state is not None:
                if not self.validate_field_value_strict(flat_fee_in_state, 'number'):
                    failed_fields.append('flat_fee_in_state')
                    field_validations.append(FieldValidation(
                        field_name='flat_fee_in_state',
                        is_valid=False,
                        error_message=f"Field flat_fee_in_state is invalid (value: {flat_fee_in_state})"
                    ))
                else:
                    field_validations.append(FieldValidation(
                        field_name='flat_fee_in_state',
                        is_valid=True
                    ))

            if flat_fee_out_of_state is not None:
                if not self.validate_field_value_strict(flat_fee_out_of_state, 'number'):
                    failed_fields.append('flat_fee_out_of_state')
                    field_validations.append(FieldValidation(
                        field_name='flat_fee_out_of_state',
                        is_valid=False,
                        error_message=f"Field flat_fee_out_of_state is invalid (value: {flat_fee_out_of_state})"
                    ))
                else:
                    field_validations.append(FieldValidation(
                        field_name='flat_fee_out_of_state',
                        is_valid=True
                    ))

        elif pricing_type == 'CREDIT_BASED':
            # For credit-based programs, use traditional validation
            required_fields = self.program_required_fields
        else:
            # For invalid pricing types (UNKNOWN), no additional field validation
            # The pricing_type validation above will already mark program as invalid
            required_fields = {}

        # Validate required fields
        for field_name, field_type in required_fields.items():
            field_value = getattr(program, field_name, None)

            # Validate all listed fields strictly
            is_field_valid = self.validate_field_value_strict(field_value, field_type)

            if not is_field_valid:
                failed_fields.append(field_name)
                field_validations.append(FieldValidation(
                    field_name=field_name,
                    is_valid=False,
                    error_message=f"Field {field_name} is missing or invalid (value: {field_value})"
                ))
            else:
                field_validations.append(FieldValidation(
                    field_name=field_name,
                    is_valid=True
                ))

        is_valid = len(failed_fields) == 0
        return EntityValidationResult(
            is_valid=is_valid,
            failed_fields=failed_fields,
            field_validations=field_validations,
            validation_status=ValidationResult.VALID if is_valid else ValidationResult.INVALID
        )

    def validate_university_for_publishing(
        self,
        university: University,
        programs: List[Program]
    ) -> UniversityValidationSummary:
        """
        Validate if a university meets all criteria for publishing with detailed breakdowns.

        Publishing criteria:
        1. University data is valid (SAT/ACT/CGPA with SAT optional logic)
        2. Has at least one program
        3. At least 90% of programs are valid

        Note: Pricing validation has been removed. Universities with UNKNOWN pricing_type
        should be blocked at a different layer.

        Args:
            university: University model instance
            programs: List of associated programs

        Returns:
            UniversityValidationSummary with complete validation results and detailed breakdowns
        """
        failed_criteria = []

        # 1. Validate university data
        university_validation = self.validate_university_data(university)
        university_valid = university_validation.is_valid

        if not university_valid:
            failed_criteria.append("University data is invalid")

        # 2. Check if has at least 1 program
        programs_count = len(programs)
        if programs_count == 0:
            failed_criteria.append("University has no programs")

        # 3. Validate all programs and collect detailed results
        valid_programs_count = 0
        program_details = []

        for program in programs:
            program_validation = self.validate_program_data(program)

            # Get program identifier and name
            program_id = getattr(program, 'id', 'Unknown ID')
            program_name = getattr(program, 'title', 'Unknown Program')

            program_detail = DetailedValidationItem(
                entity_type='program',
                entity_id=str(program_id),
                entity_name=program_name,
                is_valid=program_validation.is_valid,
                failed_fields=program_validation.failed_fields,
                field_validations=program_validation.field_validations
            )
            program_details.append(program_detail)

            if program_validation.is_valid:
                valid_programs_count += 1

        programs_validity_ratio = valid_programs_count / programs_count if programs_count > 0 else 0

        if programs_validity_ratio < self.PROGRAM_VALIDITY_THRESHOLD:
            failed_criteria.append(f"Programs validity ratio {programs_validity_ratio:.1%} < {self.PROGRAM_VALIDITY_THRESHOLD:.0%}")

        # Determine if can be published (simplified criteria)
        can_be_published = (
            university_valid and
            programs_count > 0 and
            programs_validity_ratio >= self.PROGRAM_VALIDITY_THRESHOLD
        )

        return UniversityValidationSummary(
            university_valid=university_valid,
            university_failed_fields=university_validation.failed_fields,
            university_field_validations=university_validation.field_validations,
            programs_count=programs_count,
            valid_programs_count=valid_programs_count,
            programs_validity_ratio=programs_validity_ratio,
            can_be_published=can_be_published,
            failed_criteria=failed_criteria,
            program_details=program_details
        )

    def get_validation_summary_text(self, summary: UniversityValidationSummary) -> str:
        """
        Generate a human-readable summary of validation results with detailed breakdowns.

        Args:
            summary: UniversityValidationSummary instance

        Returns:
            Formatted string with validation summary and detailed breakdowns
        """
        lines = []
        lines.append(f"University Valid: {'✅' if summary.university_valid else '❌'}")

        # Show university field failures if any
        if not summary.university_valid and summary.university_failed_fields:
            lines.append(f"  Failed Fields: {', '.join(summary.university_failed_fields)}")

        lines.append(f"Programs: {summary.valid_programs_count}/{summary.programs_count} valid ({summary.programs_validity_ratio:.1%})")
        lines.append(f"Can be Published: {'✅' if summary.can_be_published else '❌'}")

        if summary.failed_criteria:
            lines.append("Failed Criteria:")
            for criterion in summary.failed_criteria:
                lines.append(f"  - {criterion}")

        return "\n".join(lines)

    def get_detailed_validation_text(self, summary: UniversityValidationSummary) -> str:
        """
        Generate a detailed breakdown of all validation results including individual item failures.

        Args:
            summary: UniversityValidationSummary instance

        Returns:
            Formatted string with detailed validation breakdown
        """
        lines = []

        # University validation details
        lines.append("📊 DETAILED VALIDATION BREAKDOWN")
        lines.append("=" * 50)

        lines.append(f"\n🏛️  UNIVERSITY VALIDATION: {'✅' if summary.university_valid else '❌'}")
        if not summary.university_valid:
            lines.append(f"   Failed Fields: {', '.join(summary.university_failed_fields)}")
            for field_validation in summary.university_field_validations:
                if not field_validation.is_valid and field_validation.error_message:
                    lines.append(f"     • {field_validation.field_name}: {field_validation.error_message}")

        # Programs validation details
        lines.append(f"\n📚 PROGRAMS VALIDATION: {summary.valid_programs_count}/{summary.programs_count} valid ({summary.programs_validity_ratio:.1%})")

        invalid_programs = [p for p in summary.program_details if not p.is_valid]
        if invalid_programs:
            lines.append(f"   ❌ Invalid Programs ({len(invalid_programs)}):")
            for program in invalid_programs:
                lines.append(f"     • {program.entity_name}")
                if program.failed_fields:
                    lines.append(f"       Failed Fields: {', '.join(program.failed_fields)}")
                    for field_validation in program.field_validations:
                        if not field_validation.is_valid and field_validation.error_message:
                            lines.append(f"         - {field_validation.field_name}: {field_validation.error_message}")

        # Show a sample of valid programs if any
        valid_programs = [p for p in summary.program_details if p.is_valid]
        if valid_programs:
            lines.append(f"   ✅ Valid Programs ({len(valid_programs)}) - Sample:")
            for program in valid_programs[:3]:  # Show first 3 valid programs
                lines.append(f"     • {program.entity_name}")
            if len(valid_programs) > 3:
                lines.append(f"     ... and {len(valid_programs) - 3} more")


        # Final publishing decision
        lines.append(f"\n🎯 PUBLISHING DECISION: {'✅ CAN PUBLISH' if summary.can_be_published else '❌ CANNOT PUBLISH'}")

        if summary.failed_criteria:
            lines.append("   Reasons:")
            for criterion in summary.failed_criteria:
                lines.append(f"     • {criterion}")

        return "\n".join(lines)