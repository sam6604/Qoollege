#!/usr/bin/env python3
"""
Pricing Rule Creator - Phase 2 Implementation

This module handles the creation of university-level pricing rules based on AI findings.
It creates both credit-based pricing rules and flat-fee pricing rules at the appropriate
designation levels as fallback mechanisms when individual programs don't have pricing.

Features:
- Level-wise pricing rule creation
- Fallback pricing rule generation
- Cost averaging and validation
- Duplicate rule detection and prevention
"""

import logging
from typing import Dict, List, Optional, Tuple, Any
from collections import defaultdict
from dataclasses import dataclass
from sqlalchemy import text

from program_pricing_processor import (
    PROGRAM_LEVELS,
    CreditProgramDataResponse,
    FlatFeeProgramDataResponse,
    ProgramProcessingResult
)

logger = logging.getLogger(__name__)

@dataclass
class PricingRuleCreationResult:
    """Result of pricing rule creation process."""
    university_id: str
    credit_rules_created: int
    flat_fee_rules_created: int
    credit_rules_updated: int
    flat_fee_rules_updated: int
    total_rules_processed: int
    errors: List[str]

class PricingRuleCreator:
    """
    Handles creation of university-level pricing rules based on AI findings.

    This class creates fallback pricing rules when AI finds cost information
    but individual programs don't have their own pricing data.
    """

    def __init__(self, db_manager, dry_run: bool = False, processor=None):
        """
        Initialize the pricing rule creator.

        Args:
            db_manager: Database manager instance
            dry_run: If True, don't save changes to database
            processor: Optional ProgramPricingProcessor for AI search functionality
        """
        self.db_manager = db_manager
        self.dry_run = dry_run
        self.processor = processor

    def create_pricing_rules_from_results(self, result: ProgramProcessingResult) -> PricingRuleCreationResult:
        """
        Create pricing rules based on AI processing results.

        Args:
            result: Complete program processing result with AI data

        Returns:
            PricingRuleCreationResult with creation statistics
        """
        creation_result = PricingRuleCreationResult(
            university_id=result.university_id,
            credit_rules_created=0,
            flat_fee_rules_created=0,
            credit_rules_updated=0,
            flat_fee_rules_updated=0,
            total_rules_processed=0,
            errors=[]
        )

        try:
            # Create credit-based pricing rules
            if hasattr(result, 'credit_data_result') and result.credit_data_result:
                credit_stats = self._create_credit_pricing_rules(
                    result.university_id,
                    result.university_name,
                    result.credit_data_result
                )
                creation_result.credit_rules_created = credit_stats['created']
                creation_result.credit_rules_updated = credit_stats['updated']

            # Create flat-fee pricing rules
            if hasattr(result, 'flat_fee_data_result') and result.flat_fee_data_result:
                flat_fee_stats = self._create_flat_fee_pricing_rules(
                    result.university_id,
                    result.university_name,
                    result.flat_fee_data_result
                )
                creation_result.flat_fee_rules_created = flat_fee_stats['created']
                creation_result.flat_fee_rules_updated = flat_fee_stats['updated']

            creation_result.total_rules_processed = (
                creation_result.credit_rules_created +
                creation_result.flat_fee_rules_created +
                creation_result.credit_rules_updated +
                creation_result.flat_fee_rules_updated
            )

            logger.info(f"✅ Pricing rule creation complete for {result.university_name}")
            logger.info(f"   Credit rules created: {creation_result.credit_rules_created}")
            logger.info(f"   Flat fee rules created: {creation_result.flat_fee_rules_created}")

        except Exception as e:
            error_msg = f"Failed to create pricing rules: {str(e)}"
            creation_result.errors.append(error_msg)
            logger.error(f"❌ {error_msg}")

        return creation_result

    def _create_credit_pricing_rules(self, university_id: str, university_name: str, credit_data: CreditProgramDataResponse) -> Dict[str, int]:
        """
        Create credit-based pricing rules from AI data.

        Args:
            university_id: UUID of the university
            university_name: Name of the university
            credit_data: AI response with credit and cost data

        Returns:
            Dictionary with 'created' and 'updated' counts
        """
        stats = {'created': 0, 'updated': 0}

        if not credit_data.programs:
            return stats

        # Group programs by designation (level) and collect cost data
        costs_by_designation = defaultdict(list)

        for program_data in credit_data.programs:
            level = program_data.program_level
            designation = PROGRAM_LEVELS.get(level, {}).get('designation')

            if not designation:
                logger.warning(f"Unknown level {level} for program {program_data.program_title}")
                continue

            # Collect cost data if available
            cost_data = {}
            if program_data.cost_per_credit_in_state and program_data.cost_per_credit_in_state > 0:
                cost_data['in_state'] = program_data.cost_per_credit_in_state

            if program_data.cost_per_credit_out_of_state and program_data.cost_per_credit_out_of_state > 0:
                cost_data['out_of_state'] = program_data.cost_per_credit_out_of_state
            elif cost_data.get('in_state'):
                # Estimate out-of-state as 1.5x in-state if not provided
                cost_data['out_of_state'] = cost_data['in_state'] * 1.5

            if cost_data:
                costs_by_designation[designation].append(cost_data)

        # Create pricing rules for each designation with cost data
        for designation, cost_list in costs_by_designation.items():
            if not cost_list:
                continue

            # Calculate average costs
            avg_in_state = sum(c.get('in_state', 0) for c in cost_list if c.get('in_state', 0) > 0)
            avg_out_of_state = sum(c.get('out_of_state', 0) for c in cost_list if c.get('out_of_state', 0) > 0)

            in_state_count = len([c for c in cost_list if c.get('in_state', 0) > 0])
            out_of_state_count = len([c for c in cost_list if c.get('out_of_state', 0) > 0])

            if in_state_count > 0:
                avg_in_state = avg_in_state / in_state_count
            if out_of_state_count > 0:
                avg_out_of_state = avg_out_of_state / out_of_state_count

            # Only create rules if we have reasonable cost data
            if avg_in_state > 0 and avg_out_of_state > 0:
                created = self._create_or_update_credit_pricing_rule(
                    university_id,
                    designation,
                    avg_in_state,
                    avg_out_of_state
                )

                if created:
                    stats['created'] += 1
                    logger.info(f"   📊 Created credit pricing rule for {designation}: "
                               f"${avg_in_state:.2f}/${avg_out_of_state:.2f} per credit")
                else:
                    stats['updated'] += 1
                    logger.info(f"   📊 Updated credit pricing rule for {designation}: "
                               f"${avg_in_state:.2f}/${avg_out_of_state:.2f} per credit")

        return stats

    def _create_flat_fee_pricing_rules(self, university_id: str, university_name: str, flat_fee_data: FlatFeeProgramDataResponse) -> Dict[str, int]:
        """
        Create flat-fee pricing rules from AI data.

        Args:
            university_id: UUID of the university
            university_name: Name of the university
            flat_fee_data: AI response with flat fee data

        Returns:
            Dictionary with 'created' and 'updated' counts
        """
        stats = {'created': 0, 'updated': 0}

        if not flat_fee_data.programs:
            return stats

        # Group programs by designation (level) and collect fee data
        fees_by_designation = defaultdict(list)

        for program_data in flat_fee_data.programs:
            level = program_data.program_level
            designation = PROGRAM_LEVELS.get(level, {}).get('designation')

            if not designation:
                logger.warning(f"Unknown level {level} for program {program_data.program_title}")
                continue

            # Collect fee data if available
            fee_data = {}
            if program_data.flat_fee_in_state and program_data.flat_fee_in_state > 0:
                fee_data['in_state'] = program_data.flat_fee_in_state

            if program_data.flat_fee_out_of_state and program_data.flat_fee_out_of_state > 0:
                fee_data['out_of_state'] = program_data.flat_fee_out_of_state
            elif fee_data.get('in_state'):
                # Use same fee for both if out-of-state not specified
                fee_data['out_of_state'] = fee_data['in_state']

            if fee_data:
                fees_by_designation[designation].append(fee_data)

        # Create flat fee pricing rules for each designation
        for designation, fee_list in fees_by_designation.items():
            if not fee_list:
                continue

            # Calculate average fees
            avg_in_state = sum(f.get('in_state', 0) for f in fee_list if f.get('in_state', 0) > 0)
            avg_out_of_state = sum(f.get('out_of_state', 0) for f in fee_list if f.get('out_of_state', 0) > 0)

            in_state_count = len([f for f in fee_list if f.get('in_state', 0) > 0])
            out_of_state_count = len([f for f in fee_list if f.get('out_of_state', 0) > 0])

            if in_state_count > 0:
                avg_in_state = avg_in_state / in_state_count
            if out_of_state_count > 0:
                avg_out_of_state = avg_out_of_state / out_of_state_count

            # Only create rules if we have reasonable fee data
            if avg_in_state > 0 and avg_out_of_state > 0:
                created = self._create_or_update_flat_fee_pricing_rule(
                    university_id,
                    designation,
                    avg_in_state,
                    avg_out_of_state
                )

                if created:
                    stats['created'] += 1
                    logger.info(f"   💰 Created flat fee pricing rule for {designation}: "
                               f"${avg_in_state:.2f}/${avg_out_of_state:.2f}")
                else:
                    stats['updated'] += 1
                    logger.info(f"   💰 Updated flat fee pricing rule for {designation}: "
                               f"${avg_in_state:.2f}/${avg_out_of_state:.2f}")

        return stats

    def _create_or_update_credit_pricing_rule(self, university_id: str, designation: str, cost_in_state: float, cost_out_of_state: float) -> bool:
        """
        Create or update a credit-based pricing rule.

        Args:
            university_id: UUID of the university
            designation: Designation (level) for the pricing rule
            cost_in_state: Cost per credit for in-state students
            cost_out_of_state: Cost per credit for out-of-state students

        Returns:
            True if created new rule, False if updated existing rule
        """
        if self.dry_run:
            logger.info(f"DRY RUN: Would create/update credit pricing rule for {designation}")
            return True

        try:
            engine = self.db_manager.get_engine()

            with engine.begin() as conn:
                # Check if rule already exists
                check_query = text("""
                    SELECT id FROM pricing_rules
                    WHERE university_id = :university_id AND designation = :designation
                """)

                existing = conn.execute(check_query, {
                    'university_id': university_id,
                    'designation': designation
                }).fetchone()

                if existing:
                    # Update existing rule
                    update_query = text("""
                        UPDATE pricing_rules
                        SET cost_per_credit_in_state = :cost_in_state,
                            cost_per_credit_out_of_state = :cost_out_of_state
                        WHERE university_id = :university_id AND designation = :designation
                    """)

                    conn.execute(update_query, {
                        'university_id': university_id,
                        'designation': designation,
                        'cost_in_state': cost_in_state,
                        'cost_out_of_state': cost_out_of_state
                    })

                    return False  # Updated, not created

                else:
                    # Create new rule
                    create_query = text("""
                        INSERT INTO pricing_rules (
                            id, university_id, designation, cost_per_credit_in_state, cost_per_credit_out_of_state
                        ) VALUES (
                            gen_random_uuid(), :university_id, :designation, :cost_in_state, :cost_out_of_state
                        )
                    """)

                    conn.execute(create_query, {
                        'university_id': university_id,
                        'designation': designation,
                        'cost_in_state': cost_in_state,
                        'cost_out_of_state': cost_out_of_state
                    })

                    return True  # Created new

        except Exception as e:
            logger.error(f"Failed to create/update credit pricing rule for {designation}: {str(e)}")
            raise

    def _create_or_update_flat_fee_pricing_rule(self, university_id: str, designation: str, fee_in_state: float, fee_out_of_state: float) -> bool:
        """
        Create or update a flat-fee pricing rule.

        Args:
            university_id: UUID of the university
            designation: Designation (level) for the pricing rule
            fee_in_state: Flat fee for in-state students
            fee_out_of_state: Flat fee for out-of-state students

        Returns:
            True if created new rule, False if updated existing rule
        """
        if self.dry_run:
            logger.info(f"DRY RUN: Would create/update flat fee pricing rule for {designation}")
            return True

        try:
            engine = self.db_manager.get_engine()

            with engine.begin() as conn:
                # Check if rule already exists
                check_query = text("""
                    SELECT id FROM flat_fee_pricing_rules
                    WHERE university_id = :university_id AND designation = :designation
                """)

                existing = conn.execute(check_query, {
                    'university_id': university_id,
                    'designation': designation
                }).fetchone()

                if existing:
                    # Update existing rule
                    update_query = text("""
                        UPDATE flat_fee_pricing_rules
                        SET flat_fee_in_state = :fee_in_state,
                            flat_fee_out_of_state = :fee_out_of_state,
                            updated_at = NOW()
                        WHERE university_id = :university_id AND designation = :designation
                    """)

                    conn.execute(update_query, {
                        'university_id': university_id,
                        'designation': designation,
                        'fee_in_state': fee_in_state,
                        'fee_out_of_state': fee_out_of_state
                    })

                    return False  # Updated, not created

                else:
                    # Create new rule
                    create_query = text("""
                        INSERT INTO flat_fee_pricing_rules (
                            id, university_id, designation, flat_fee_in_state, flat_fee_out_of_state, created_at, updated_at
                        ) VALUES (
                            gen_random_uuid(), :university_id, :designation, :fee_in_state, :fee_out_of_state, NOW(), NOW()
                        )
                    """)

                    conn.execute(create_query, {
                        'university_id': university_id,
                        'designation': designation,
                        'fee_in_state': fee_in_state,
                        'fee_out_of_state': fee_out_of_state
                    })

                    return True  # Created new

        except Exception as e:
            logger.error(f"Failed to create/update flat fee pricing rule for {designation}: {str(e)}")
            raise

    def apply_program_updates(self, result: ProgramProcessingResult) -> int:
        """
        Apply program updates based on AI processing results.

        Args:
            result: Complete program processing result with AI data

        Returns:
            Number of programs updated
        """
        if self.dry_run:
            logger.info("DRY RUN: Would apply program updates")
            return 0

        programs_updated = 0

        try:
            engine = self.db_manager.get_engine()

            # Update credit-based programs
            if hasattr(result, 'credit_data_result') and result.credit_data_result:
                programs_updated += self._apply_credit_program_updates(
                    engine,
                    result.credit_data_result
                )

            # Update flat-fee programs
            if hasattr(result, 'flat_fee_data_result') and result.flat_fee_data_result:
                programs_updated += self._apply_flat_fee_program_updates(
                    engine,
                    result.flat_fee_data_result
                )

            logger.info(f"✅ Applied updates to {programs_updated} programs")

        except Exception as e:
            logger.error(f"Failed to apply program updates: {str(e)}")

        return programs_updated

    def _apply_credit_program_updates(self, engine, credit_data: CreditProgramDataResponse) -> int:
        """Apply updates to credit-based programs and ensure cost_per_credit rules exist."""
        updated = 0
        missing_levels_by_university = defaultdict(set)

        with engine.begin() as conn:
            for program_data in credit_data.programs:
                if program_data.credits and program_data.credits > 0:
                    # Get program's university_id and level for pricing rule lookup
                    program_query = text("""
                        SELECT university_id, level
                        FROM programs
                        WHERE title = :title AND level = :level
                        LIMIT 1
                    """)
                    program_result = conn.execute(program_query, {
                        'title': program_data.program_title,
                        'level': program_data.program_level
                    }).fetchone()

                    if not program_result:
                        logger.warning(f"   ⚠️  Program not found: {program_data.program_title} (Level {program_data.program_level})")
                        continue

                    university_id = program_result.university_id
                    program_level = program_result.level

                    # Get appropriate designation for this program level
                    designation = PROGRAM_LEVELS.get(program_level, {}).get('designation', 'UNKNOWN')
                    if designation == 'UNKNOWN':
                        logger.warning(f"   ⚠️  Unknown level {program_level} for program {program_data.program_title}")

                    # Check if pricing rule exists for this university and designation
                    pricing_rule_query = text("""
                        SELECT cost_per_credit_in_state, cost_per_credit_out_of_state
                        FROM pricing_rules
                        WHERE university_id = :university_id
                        AND (designation = :designation OR designation IS NULL)
                        ORDER BY CASE WHEN designation = :designation THEN 1 ELSE 2 END
                        LIMIT 1
                    """)
                    pricing_rule = conn.execute(pricing_rule_query, {
                        'university_id': university_id,
                        'designation': designation
                    }).fetchone()

                    # If no pricing rule exists and we have AI-discovered cost data, save it
                    if not pricing_rule and program_data.cost_per_credit_in_state and program_data.cost_per_credit_in_state > 0:
                        if not self.dry_run:
                            out_of_state_cost = program_data.cost_per_credit_out_of_state or (program_data.cost_per_credit_in_state * 1.5)
                            self._create_or_update_credit_pricing_rule(
                                university_id,
                                designation,
                                program_data.cost_per_credit_in_state,
                                out_of_state_cost
                            )
                            logger.debug(f"   💰 Created pricing rule for {designation}: "
                                       f"${program_data.cost_per_credit_in_state}/${out_of_state_cost:.2f} per credit")
                    elif not pricing_rule:
                        # Track this level as missing cost_per_credit data
                        missing_levels_by_university[university_id].add(program_level)

                    # Update program with credits and pricing type only
                    update_query = text("""
                        UPDATE programs
                        SET credits = :credits,
                            pricing_type = 'CREDIT_BASED'
                        WHERE title = :title
                        AND level = :level
                        AND (credits IS NULL OR credits = 0)
                    """)

                    result = conn.execute(update_query, {
                        'credits': program_data.credits,
                        'title': program_data.program_title,
                        'level': program_data.program_level
                    })

                    if result.rowcount > 0:
                        updated += result.rowcount
                        logger.debug(f"   📊 Updated {program_data.program_title}: {program_data.credits} credits")

        # Search for missing cost_per_credit data using AI
        if missing_levels_by_university and hasattr(self, 'processor') and self.processor:
            logger.info(f"🔍 Searching for missing cost_per_credit data for {len(missing_levels_by_university)} universities")
            for university_id, missing_levels in missing_levels_by_university.items():
                # Get university name
                with engine.begin() as conn:
                    name_query = text("SELECT name FROM universities WHERE id = :university_id")
                    name_result = conn.execute(name_query, {'university_id': university_id}).fetchone()
                    university_name = name_result.name if name_result else "Unknown University"

                if not self.dry_run:
                    self.processor.search_cost_per_credit_for_missing_levels(
                        university_id, university_name, list(missing_levels)
                    )

        return updated

    def _apply_flat_fee_program_updates(self, engine, flat_fee_data: FlatFeeProgramDataResponse) -> int:
        """Apply updates to flat-fee programs with fallback logic to avoid redundancy."""
        updated = 0

        with engine.begin() as conn:
            for program_data in flat_fee_data.programs:
                # Get program's university_id and level for pricing rule lookup
                program_query = text("""
                    SELECT university_id, level
                    FROM programs
                    WHERE title = :title AND level = :level
                    LIMIT 1
                """)
                program_result = conn.execute(program_query, {
                    'title': program_data.program_title,
                    'level': program_data.program_level
                }).fetchone()

                if not program_result:
                    logger.warning(f"   ⚠️  Program not found: {program_data.program_title} (Level {program_data.program_level})")
                    continue

                university_id = program_result.university_id
                program_level = program_result.level

                # Get appropriate designation for this program level
                designation = PROGRAM_LEVELS.get(program_level, {}).get('designation', 'UNKNOWN')
                if designation == 'UNKNOWN':
                    logger.warning(f"   ⚠️  Unknown level {program_level} for program {program_data.program_title}")

                # Check if flat fee pricing rule exists for this university and designation
                pricing_rule_query = text("""
                    SELECT flat_fee_in_state, flat_fee_out_of_state
                    FROM flat_fee_pricing_rules
                    WHERE university_id = :university_id
                    AND (designation = :designation OR designation IS NULL)
                    ORDER BY CASE WHEN designation = :designation THEN 1 ELSE 2 END
                    LIMIT 1
                """)
                pricing_rule = conn.execute(pricing_rule_query, {
                    'university_id': university_id,
                    'designation': designation
                }).fetchone()

                # Determine if we should store the fee in programs table or use fallback
                should_store_in_program = False
                fee_in_state = program_data.flat_fee_in_state
                fee_out_of_state = program_data.flat_fee_out_of_state or program_data.flat_fee_in_state

                if program_data.flat_fee_in_state and program_data.flat_fee_in_state > 0:
                    if pricing_rule:
                        # Check if program fee is different from pricing rule
                        rule_fee_in = pricing_rule.flat_fee_in_state or 0
                        rule_fee_out = pricing_rule.flat_fee_out_of_state or 0

                        # Only store in program if fees are different from pricing rule
                        if (abs(fee_in_state - rule_fee_in) > 0.01 or
                            abs(fee_out_of_state - rule_fee_out) > 0.01):
                            should_store_in_program = True
                            logger.debug(f"   💰 Program fee differs from pricing rule: "
                                       f"Program ${fee_in_state}/${fee_out_of_state} vs Rule ${rule_fee_in}/${rule_fee_out}")
                        else:
                            logger.debug(f"   ↩️  Program fee matches pricing rule, using fallback: "
                                       f"${rule_fee_in}/${rule_fee_out}")
                    else:
                        # No pricing rule exists, store in program
                        should_store_in_program = True
                        logger.debug(f"   💰 No pricing rule exists, storing in program: "
                                   f"${fee_in_state}/${fee_out_of_state}")

                # Update program based on decision
                if should_store_in_program:
                    # Store specific fees in program table
                    update_query = text("""
                        UPDATE programs
                        SET flat_fee_in_state = :fee_in_state,
                            flat_fee_out_of_state = :fee_out_of_state,
                            pricing_type = 'FLAT_FEE'
                        WHERE title = :title
                        AND level = :level
                        AND (flat_fee_in_state IS NULL OR flat_fee_in_state = 0)
                    """)

                    result = conn.execute(update_query, {
                        'fee_in_state': fee_in_state,
                        'fee_out_of_state': fee_out_of_state,
                        'title': program_data.program_title,
                        'level': program_data.program_level
                    })

                    if result.rowcount > 0:
                        updated += result.rowcount
                        logger.debug(f"   ✅ Updated {program_data.program_title}: "
                                   f"${fee_in_state}/${fee_out_of_state}")
                else:
                    # Use fallback to pricing rule - only set pricing_type, leave fees NULL
                    update_query = text("""
                        UPDATE programs
                        SET pricing_type = 'FLAT_FEE'
                        WHERE title = :title
                        AND level = :level
                        AND pricing_type IS NULL
                    """)

                    result = conn.execute(update_query, {
                        'title': program_data.program_title,
                        'level': program_data.program_level
                    })

                    if result.rowcount > 0:
                        updated += result.rowcount
                        logger.debug(f"   ✅ Set {program_data.program_title} to use pricing rule fallback")

        return updated