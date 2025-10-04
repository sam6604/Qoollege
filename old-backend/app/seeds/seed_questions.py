#!/usr/bin/env python3
"""
Question Seeder Script
Reads questions from JSON file and seeds them into the database.
Validates content based on visual_type before insertion.
"""

import json
import os
import sys
from pathlib import Path
from typing import Any

# Add the parent directory to the Python path
sys.path.append(str(Path(__file__).parent.parent.parent))

from sqlmodel import Session, create_engine

from app.core.config import settings
from app.models.question import Question, QuestionCreate
from app.seeds.question_content_models import create_question_content


def validate_and_format_content(content_data: dict) -> dict:
    """
    Validate content based on visual_type and return formatted content.
    Uses the type classes to ensure data integrity.
    """
    try:
        # Create the appropriate content model based on visual_type
        content_model = create_question_content(content_data)

        # Convert back to dict for storage in JSON column
        return content_model.model_dump()
    except ValueError as e:
        raise ValueError(f"Content validation failed: {str(e)}")
    except Exception as e:
        raise Exception(f"Error processing content: {str(e)}")


def load_questions_from_json(file_path: str) -> list[dict[str, Any]]:
    """Load questions from JSON file."""
    if not os.path.exists(file_path):
        raise FileNotFoundError(f"Question seed file not found: {file_path}")

    with open(file_path, encoding="utf-8") as f:
        return json.load(f)


def check_question_exists(session: Session, content: dict) -> bool:
    """Check if a question with similar content already exists."""
    # For now, skip duplicate checking due to JSON column complexity
    # In production, you might want to add a unique constraint or
    # use a different approach for duplicate detection
    return False


def seed_questions(session: Session, questions_data: list[dict[str, Any]]) -> None:
    """Seed questions into the database."""
    success_count = 0
    skip_count = 0
    error_count = 0

    for idx, question_data in enumerate(questions_data):
        try:
            # Extract and validate content
            content_raw = question_data.get("content", {})

            # Check if question already exists
            if check_question_exists(session, content_raw):
                print(f"Question {idx + 1}: Skipped (already exists)")
                skip_count += 1
                continue

            # Validate content based on visual_type
            validated_content = validate_and_format_content(content_raw)

            # Create question object
            question_create = QuestionCreate(
                content=validated_content,
                test_type=question_data["test_type"],
                subject=question_data["subject"],
                category=question_data.get("category"),
                difficulty=question_data["difficulty"],
                tags=question_data.get("tags"),
                status=question_data.get("status", "published"),
                needs_cal=question_data.get("needs_cal", False),
            )

            # Create the question
            question = Question.model_validate(question_create)
            session.add(question)
            session.commit()
            session.refresh(question)

            print(f"Question {idx + 1}: Successfully seeded (ID: {question.id})")
            success_count += 1

        except ValueError as e:
            print(f"Question {idx + 1}: Validation error - {str(e)}")
            error_count += 1
            session.rollback()
        except Exception as e:
            print(f"Question {idx + 1}: Error - {str(e)}")
            error_count += 1
            session.rollback()

    print("\n=== Seeding Summary ===")
    print(f"Successfully seeded: {success_count}")
    print(f"Skipped (existing): {skip_count}")
    print(f"Errors: {error_count}")
    print(f"Total processed: {len(questions_data)}")


def main():
    """Main function to run the seeder."""
    # Create database engine
    engine = create_engine(str(settings.SQLALCHEMY_DATABASE_URI))

    # Path to JSON file
    json_file = Path(__file__).parent / "questions_seed_data.json"

    print(f"Loading questions from: {json_file}")

    try:
        # Load questions
        questions_data = load_questions_from_json(str(json_file))
        print(f"Found {len(questions_data)} questions to seed")

        # Create session and seed data
        with Session(engine) as session:
            seed_questions(session, questions_data)

        print("\nSeeding completed successfully!")

    except FileNotFoundError as e:
        print(f"Error: {e}")
        sys.exit(1)
    except Exception as e:
        print(f"Unexpected error: {e}")
        sys.exit(1)


if __name__ == "__main__":
    main()
