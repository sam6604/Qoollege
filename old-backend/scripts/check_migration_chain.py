#!/usr/bin/env python3
"""
Script to check if Alembic migrations have a linear chain (no branches).
This script validates that each migration has exactly one parent and no branches exist.
"""

import os
import re
import sys
from pathlib import Path
from typing import Dict, List, Optional, Set


def extract_migration_info(file_path: Path) -> Dict[str, Optional[str]]:
    """
    Extract revision ID and down_revision from a migration file.
    
    Args:
        file_path: Path to the migration file
        
    Returns:
        Dict containing revision and down_revision
    """
    try:
        with open(file_path, 'r', encoding='utf-8') as f:
            content = f.read()
        
        revision_match = re.search(r"revision\s*=\s*['\"]([^'\"]+)['\"]", content)
        down_revision_match = re.search(r"down_revision\s*=\s*(?:['\"]([^'\"]*)['\"]|None)", content)
        
        revision = revision_match.group(1) if revision_match else None
        down_revision = down_revision_match.group(1) if down_revision_match and down_revision_match.group(1) else None
        
        return {
            'revision': revision,
            'down_revision': down_revision,
            'file': file_path.name
        }
    except Exception as e:
        print(f"Error reading {file_path}: {e}")
        return {'revision': None, 'down_revision': None, 'file': file_path.name}


def check_linear_chain(migrations_dir: Path) -> bool:
    """
    Check if migration chain is linear (no branches).
    
    Args:
        migrations_dir: Path to the migrations directory
        
    Returns:
        True if chain is linear, False otherwise
    """
    print(f"Checking migrations in: {migrations_dir}")
    
    # Get all Python migration files
    migration_files = list(migrations_dir.glob("*.py"))
    migration_files = [f for f in migration_files if not f.name.startswith('__')]
    
    if not migration_files:
        print("No migration files found.")
        return True
    
    print(f"Found {len(migration_files)} migration files")
    
    # Extract migration info
    migrations = []
    for file_path in migration_files:
        info = extract_migration_info(file_path)
        if info['revision']:
            migrations.append(info)
        else:
            print(f"Warning: Could not extract revision from {file_path.name}")
    
    if not migrations:
        print("No valid migrations found.")
        return True
    
    # Create lookup maps
    revision_to_migration = {m['revision']: m for m in migrations}
    down_revision_counts = {}
    
    # Count how many migrations point to each down_revision
    for migration in migrations:
        down_rev = migration['down_revision']
        if down_rev is not None:  # Skip initial migration
            down_revision_counts[down_rev] = down_revision_counts.get(down_rev, 0) + 1
    
    # Check for branches (multiple migrations with same down_revision)
    branches_found = []
    for down_rev, count in down_revision_counts.items():
        if count > 1:
            # Find the migrations that create this branch
            branching_migrations = [m for m in migrations if m['down_revision'] == down_rev]
            branches_found.append({
                'parent': down_rev,
                'children': [m['revision'] for m in branching_migrations]
            })
    
    # Check for orphaned migrations (down_revision points to non-existent revision)
    orphaned_migrations = []
    for migration in migrations:
        down_rev = migration['down_revision']
        if down_rev is not None and down_rev not in revision_to_migration:
            orphaned_migrations.append(migration)
    
    # Print detailed results
    print("\n=== Migration Chain Analysis ===")
    print(f"Total migrations: {len(migrations)}")
    
    # Find head migrations (migrations that no other migration depends on)
    all_down_revisions = {m['down_revision'] for m in migrations if m['down_revision']}
    all_revisions = {m['revision'] for m in migrations}
    head_migrations = all_revisions - all_down_revisions
    
    print(f"Head migrations (latest): {len(head_migrations)}")
    for head in head_migrations:
        head_migration = revision_to_migration[head]
        print(f"  - {head} ({head_migration['file']})")
    
    # Find initial migrations
    initial_migrations = [m for m in migrations if m['down_revision'] is None]
    print(f"Initial migrations: {len(initial_migrations)}")
    for initial in initial_migrations:
        print(f"  - {initial['revision']} ({initial['file']})")
    
    # Report issues
    issues_found = False
    
    if branches_found:
        issues_found = True
        print(f"\n❌ BRANCHES DETECTED: {len(branches_found)} branch(es) found")
        for branch in branches_found:
            parent_migration = revision_to_migration.get(branch['parent'], {'file': 'UNKNOWN'})
            print(f"  Branch at {branch['parent']} ({parent_migration['file']}):")
            for child in branch['children']:
                child_migration = revision_to_migration[child]
                print(f"    └─ {child} ({child_migration['file']})")
    
    if orphaned_migrations:
        issues_found = True
        print(f"\n❌ ORPHANED MIGRATIONS: {len(orphaned_migrations)} found")
        for orphan in orphaned_migrations:
            print(f"  - {orphan['revision']} ({orphan['file']}) points to non-existent {orphan['down_revision']}")
    
    if len(head_migrations) > 1:
        issues_found = True
        print(f"\n❌ MULTIPLE HEADS: {len(head_migrations)} head migrations found (expected: 1)")
    
    if len(initial_migrations) > 1:
        issues_found = True
        print(f"\n❌ MULTIPLE INITIAL MIGRATIONS: {len(initial_migrations)} found (expected: 1)")
    
    if not issues_found:
        print("\n✅ SUCCESS: Migration chain is linear!")
        
        # Print the chain
        if migrations:
            print("\nMigration chain:")
            current = initial_migrations[0]['revision'] if initial_migrations else None
            chain_length = 0
            
            while current and chain_length < len(migrations):  # Prevent infinite loops
                current_migration = revision_to_migration[current]
                print(f"  {chain_length + 1}. {current} ({current_migration['file']})")
                
                # Find next migration
                next_migration = None
                for m in migrations:
                    if m['down_revision'] == current:
                        next_migration = m['revision']
                        break
                
                current = next_migration
                chain_length += 1
    
    return not issues_found


def main():
    """Main function to check migration linearity."""
    script_dir = Path(__file__).parent
    migrations_dir = script_dir.parent / "app" / "alembic" / "versions"
    
    if not migrations_dir.exists():
        print(f"Error: Migrations directory not found at {migrations_dir}")
        sys.exit(1)
    
    is_linear = check_linear_chain(migrations_dir)
    
    if is_linear:
        print("\n🎉 All checks passed! Migration chain is linear.")
        sys.exit(0)
    else:
        print("\n💥 Migration chain validation failed!")
        print("Please resolve the issues above before merging.")
        sys.exit(1)


if __name__ == "__main__":
    main()