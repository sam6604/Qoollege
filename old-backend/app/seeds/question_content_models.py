from enum import Enum
from typing import Literal, Union

from pydantic import BaseModel, Field, validator


class VisualType(str, Enum):
    MCQ = "mcq"
    PARAGRAPH_MCQ = "paragraph_mcq"


class BaseQuestionContent(BaseModel):
    visual_type: VisualType
    question_text: str
    explanation: str | None = None
    hint: str | None = None


class MCQContent(BaseQuestionContent):
    visual_type: Literal[VisualType.MCQ] = VisualType.MCQ
    options: list[str] = Field(..., description="List of options for the MCQ")
    correct_answer: list[int] = Field(
        ..., description="List of indices of correct options (0-based)"
    )

    @validator("correct_answer")
    def validate_correct_answer(cls, v, values):
        if "options" in values:
            num_options = len(values["options"])
            for idx in v:
                if idx < 0 or idx >= num_options:
                    raise ValueError(
                        f"correct_answer index {idx} is out of range (0-{num_options - 1})"
                    )
        return v


class ParagraphMCQContent(BaseQuestionContent):
    visual_type: Literal[VisualType.PARAGRAPH_MCQ] = VisualType.PARAGRAPH_MCQ
    paragraph: list[str] = Field(..., description="Array of paragraph lines")
    options: list[str] = Field(..., description="List of options")
    correct_answer: list[int] = Field(
        ..., description="List of indices of correct options (0-based)"
    )
    line_references: list[int] | None = Field(
        None, description="Line numbers being referenced"
    )

    @validator("correct_answer")
    def validate_correct_answer(cls, v, values):
        if "options" in values:
            num_options = len(values["options"])
            for idx in v:
                if idx < 0 or idx >= num_options:
                    raise ValueError(
                        f"correct_answer index {idx} is out of range (0-{num_options - 1})"
                    )
        return v


QuestionContent = Union[MCQContent, ParagraphMCQContent]


def create_question_content(data: dict) -> QuestionContent:
    """Factory function to create the appropriate question content based on visual_type"""
    visual_type = data.get("visual_type")

    if visual_type == VisualType.MCQ:
        return MCQContent(**data)
    elif visual_type == VisualType.PARAGRAPH_MCQ:
        return ParagraphMCQContent(**data)
    else:
        raise ValueError(f"Unknown visual_type: {visual_type}")
