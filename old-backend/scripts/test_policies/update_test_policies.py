#!/usr/bin/env python3
"""
Script to update university test policies based on CSV data.
Processes test_optional_colleges.csv and updates the universities table accordingly.
"""

import argparse
import csv
import logging
import os
import sys
from datetime import datetime
from pathlib import Path

# Add parent directories to path to import app modules
sys.path.append(str(Path(__file__).parent.parent.parent))
sys.path.append(str(Path(__file__).parent.parent))

from sqlmodel import Session, select, and_, create_engine
from config import Config

# Import models after path is set
from app.models.university import University, UniversityExtraData

# Setup logging
logging.basicConfig(
    level=getattr(logging, Config.LOG_LEVEL),
    format='%(asctime)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# CSV file path
CSV_FILE = Path(__file__).parent.parent.parent / "app" / "data" / "test_optional_colleges.csv"

def normalize_university_name(name: str) -> str:
    """
    Normalize university name for better matching.
    Remove common suffixes and clean up the name.
    """
    # Remove common variations
    name = name.strip()
    name = name.replace("-", " ")
    name = name.replace("–", " ")  # em dash
    name = name.replace("  ", " ")
    
    # Common abbreviations to expand
    replacements = {
        "SUNY": "State University of New York",
        "CUNY": "City University of New York",
        "St.": "Saint",
    }
    
    for abbr, full in replacements.items():
        if abbr in name:
            name = name.replace(abbr, full)
    
    return name.lower().strip()

def find_university(session: Session, college_name: str) -> University | None:
    """
    Find university in database by name.
    Tries exact match first, then normalized match.
    """
    # Try exact match first
    university = session.exec(
        select(University).where(University.name == college_name)
    ).first()
    
    if university:
        return university
    
    # Try normalized match
    normalized_name = normalize_university_name(college_name)
    all_universities = session.exec(select(University)).all()
    
    for uni in all_universities:
        if normalize_university_name(uni.name) == normalized_name:
            return uni
    
    # Try partial match as last resort
    for uni in all_universities:
        uni_normalized = normalize_university_name(uni.name)
        if normalized_name in uni_normalized or uni_normalized in normalized_name:
            logger.warning(f"Partial match found: '{college_name}' -> '{uni.name}'")
            return uni
    
    return None

def clear_test_scores(university: University) -> dict:
    """
    Clear all test score fields for test-blind universities.
    Returns a dict of cleared fields for logging.
    """
    cleared_fields = {}
    
    test_fields = [
        'sat_min', 'sat_avg', 'sat_perc25', 'sat_perc50', 'sat_perc75',
        'act_min', 'act_avg', 'act_perc25', 'act_perc50', 'act_perc75'
    ]
    
    for field in test_fields:
        if hasattr(university, field):
            current_value = getattr(university, field)
            if current_value is not None:
                cleared_fields[field] = current_value
                setattr(university, field, None)
    
    return cleared_fields

def add_or_update_extra_data(session: Session, university: University, key: str, value: str):
    """
    Add or update extra data for a university.
    """
    # Check if this key already exists
    existing = session.exec(
        select(UniversityExtraData).where(
            and_(
                UniversityExtraData.university_id == university.id,
                UniversityExtraData.key == key
            )
        )
    ).first()
    
    if existing:
        existing.value = value
        existing.updated_at = datetime.now()
        logger.debug(f"Updated extra_data for {university.name}: {key}={value}")
    else:
        extra_data = UniversityExtraData(
            university_id=university.id,
            key=key,
            value=value
        )
        session.add(extra_data)
        logger.debug(f"Added extra_data for {university.name}: {key}={value}")

def process_test_policies(environment: str = None, dry_run: bool = False):
    """
    Main function to process test policies from CSV.
    
    Args:
        environment: Database environment to use (local, development, uat, production)
        dry_run: If True, don't commit changes to database
    """
    if not CSV_FILE.exists():
        logger.error(f"CSV file not found: {CSV_FILE}")
        return
    
    # Get database URL
    try:
        db_url = Config.get_database_url(environment)
        logger.info(f"Using database environment: {environment or Config.ENVIRONMENT}")
    except ValueError as e:
        logger.error(f"Failed to get database configuration: {e}")
        return
    
    # Create engine
    engine = create_engine(db_url)
    
    stats = {
        'total': 0,
        'found': 0,
        'not_found': 0,
        'test_optional': 0,
        'test_blind': 0,
        'test_required': 0,
        'test_flexible': 0,
        'updated': 0,
        'errors': 0
    }
    
    not_found_universities = []
    
    with Session(engine) as session:
        with open(CSV_FILE, 'r', encoding='utf-8') as file:
            reader = csv.DictReader(file)
            
            for row in reader:
                stats['total'] += 1
                
                college_name = row.get('College Name', '').strip()
                test_policy = row.get('Test Policy', '').strip()
                valid_through = row.get('Valid Through', '').strip()
                
                if not college_name:
                    continue
                
                logger.debug(f"Processing: {college_name} - {test_policy}")
                
                # Find university in database
                university = find_university(session, college_name)
                
                if not university:
                    stats['not_found'] += 1
                    not_found_universities.append(college_name)
                    logger.warning(f"University not found in database: {college_name}")
                    continue
                
                stats['found'] += 1
                
                try:
                    # Process based on test policy
                    if test_policy == 'Test-Optional':
                        stats['test_optional'] += 1
                        university.sat_optional = True
                        
                        # Add extra data about validity
                        if valid_through:
                            add_or_update_extra_data(
                                session, university, 
                                'test_policy_valid_through', 
                                valid_through
                            )
                        
                        logger.info(f"Set {university.name} as Test-Optional")
                        
                    elif test_policy == 'Test-Blind':
                        stats['test_blind'] += 1
                        university.sat_optional = True  # Test-blind implies optional
                        
                        # Clear all test scores
                        cleared = clear_test_scores(university)
                        if cleared:
                            logger.info(f"Cleared test scores for {university.name}: {list(cleared.keys())}")
                        
                        # Add extra data
                        add_or_update_extra_data(session, university, 'test_policy', 'Test-Blind')
                        if valid_through:
                            add_or_update_extra_data(
                                session, university, 
                                'test_policy_valid_through', 
                                valid_through
                            )
                        
                        logger.info(f"Set {university.name} as Test-Blind and cleared scores")
                        
                    elif test_policy in ['Test-Required', 'Test-Flexible']:
                        if test_policy == 'Test-Required':
                            stats['test_required'] += 1
                        else:
                            stats['test_flexible'] += 1
                        
                        university.sat_optional = False
                        
                        # Add extra data about the specific policy
                        add_or_update_extra_data(session, university, 'test_policy', test_policy)
                        if valid_through:
                            add_or_update_extra_data(
                                session, university, 
                                'test_policy_valid_through', 
                                valid_through
                            )
                        
                        logger.info(f"Set {university.name} as {test_policy}")
                    
                    else:
                        logger.warning(f"Unknown test policy '{test_policy}' for {college_name}")
                        continue
                    
                    stats['updated'] += 1
                    
                except Exception as e:
                    stats['errors'] += 1
                    logger.error(f"Error processing {college_name}: {str(e)}")
                    continue
        
        # Commit all changes
        if dry_run:
            logger.info("DRY RUN MODE - Rolling back all changes")
            session.rollback()
        else:
            try:
                session.commit()
                logger.info("All changes committed successfully")
            except Exception as e:
                logger.error(f"Failed to commit changes: {str(e)}")
                session.rollback()
                raise
    
    # Print summary
    print("\n" + "="*60)
    print("TEST POLICY UPDATE SUMMARY")
    print("="*60)
    print(f"Total colleges in CSV: {stats['total']}")
    print(f"Universities found in DB: {stats['found']}")
    print(f"Universities not found: {stats['not_found']}")
    print(f"  - Test-Optional: {stats['test_optional']}")
    print(f"  - Test-Blind: {stats['test_blind']}")
    print(f"  - Test-Required: {stats['test_required']}")
    print(f"  - Test-Flexible: {stats['test_flexible']}")
    print(f"Successfully updated: {stats['updated']}")
    print(f"Errors: {stats['errors']}")
    
    if not_found_universities:
        print("\n" + "-"*60)
        print(f"Universities not found in database ({len(not_found_universities)}):")
        for name in not_found_universities[:20]:  # Show first 20
            print(f"  - {name}")
        if len(not_found_universities) > 20:
            print(f"  ... and {len(not_found_universities) - 20} more")
    
    print("="*60 + "\n")

def main():
    """Main entry point with argument parsing."""
    parser = argparse.ArgumentParser(
        description='Update university test policies from CSV file'
    )
    parser.add_argument(
        '--env',
        choices=['local', 'development', 'uat', 'production'],
        default=None,
        help='Database environment to use (default: from .env file)'
    )
    parser.add_argument(
        '--dry-run',
        action='store_true',
        help='Run without committing changes to database'
    )
    parser.add_argument(
        '--debug',
        action='store_true',
        help='Enable debug logging'
    )
    
    args = parser.parse_args()
    
    # Set debug logging if requested
    if args.debug:
        logging.getLogger().setLevel(logging.DEBUG)
    
    # Validate configuration
    if not Config.validate_config():
        print("Error: Invalid configuration. Please check your .env file.")
        sys.exit(1)
    
    print("Starting test policy update script...")
    if args.dry_run:
        print("Running in DRY RUN mode - no changes will be saved")
    
    process_test_policies(environment=args.env, dry_run=args.dry_run)
    print("Script completed.")

if __name__ == "__main__":
    main()