import logging
from typing import List, Dict, Any, Optional
from db_connection import DatabaseConnection
import uuid
from tqdm import tqdm
import signal
import sys

logger = logging.getLogger(__name__)

class MigrationError(Exception):
    """Custom exception for migration failures"""
    pass


class MigrationHandler:
    def __init__(self, source_db: DatabaseConnection, target_db: DatabaseConnection, 
                 batch_size: int = 1000, dry_run: bool = False, admin_email: str = None):
        self.source_db = source_db
        self.target_db = target_db
        self.batch_size = batch_size
        self.dry_run = dry_run
        self.admin_email = admin_email
        self._admin_id_cache = None
        self._interrupted = False
        
        # Set up interrupt handler
        signal.signal(signal.SIGINT, self._handle_interrupt)
    
    def _handle_interrupt(self, signum, frame):
        """Handle keyboard interrupt during migration"""
        self._interrupted = True
        print("\n\n   ⚠️  Migration interrupted by user")
        print("   🔄 Finishing current operation before stopping...")
        # Don't exit immediately - let current operation complete
    
    def check_alembic_versions(self) -> bool:
        source_version = self.source_db.get_alembic_version()
        target_version = self.target_db.get_alembic_version()
        
        if source_version is None:
            print(f"   ⚠️  Source database has no alembic_version table")
            return False
        
        if target_version is None:
            print(f"   ⚠️  Target database has no alembic_version table")
            return False
        
        print(f"   📝 Source version: {source_version}")
        print(f"   📝 Target version: {target_version}")
        
        return source_version == target_version
    
    def get_all_tables(self) -> List[str]:
        try:
            query = """
                SELECT table_name 
                FROM information_schema.tables 
                WHERE table_schema = 'public' 
                AND table_type = 'BASE TABLE'
                AND table_name != 'alembic_version'
                ORDER BY table_name
            """
            result = self.source_db.execute_query(query)
            return [row['table_name'] for row in result]
        except Exception as e:
            raise MigrationError(f"Failed to discover tables: {str(e)}")
    
    def migrate_table(self, table_name: str, user_columns: List[str] = None):
        print(f"   ⏳ Validating table structure")
        
        if not self.source_db.table_exists(table_name):
            raise MigrationError(f"Table '{table_name}' does not exist in source database")
        
        if not self.target_db.table_exists(table_name):
            raise MigrationError(f"Table '{table_name}' does not exist in target database")
        
        source_columns = self.source_db.get_table_columns(table_name)
        target_columns = self.target_db.get_table_columns(table_name)
        
        if set(source_columns) != set(target_columns):
            missing_in_target = set(source_columns) - set(target_columns)
            missing_in_source = set(target_columns) - set(source_columns)
            error_msg = f"Column mismatch for table '{table_name}':\n"
            if missing_in_target:
                error_msg += f"   Missing in target: {list(missing_in_target)}\n"
            if missing_in_source:
                error_msg += f"   Missing in source: {list(missing_in_source)}"
            raise MigrationError(error_msg)
        
        print(f"   ✅ Table structure validated ({len(source_columns)} columns)")
        
        # Show user column configuration if any
        if user_columns:
            print(f"   👤 User columns configured: {', '.join(user_columns)}")
        
        print(f"   🔄 Sync mode: Full synchronization (insert/update/delete)")
        
        primary_keys = self.source_db.get_table_primary_key(table_name)
        
        # Check if 'id' column exists and is UUID type
        has_uuid_id = 'id' in source_columns
        
        if has_uuid_id:
            self._full_sync_with_uuid(table_name, source_columns, user_columns)
        else:
            print(f"   ⚠️  No UUID 'id' column found, using primary key strategy")
            print(f"   ⚠️  Full sync not supported for tables without UUID id column")
            self._migrate_all_data(table_name, source_columns, user_columns)
    
    def _get_admin_id(self) -> Optional[str]:
        """Get admin user ID with caching"""
        if self._admin_id_cache is None and self.admin_email:
            self._admin_id_cache = self.target_db.get_admin_id(self.admin_email)
            if self._admin_id_cache:
                print(f"   👤 Using admin ID: {self._admin_id_cache} ({self.admin_email})")
            else:
                print(f"   ⚠️  Admin user not found: {self.admin_email}")
        return self._admin_id_cache
    
    def _process_user_columns(self, record: Dict[str, Any], user_columns: List[str]) -> Dict[str, Any]:
        """Process user columns and assign admin ID where configured"""
        if not user_columns:
            return record
        
        admin_id = self._get_admin_id()
        if not admin_id:
            return record
        
        processed_record = record.copy()
        for column_name in user_columns:
            if column_name in processed_record:
                # Replace ALL user column values with admin ID (not just NULL)
                # This prevents foreign key constraint violations
                processed_record[column_name] = admin_id
        
        return processed_record
    
    def _migrate_with_uuid_check(self, table_name: str, columns: List[str], user_columns: List[str] = None):
        print(f"   🔍 Checking existing records in target")
        # Get all IDs from target database
        target_ids_query = f"SELECT id FROM {table_name}"
        target_records = self.target_db.execute_query(target_ids_query)
        existing_ids = {str(record['id']) for record in target_records}
        
        print(f"   📋 Found {len(existing_ids):,} existing records in target")
        
        print(f"   🔍 Fetching source records")
        # Get all records from source database
        source_query = f"SELECT * FROM {table_name}"
        source_records = self.source_db.execute_query(source_query)
        
        print(f"   📋 Found {len(source_records):,} total records in source")
        
        records_to_insert = []
        for record in source_records:
            record_id = str(record['id'])
            if record_id not in existing_ids:
                # Process user columns before adding to insert list
                processed_record = self._process_user_columns(record, user_columns)
                records_to_insert.append(processed_record)
        
        if len(records_to_insert) == 0:
            print(f"   ✅ No new records to migrate")
            return
        
        print(f"   🔄 {len(records_to_insert):,} new records to migrate")
        
        if records_to_insert and not self.dry_run:
            self._insert_records(table_name, columns, records_to_insert, user_columns)
        elif self.dry_run:
            print(f"   🧪 DRY RUN: Would insert {len(records_to_insert):,} records")
    
    def _migrate_all_data(self, table_name: str, columns: List[str], user_columns: List[str] = None):
        # For tables without UUID id, we need a different strategy
        # Get primary keys to check for duplicates
        primary_keys = self.source_db.get_table_primary_key(table_name)
        
        if not primary_keys:
            raise MigrationError(f"Table '{table_name}' has no primary key, cannot safely migrate")
        
        print(f"   🔑 Using primary key strategy: {', '.join(primary_keys)}")
        
        print(f"   🔍 Fetching source records")
        # Get all records from source
        source_query = f"SELECT * FROM {table_name}"
        source_records = self.source_db.execute_query(source_query)
        
        print(f"   📋 Found {len(source_records):,} total records in source")
        
        # For each record, check if it exists in target
        records_to_insert = []
        print(f"   🔍 Checking for existing records in target")
        
        for record in tqdm(source_records, desc="   Checking records", unit="rec", leave=False):
            if self._interrupted:
                print("\n   ❌ Migration interrupted during record checking")
                raise MigrationError("Migration interrupted by user")
            
            # Build WHERE clause for checking existence
            where_conditions = []
            params = []
            for pk in primary_keys:
                where_conditions.append(f"{pk} = %s")
                params.append(record[pk])
            
            check_query = f"SELECT 1 FROM {table_name} WHERE " + " AND ".join(where_conditions)
            existing = self.target_db.execute_query(check_query, tuple(params))
            
            if not existing:
                # Process user columns before adding to insert list
                processed_record = self._process_user_columns(record, user_columns)
                records_to_insert.append(processed_record)
        
        if len(records_to_insert) == 0:
            print(f"   ✅ No new records to migrate")
            return
        
        print(f"   🔄 {len(records_to_insert):,} new records to migrate")
        
        if records_to_insert and not self.dry_run:
            self._insert_records(table_name, columns, records_to_insert, user_columns)
        elif self.dry_run:
            print(f"   🧪 DRY RUN: Would insert {len(records_to_insert):,} records")
    
    def _insert_records(self, table_name: str, columns: List[str], records: List[Dict[str, Any]], user_columns: List[str] = None):
        if not records:
            return
        
        print(f"   📥 Preparing data insertion")
        
        # Show user column processing summary if applicable
        if user_columns:
            print(f"   👤 Admin ID will replace ALL values in: {', '.join(user_columns)}")
        
        # Build INSERT query
        column_names = ", ".join(columns)
        placeholders = ", ".join(["%s"] * len(columns))
        insert_query = f"INSERT INTO {table_name} ({column_names}) VALUES ({placeholders})"
        
        # Convert records to tuples
        data_tuples = []
        for record in records:
            data_tuple = tuple(record.get(col) for col in columns)
            data_tuples.append(data_tuple)
        
        # Insert in batches
        total_records = len(data_tuples)
        total_batches = (total_records + self.batch_size - 1) // self.batch_size
        
        print(f"   📦 Inserting {total_records:,} records in {total_batches} batches")
        
        with tqdm(total=total_records, desc="   Inserting", unit="rec") as pbar:
            for i in range(0, total_records, self.batch_size):
                if self._interrupted:
                    print("\n   ❌ Migration interrupted during insertion")
                    raise MigrationError("Migration interrupted by user")
                
                batch = data_tuples[i:i + self.batch_size]
                batch_num = i//self.batch_size + 1
                
                try:
                    self.target_db.execute_batch(insert_query, batch)
                    pbar.update(len(batch))
                except Exception as e:
                    raise MigrationError(f"Failed to insert batch {batch_num} into '{table_name}': {str(e)}")
        
        print(f"   ✨ Successfully migrated {total_records:,} records")
    
    def _full_sync_with_uuid(self, table_name: str, columns: List[str], user_columns: List[str] = None):
        """Full synchronization with insert, update, and delete operations"""
        print(f"   🔍 Fetching all records from source and target for comparison")
        
        # Get all records from source
        source_query = f"SELECT * FROM {table_name}"
        source_records = self.source_db.execute_query(source_query)
        source_dict = {str(record['id']): record for record in source_records}
        
        # Get all records from target (optimized: fetch all at once instead of one by one)
        target_query = f"SELECT * FROM {table_name}"
        target_records = self.target_db.execute_query(target_query)
        target_dict = {str(record['id']): record for record in target_records}
        target_ids = set(target_dict.keys())
        
        print(f"   📋 Source: {len(source_dict):,} records | Target: {len(target_dict):,} records")
        
        # Track operations
        records_to_insert = []
        records_to_update = []
        records_to_delete = []
        
        # Find records to insert or update
        print(f"   🔍 Comparing records for changes")
        
        for record_id, source_record in tqdm(source_dict.items(), desc="   Analyzing", unit="rec", leave=False):
            if self._interrupted:
                print("\n   ❌ Migration interrupted during analysis")
                raise MigrationError("Migration interrupted by user")
            
            if record_id not in target_ids:
                # New record - insert
                processed_record = self._process_user_columns(source_record, user_columns)
                records_to_insert.append(processed_record)
            else:
                # Existing record - check if update needed (use cached target_dict)
                target_record = target_dict.get(record_id)
                if target_record and self._needs_update(source_record, target_record, user_columns):
                    records_to_update.append((record_id, source_record))
        
        # Find records to delete (in target but not in source)
        source_ids = set(source_dict.keys())
        for target_id in target_ids:
            if target_id not in source_ids:
                records_to_delete.append(target_id)
        
        # Print operation summary
        print(f"   📊 Operations: {len(records_to_insert):,} inserts, {len(records_to_update):,} updates, {len(records_to_delete):,} deletes")
        
        if not self.dry_run:
            # Perform deletions first (batched for efficiency)
            if records_to_delete:
                print(f"   🗑️  Deleting {len(records_to_delete):,} records")
                # Delete in batches to avoid very long IN clauses
                delete_batch_size = 1000
                with tqdm(total=len(records_to_delete), desc="   Deleting", unit="rec") as pbar:
                    for i in range(0, len(records_to_delete), delete_batch_size):
                        if self._interrupted:
                            print("\n   ❌ Migration interrupted during deletion")
                            raise MigrationError("Migration interrupted by user")
                        
                        batch = records_to_delete[i:i + delete_batch_size]
                        try:
                            self.target_db.delete_records_batch(table_name, batch)
                            pbar.update(len(batch))
                        except Exception as e:
                            raise MigrationError(f"Failed to delete batch: {str(e)}")
                print(f"   ✅ Deleted {len(records_to_delete):,} records")
            
            # Perform updates (batched for efficiency)
            if records_to_update:
                print(f"   🔄 Updating {len(records_to_update):,} records")
                # Prepare update data
                update_data = []
                for record_id, source_record in records_to_update:
                    processed_record = self._process_user_columns(source_record, user_columns)
                    # Remove id from the record dict as we pass it separately
                    update_values = {k: v for k, v in processed_record.items() if k != 'id'}
                    update_data.append((record_id, update_values))
                
                # Update in batches
                update_batch_size = 500
                with tqdm(total=len(update_data), desc="   Updating", unit="rec") as pbar:
                    for i in range(0, len(update_data), update_batch_size):
                        if self._interrupted:
                            print("\n   ❌ Migration interrupted during updates")
                            raise MigrationError("Migration interrupted by user")
                        
                        batch = update_data[i:i + update_batch_size]
                        try:
                            self.target_db.update_records_batch(table_name, batch)
                            pbar.update(len(batch))
                        except Exception as e:
                            raise MigrationError(f"Failed to update batch: {str(e)}")
                print(f"   ✅ Updated {len(records_to_update):,} records")
            
            # Perform inserts
            if records_to_insert:
                print(f"   📥 Inserting {len(records_to_insert):,} new records")
                self._insert_records(table_name, columns, records_to_insert, user_columns)
            
            if not any([records_to_insert, records_to_update, records_to_delete]):
                print(f"   ✅ Table already in sync")
        else:
            print(f"   🧪 DRY RUN: Would perform {len(records_to_insert):,} inserts, {len(records_to_update):,} updates, {len(records_to_delete):,} deletes")
    
    def _needs_update(self, source_record: Dict[str, Any], target_record: Dict[str, Any], user_columns: List[str]) -> bool:
        """Check if a record needs updating by comparing source and target"""
        # Process user columns in source record for comparison
        processed_source = self._process_user_columns(source_record, user_columns)
        
        # Compare all columns except system columns
        ignore_columns = {'created_at', 'updated_at'}  # System timestamps that might differ
        
        for column, source_value in processed_source.items():
            if column in ignore_columns:
                continue
            
            target_value = target_record.get(column)
            
            # Handle None/NULL comparison
            if source_value is None and target_value is None:
                continue
            
            # If values differ, update is needed
            if source_value != target_value:
                return True
        
        return False