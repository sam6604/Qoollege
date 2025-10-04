#!/usr/bin/env python3
import argparse
import logging
import sys
import signal
from typing import Optional
from db_connection import DatabaseConnection
from migration_handler import MigrationHandler
from config import Config

# Custom formatter for better visual output
class ColoredFormatter(logging.Formatter):
    COLORS = {
        'DEBUG': '\033[36m',    # Cyan
        'INFO': '\033[32m',     # Green
        'WARNING': '\033[33m',  # Yellow
        'ERROR': '\033[31m',    # Red
        'CRITICAL': '\033[35m', # Magenta
    }
    RESET = '\033[0m'
    
    def format(self, record):
        color = self.COLORS.get(record.levelname, '')
        record.levelname = f"{color}{record.levelname}{self.RESET}"
        return super().format(record)

# Setup logging with visual formatting
handler = logging.StreamHandler()
handler.setFormatter(ColoredFormatter('%(levelname)s | %(message)s'))
logger = logging.getLogger(__name__)
logger.setLevel(logging.INFO)
logger.addHandler(handler)

# Prevent duplicate logs
logger.propagate = False


def parse_arguments():
    parser = argparse.ArgumentParser(
        description='Migrate database tables from source to target environment'
    )
    parser.add_argument(
        '--source',
        required=True,
        choices=['local', 'development', 'uat', 'production'],
        help='Source database environment'
    )
    parser.add_argument(
        '--target',
        required=True,
        choices=['local', 'development', 'uat', 'production'],
        help='Target database environment'
    )
    parser.add_argument(
        '--dry-run',
        action='store_true',
        help='Perform a dry run without actually migrating data'
    )
    return parser.parse_args()


def print_banner():
    banner = """
╔═══════════════════════════════════════════════════════════════╗
║                    DATABASE MIGRATION TOOL                    ║
╚═══════════════════════════════════════════════════════════════╝
    """
    print(banner)

def print_section(title: str):
    print(f"\n{'='*60}")
    print(f"  {title}")
    print(f"{'='*60}")

def print_step(step: str, status: str = "⏳"):
    print(f"{status} {step}")

def print_success(message: str):
    print(f"✅ {message}")

def print_error(message: str):
    print(f"❌ {message}")

def print_warning(message: str):
    print(f"⚠️  {message}")

def signal_handler(signum, frame):
    """Handle keyboard interrupt gracefully"""
    print_section("MIGRATION INTERRUPTED")
    print_error("Migration cancelled by user (Ctrl+C)")
    print("💡 Cleaning up connections...")
    sys.exit(130)  # Standard exit code for SIGINT

def main():
    # Register signal handler for graceful shutdown
    signal.signal(signal.SIGINT, signal_handler)
    signal.signal(signal.SIGTERM, signal_handler)
    
    args = parse_arguments()
    
    print_banner()
    print_section(f"MIGRATION: {args.source.upper()} → {args.target.upper()}")
    
    if args.source == args.target:
        print_error("Source and target environments cannot be the same")
        sys.exit(1)
    
    try:
        config = Config()
        
        print_step(f"Connecting to source database ({args.source})")
        source_db = DatabaseConnection(
            host=config.get_db_config(args.source, 'SERVER'),
            port=config.get_db_config(args.source, 'PORT'),
            database=config.get_db_config(args.source, 'DB'),
            user=config.get_db_config(args.source, 'USER'),
            password=config.get_db_config(args.source, 'PASSWORD')
        )
        print_success(f"Connected to source: {source_db.database}@{source_db.host}")
        
        print_step(f"Connecting to target database ({args.target})")
        target_db = DatabaseConnection(
            host=config.get_db_config(args.target, 'SERVER'),
            port=config.get_db_config(args.target, 'PORT'),
            database=config.get_db_config(args.target, 'DB'),
            user=config.get_db_config(args.target, 'USER'),
            password=config.get_db_config(args.target, 'PASSWORD')
        )
        print_success(f"Connected to target: {target_db.database}@{target_db.host}")
        
        migration_handler = MigrationHandler(
            source_db=source_db,
            target_db=target_db,
            batch_size=config.batch_size,
            dry_run=args.dry_run,
            admin_email=config.get_default_admin_email()
        )
        
        print_section("SCHEMA VALIDATION")
        print_step("Checking Alembic migration versions")
        if not migration_handler.check_alembic_versions():
            print_error("Alembic versions do not match between databases")
            print_error("Migration cannot proceed with schema mismatch")
            sys.exit(1)
        print_success("Schema versions are compatible")
        
        tables_config = config.get_tables_config()
        if not tables_config:
            print_step("No tables configuration found, discovering all tables")
            table_names = migration_handler.get_all_tables()
            tables_config = [{'name': name, 'user_columns': []} for name in table_names]
        
        print_section("MIGRATION PLAN")
        print(f"📋 Tables to migrate: {len(tables_config)}")
        for i, table_config in enumerate(tables_config, 1):
            table_name = table_config['name']
            user_cols = table_config.get('user_columns', [])
            user_col_info = f" ({len(user_cols)} user columns)" if user_cols else ""
            print(f"   {i:2d}. {table_name}{user_col_info}")
        
        print(f"📦 Batch size: {config.batch_size} records")
        print(f"👤 Admin email: {config.get_default_admin_email()}")
        
        if args.dry_run:
            print_warning("DRY RUN MODE - No data will be migrated")
        
        print_section("DATA MIGRATION")
        
        for i, table_config in enumerate(tables_config, 1):
            table_name = table_config['name']
            user_columns = table_config.get('user_columns', [])
            print(f"\n[{i}/{len(tables_config)}] Processing table: {table_name}")
            print("-" * 50)
            try:
                migration_handler.migrate_table(table_name, user_columns)
            except Exception as e:
                print_error(f"Failed to migrate table '{table_name}': {str(e)}")
                print_error("Migration stopped due to table failure")
                raise  # Re-raise to trigger the outer exception handler
        
        print_section("MIGRATION COMPLETE")
        print_success("All tables migrated successfully!")
        print(f"✨ Migration from {args.source} to {args.target} completed\n")
        
    except Exception as e:
        print_section("MIGRATION FAILED")
        print_error(f"Migration failed: {str(e)}")
        print("\n💡 Check the error above and verify your configuration")
        sys.exit(1)
    finally:
        if 'source_db' in locals():
            source_db.close()
        if 'target_db' in locals():
            target_db.close()


if __name__ == '__main__':
    main()