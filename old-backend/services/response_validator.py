from typing import Any
from uuid import UUID

from pydantic import ValidationError
from sqlmodel import Session, select

from app.models.question import Question
from app.models.test_response import MCQResponse, ParagraphMCQResponse
from app.seeds.question_content_models import (
    VisualType,
)


class ValidationResult:
    """Result of response validation."""

    def __init__(
        self,
        is_valid: bool,
        errors: list[str] = None,
        response_data: dict[str, Any] = None,
    ):
        self.is_valid = is_valid
        self.errors = errors or []
        self.response_data = response_data


class ResponseValidator:
    """Service for validating different response types."""

    def __init__(self):
        self.visual_type_to_response_map = {
            VisualType.MCQ: MCQResponse,
            VisualType.PARAGRAPH_MCQ: ParagraphMCQResponse,
        }

    def validate_response(
        self, db: Session, question_id: UUID, response_data: dict[str, Any]
    ) -> ValidationResult:
        """
        Validate response data against question requirements.

        Args:
            db: Database session
            question_id: ID of the question being answered
            response_data: Raw response data to validate

        Returns:
            ValidationResult with validation status and any errors
        """
        try:
            # Get the question to determine visual type
            question = self._get_question(db, question_id)
            if not question:
                return ValidationResult(False, ["Question not found"])

            # Get question visual type from content
            visual_type = self._get_question_visual_type(question)
            if not visual_type:
                return ValidationResult(
                    False, ["Could not determine question visual type"]
                )

            # Check response type compatibility
            compatibility_result = self._check_response_compatibility(
                visual_type, response_data
            )
            if not compatibility_result.is_valid:
                return compatibility_result

            # Validate response structure
            structure_result = self._validate_response_structure(
                visual_type, response_data
            )
            if not structure_result.is_valid:
                return structure_result

            # Validate business rules
            business_result = self._validate_business_rules(question, response_data)
            if not business_result.is_valid:
                return business_result

            return ValidationResult(True, response_data=response_data)

        except Exception as e:
            return ValidationResult(False, [f"Validation error: {str(e)}"])

    def _get_question(self, db: Session, question_id: UUID) -> Question | None:
        """Get question from database."""
        statement = select(Question).where(Question.id == question_id)
        return db.exec(statement).first()

    def _get_question_visual_type(self, question: Question) -> VisualType | None:
        """Extract visual type from question content."""
        if not question.content:
            return None

        visual_type_str = question.content.get("visual_type")
        if not visual_type_str:
            return None

        try:
            return VisualType(visual_type_str)
        except ValueError:
            return None

    def _check_response_compatibility(
        self, visual_type: VisualType, response_data: dict[str, Any]
    ) -> ValidationResult:
        """Check if response type is compatible with question visual type."""
        response_visual_type_str = response_data.get("qType")
        if not response_visual_type_str:
            return ValidationResult(False, ["Response must include 'qType' field"])

        try:
            response_visual_type = VisualType(response_visual_type_str)
        except ValueError:
            return ValidationResult(
                False, [f"Invalid response visual type: {response_visual_type_str}"]
            )

        if response_visual_type != visual_type:
            return ValidationResult(
                False,
                [
                    f"Response type '{response_visual_type}' does not match question type '{visual_type}'"
                ],
            )

        return ValidationResult(True)

    def _validate_response_structure(
        self, visual_type: VisualType, response_data: dict[str, Any]
    ) -> ValidationResult:
        """Validate response data structure using Pydantic models."""
        response_class = self.visual_type_to_response_map.get(visual_type)
        if not response_class:
            return ValidationResult(
                False, [f"No response validator for visual type: {visual_type}"]
            )

        try:
            # Validate using Pydantic model
            validated_response = response_class(**response_data)
            return ValidationResult(True, response_data=validated_response.model_dump())
        except ValidationError as e:
            errors = []
            for error in e.errors():
                field = ".".join(str(loc) for loc in error["loc"])
                errors.append(f"Field '{field}': {error['msg']}")
            return ValidationResult(False, errors)

    def _validate_business_rules(
        self, question: Question, response_data: dict[str, Any]
    ) -> ValidationResult:
        """Validate business rules specific to question types."""
        visual_type = self._get_question_visual_type(question)
        errors = []

        if visual_type in [VisualType.MCQ, VisualType.PARAGRAPH_MCQ]:
            errors.extend(self._validate_mcq_business_rules(question, response_data))

        if errors:
            return ValidationResult(False, errors)

        return ValidationResult(True)

    def _validate_mcq_business_rules(
        self, question: Question, response_data: dict[str, Any]
    ) -> list[str]:
        """Validate MCQ-specific business rules."""
        errors = []

        # Get selected options
        selected_options = response_data.get("ans", [])
        if not isinstance(selected_options, list):
            errors.append("Selected options must be a list")
            return errors

        # Get question content to check option bounds
        try:
            question_content = question.content
            options = question_content.get("options", [])

            if not options:
                errors.append("Question has no options defined")
                return errors

            # Validate option indices are within bounds
            for option_idx in selected_options:
                if not isinstance(option_idx, int):
                    errors.append(
                        f"Option index must be integer, got: {type(option_idx)}"
                    )
                elif option_idx < 0 or option_idx >= len(options):
                    errors.append(
                        f"Option index {option_idx} is out of range (0-{len(options) - 1})"
                    )

            # Check for duplicate selections
            if len(selected_options) != len(set(selected_options)):
                errors.append("Duplicate option selections are not allowed")

            # Validate at least one option is selected
            if len(selected_options) == 0:
                errors.append("At least one option must be selected")

        except Exception as e:
            errors.append(f"Error validating MCQ options: {str(e)}")

        return errors

    def get_supported_response_types(self) -> list[str]:
        """Get list of supported response types."""
        return [vt.value for vt in self.visual_type_to_response_map.keys()]

    def is_response_type_supported(self, visual_type: str) -> bool:
        """Check if a response type is supported."""
        try:
            vt = VisualType(visual_type)
            return vt in self.visual_type_to_response_map
        except ValueError:
            return False


# Global instance
response_validator = ResponseValidator()
