#!/usr/bin/env python3
"""
University Validation Script

This script demonstrates how to use the UniversityValidator utility class
to validate universities and check if they meet publishing criteria.

Note: This script uses raw SQL queries to avoid SQLModel schema conflicts.
For a more robust implementation, use raw_validator.py instead.

Usage:
    python validate_universities.py [--university-id UUID] [--state STATE] [--limit N]
"""

import sys
import os
from typing import List, Optional, Dict, Any
import argparse
import logging
from sqlalchemy import text

# Add the parent directory to the path so we can import from app
sys.path.append(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))

from app.utils.university_validator import UniversityValidator, UniversityValidationSummary
from config import Config, get_database_manager, print_environment_info

# Setup logging
log_level = getattr(logging, Config.LOG_LEVEL.upper(), logging.INFO)
logging.basicConfig(
    level=log_level,
    format='%(asctime)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)


class MockUniversity:
    """Mock university object from raw database data."""
    def __init__(self, data: Dict[str, Any]):
        for key, value in data.items():
            setattr(self, key, value)


class MockProgram:
    """Mock program object from raw database data."""
    def __init__(self, data: Dict[str, Any]):
        for key, value in data.items():
            setattr(self, key, value)
        # Set default for missing pricing fields
        if not hasattr(self, 'pricing_type'):
            self.pricing_type = 'UNKNOWN'
        if not hasattr(self, 'flat_fee_in_state'):
            self.flat_fee_in_state = None
        if not hasattr(self, 'flat_fee_out_of_state'):
            self.flat_fee_out_of_state = None






class UniversityValidationScript:
    """Script to validate universities using the UniversityValidator utility."""

    def __init__(self, environment: str = None):
        self.validator = UniversityValidator()
        self.db_manager = get_database_manager(environment)

        # Test database connection on initialization
        if not self.db_manager.test_connection():
            raise ConnectionError(
                "Failed to connect to database. Please check your .env configuration."
            )

    def validate_single_university(self, university_id: str) -> Optional[UniversityValidationSummary]:
        """
        Validate a single university by ID using raw SQL.

        Args:
            university_id: UUID string of the university to validate

        Returns:
            UniversityValidationSummary or None if university not found
        """
        try:
            # Fetch university data using raw SQL
            university_data = self._fetch_university_raw(university_id)
            if not university_data:
                logger.error(f"University with ID {university_id} not found")
                return None

            # Create mock objects and validate
            result = self._validate_university_data(university_data)
            return result['validation_summary'] if result else None

        except Exception as e:
            logger.error(f"Error validating university {university_id}: {str(e)}")
            return None

    def _fetch_university_raw(self, university_id: str) -> Optional[Dict[str, Any]]:
        """Fetch university data using raw SQL."""
        query = "SELECT * FROM universities WHERE id = :university_id"
        try:
            engine = self.db_manager.get_engine()
            with engine.connect() as conn:
                result = conn.execute(text(query), {"university_id": university_id})
                row = result.fetchone()
                return dict(row._mapping) if row else None
        except Exception as e:
            logger.error(f"Error fetching university {university_id}: {str(e)}")
            return None

    def _fetch_programs_raw(self, university_id: str) -> List[Dict[str, Any]]:
        """Fetch programs using raw SQL."""
        query = "SELECT * FROM programs WHERE university_id = :university_id ORDER BY level, title"
        try:
            engine = self.db_manager.get_engine()
            with engine.connect() as conn:
                result = conn.execute(text(query), {"university_id": university_id})
                return [dict(row._mapping) for row in result.fetchall()]
        except Exception as e:
            logger.error(f"Error fetching programs for university {university_id}: {str(e)}")
            return []




    def _validate_university_data(self, university_data: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        """Validate university data using raw data."""
        try:
            university_id = str(university_data['id'])

            # Create mock objects
            university = MockUniversity(university_data)

            # Fetch related data
            programs_data = self._fetch_programs_raw(university_id)

            programs = [MockProgram(p) for p in programs_data]

            # Validate using the utility (pricing validation removed)
            summary = self.validator.validate_university_for_publishing(
                university=university,
                programs=programs
            )

            return {
                'university_id': university_id,
                'university_name': university_data.get('name', 'Unknown'),
                'state': university_data.get('state', 'Unknown'),
                'status': university_data.get('status'),
                'validation_summary': summary,
                'validation_text': self.validator.get_validation_summary_text(summary)
            }

        except Exception as e:
            logger.error(f"Error validating university {university_data.get('name', 'Unknown')}: {str(e)}")
            return None

    def validate_universities_by_state(self, state: str, limit: Optional[int] = None) -> List[dict]:
        """
        Validate all universities in a specific state using raw SQL.
        """
        return self._validate_universities_with_filter(state=state, limit=limit)

    def validate_all_unpublished_universities(self, limit: Optional[int] = None) -> List[dict]:
        """
        Validate all unpublished universities using raw SQL.
        """
        return self._validate_universities_with_filter(unpublished_only=True, limit=limit)

    def _validate_universities_with_filter(self, state: Optional[str] = None, unpublished_only: bool = False, limit: Optional[int] = None) -> List[dict]:
        """
        Validate universities with optional filters using raw SQL.
        """
        results = []

        try:
            # Build query conditions
            conditions = []
            params = {}

            if unpublished_only:
                conditions.append("(status IS NULL OR status != 'PUBLISHED')")

            if state:
                conditions.append("state = :state")
                params['state'] = state.upper()

            where_clause = " AND ".join(conditions) if conditions else "1=1"
            query = f"SELECT * FROM universities WHERE {where_clause} ORDER BY name"

            if limit:
                query += f" LIMIT {limit}"

            # Fetch universities
            engine = self.db_manager.get_engine()
            with engine.connect() as conn:
                result = conn.execute(text(query), params)
                universities_data = [dict(row._mapping) for row in result.fetchall()]

            logger.info(f"Found {len(universities_data)} universities")

            publishable_count = 0
            invalid_count = 0

            for university_data in universities_data:
                try:
                    # Validate university
                    result = self._validate_university_data(university_data)
                    if result:
                        results.append(result)

                        if result['validation_summary'].can_be_published:
                            publishable_count += 1
                        else:
                            invalid_count += 1

                        # Log result
                        status_emoji = "✅" if result['validation_summary'].can_be_published else "❌"
                        logger.info(f"{status_emoji} {result['university_name']} - Can publish: {result['validation_summary'].can_be_published}")

                        if not result['validation_summary'].can_be_published and result['validation_summary'].failed_criteria:
                            for criterion in result['validation_summary'].failed_criteria:
                                logger.info(f"    - {criterion}")

                except Exception as e:
                    logger.error(f"Error validating {university_data.get('name', 'Unknown')}: {str(e)}")
                    continue

            logger.info(f"Validation complete: {publishable_count} publishable, {invalid_count} invalid")

        except Exception as e:
            logger.error(f"Error querying universities: {str(e)}")

        return results

    def print_detailed_report(self, results: List[dict], show_detailed: bool = False):
        """Print a detailed report of validation results."""

        print("\n" + "="*80)
        print("UNIVERSITY VALIDATION REPORT")
        print("="*80)

        if not results:
            print("No universities found matching the criteria.")
            return

        publishable = [r for r in results if r['validation_summary'].can_be_published]
        invalid = [r for r in results if not r['validation_summary'].can_be_published]

        print(f"Total Universities: {len(results)}")
        print(f"Publishable: {len(publishable)} ({len(publishable)/len(results)*100:.1f}%)")
        print(f"Invalid: {len(invalid)} ({len(invalid)/len(results)*100:.1f}%)")

        if publishable:
            print(f"\n{'='*50}")
            print("PUBLISHABLE UNIVERSITIES")
            print("="*50)
            for result in publishable:
                summary = result['validation_summary']
                print(f"\n✅ {result['university_name']} ({result['state']})")
                print(f"   Programs: {summary.valid_programs_count}/{summary.programs_count} valid")

                if show_detailed:
                    print(f"\n{self.validator.get_detailed_validation_text(summary)}")

        if invalid:
            print(f"\n{'='*50}")
            print("INVALID UNIVERSITIES")
            print("="*50)
            for result in invalid:
                summary = result['validation_summary']
                print(f"\n❌ {result['university_name']} ({result['state']})")
                print(f"   Programs: {summary.valid_programs_count}/{summary.programs_count} valid ({summary.programs_validity_ratio:.1%})")
                print("   Failed Criteria:")
                for criterion in summary.failed_criteria:
                    print(f"     - {criterion}")

                if show_detailed:
                    print(f"\n{self.validator.get_detailed_validation_text(summary)}")


def main():
    """Main entry point for the validation script."""
    parser = argparse.ArgumentParser(
        description="Validate universities using the UniversityValidator utility"
    )

    parser.add_argument(
        '--university-id',
        type=str,
        help='Validate a specific university by ID'
    )

    parser.add_argument(
        '--state',
        type=str,
        help='Validate all universities in a specific state (e.g., CA, TX)'
    )

    parser.add_argument(
        '--limit',
        type=int,
        help='Limit the number of universities to process'
    )

    parser.add_argument(
        '--all-unpublished',
        action='store_true',
        help='Validate all unpublished universities'
    )

    parser.add_argument(
        '--env',
        type=str,
        choices=['local', 'development', 'uat', 'production'],
        help='Database environment to use (default: from .env file)'
    )

    parser.add_argument(
        '--config-info',
        action='store_true',
        help='Show configuration information and exit'
    )

    parser.add_argument(
        '--detailed',
        action='store_true',
        help='Show detailed validation breakdown for each program/pricing rule/athletics'
    )

    args = parser.parse_args()

    # Show config info if requested
    if args.config_info:
        print("University Validation - Configuration Information")
        print("=" * 50)
        print_environment_info()
        return

    # Initialize the script
    try:
        script = UniversityValidationScript(args.env)

        # Print environment info
        print("University Validation Script")
        print("=" * 30)
        print_environment_info()
        print()
        if args.university_id:
            # Validate single university
            logger.info(f"Validating university {args.university_id}")
            summary = script.validate_single_university(args.university_id)

            if summary:
                print(f"\nValidation Results for University {args.university_id}:")
                print("-" * 60)
                if args.detailed:
                    print(script.validator.get_detailed_validation_text(summary))
                else:
                    print(script.validator.get_validation_summary_text(summary))
            else:
                print(f"University {args.university_id} not found or validation failed")

        elif args.state:
            # Validate universities by state
            logger.info(f"Validating universities in state {args.state}")
            results = script.validate_universities_by_state(args.state, args.limit)
            script.print_detailed_report(results, args.detailed)

        elif args.all_unpublished:
            # Validate all unpublished universities
            logger.info("Validating all unpublished universities")
            results = script.validate_all_unpublished_universities(args.limit)
            script.print_detailed_report(results, args.detailed)

        else:
            print("Please specify one of: --university-id, --state, or --all-unpublished")
            parser.print_help()

    except ConnectionError as e:
        print(f"Database connection error: {str(e)}")
        print("\nTo fix this:")
        print("1. Check your .env file configuration")
        print("2. Ensure the database server is running")
        print("3. Verify network connectivity")
        print("4. Run 'python config.py' to test the connection")

    except Exception as e:
        logger.error(f"Script execution failed: {str(e)}")
        sys.exit(1)


if __name__ == "__main__":
    main()