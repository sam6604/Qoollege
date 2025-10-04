import psycopg2
from psycopg2.extras import RealDictCursor, execute_batch
import logging
from typing import List, Dict, Any, Optional

logger = logging.getLogger(__name__)


class DatabaseConnection:
    def __init__(self, host: str, port: str, database: str, user: str, password: str):
        self.host = host
        self.port = port
        self.database = database
        self.user = user
        self.password = password
        self.connection = None
        self.connect()
    
    def connect(self):
        try:
            self.connection = psycopg2.connect(
                host=self.host,
                port=self.port,
                database=self.database,
                user=self.user,
                password=self.password
            )
            self.connection.autocommit = False
            logger.info(f"Connected to PostgreSQL database {self.database} on {self.host}:{self.port}")
        except psycopg2.Error as e:
            logger.error(f"Failed to connect to PostgreSQL database: {e}")
            raise
    
    def execute_query(self, query: str, params: Optional[tuple] = None) -> List[Dict[str, Any]]:
        try:
            with self.connection.cursor(cursor_factory=RealDictCursor) as cursor:
                cursor.execute(query, params)
                return cursor.fetchall()
        except psycopg2.Error as e:
            logger.error(f"Query execution failed: {e}")
            self.connection.rollback()
            raise
    
    def execute_batch(self, query: str, data: List[tuple]):
        try:
            with self.connection.cursor() as cursor:
                execute_batch(cursor, query, data)
                self.connection.commit()
        except psycopg2.Error as e:
            logger.error(f"Batch execution failed: {e}")
            self.connection.rollback()
            raise
    
    def get_alembic_version(self) -> Optional[str]:
        try:
            query = "SELECT version_num FROM alembic_version LIMIT 1"
            result = self.execute_query(query)
            if result:
                return result[0]['version_num']
            return None
        except psycopg2.Error:
            logger.warning("No alembic_version table found")
            return None
    
    def get_table_columns(self, table_name: str) -> List[str]:
        query = """
            SELECT column_name 
            FROM information_schema.columns 
            WHERE table_schema = 'public' 
            AND table_name = %s
            ORDER BY ordinal_position
        """
        result = self.execute_query(query, (table_name,))
        return [row['column_name'] for row in result]
    
    def get_table_primary_key(self, table_name: str) -> List[str]:
        query = """
            SELECT kcu.column_name
            FROM information_schema.table_constraints tc
            JOIN information_schema.key_column_usage kcu
            ON tc.constraint_name = kcu.constraint_name
            WHERE tc.table_schema = 'public'
            AND tc.table_name = %s
            AND tc.constraint_type = 'PRIMARY KEY'
            ORDER BY kcu.ordinal_position
        """
        result = self.execute_query(query, (table_name,))
        return [row['column_name'] for row in result]
    
    def table_exists(self, table_name: str) -> bool:
        query = """
            SELECT EXISTS (
                SELECT 1
                FROM information_schema.tables
                WHERE table_schema = 'public'
                AND table_name = %s
            )
        """
        result = self.execute_query(query, (table_name,))
        return result[0]['exists'] if result else False
    
    def get_row_count(self, table_name: str) -> int:
        query = f"SELECT COUNT(*) as count FROM {table_name}"
        result = self.execute_query(query)
        return result[0]['count'] if result else 0
    
    def get_admin_id(self, email: str) -> Optional[str]:
        """Get admin user ID from target database by email"""
        try:
            query = 'SELECT id FROM "user" WHERE email = %s'
            result = self.execute_query(query, (email,))
            return result[0]['id'] if result else None
        except psycopg2.Error as e:
            logger.error(f"Failed to fetch admin ID for email {email}: {e}")
            return None
    
    def get_record_by_id(self, table_name: str, record_id: str) -> Optional[Dict[str, Any]]:
        """Get a single record by ID"""
        try:
            query = f"SELECT * FROM {table_name} WHERE id = %s"
            result = self.execute_query(query, (record_id,))
            return result[0] if result else None
        except psycopg2.Error as e:
            logger.error(f"Failed to fetch record {record_id} from {table_name}: {e}")
            return None
    
    def update_record(self, table_name: str, record_id: str, columns: List[str], values: tuple):
        """Update a single record by ID"""
        try:
            set_clause = ", ".join([f"{col} = %s" for col in columns])
            query = f"UPDATE {table_name} SET {set_clause} WHERE id = %s"
            params = values + (record_id,)
            
            with self.connection.cursor() as cursor:
                cursor.execute(query, params)
                self.connection.commit()
                return cursor.rowcount
        except psycopg2.Error as e:
            logger.error(f"Failed to update record {record_id} in {table_name}: {e}")
            self.connection.rollback()
            raise
    
    def delete_record(self, table_name: str, record_id: str):
        """Delete a single record by ID"""
        try:
            query = f"DELETE FROM {table_name} WHERE id = %s"
            with self.connection.cursor() as cursor:
                cursor.execute(query, (record_id,))
                self.connection.commit()
                return cursor.rowcount
        except psycopg2.Error as e:
            logger.error(f"Failed to delete record {record_id} from {table_name}: {e}")
            self.connection.rollback()
            raise
    
    def delete_records_batch(self, table_name: str, record_ids: List[str]):
        """Delete multiple records by IDs in a single query"""
        if not record_ids:
            return 0
        try:
            placeholders = ','.join(['%s'] * len(record_ids))
            query = f"DELETE FROM {table_name} WHERE id IN ({placeholders})"
            with self.connection.cursor() as cursor:
                cursor.execute(query, tuple(record_ids))
                self.connection.commit()
                return cursor.rowcount
        except psycopg2.Error as e:
            logger.error(f"Failed to delete {len(record_ids)} records from {table_name}: {e}")
            self.connection.rollback()
            raise
    
    def update_records_batch(self, table_name: str, updates: List[tuple]):
        """Batch update records using psycopg2 execute_batch"""
        if not updates:
            return
        try:
            # updates is a list of (id, column_values_dict) tuples
            first_record = updates[0][1]
            columns = [col for col in first_record.keys() if col != 'id']
            
            set_clause = ", ".join([f"{col} = %s" for col in columns])
            query = f"UPDATE {table_name} SET {set_clause} WHERE id = %s"
            
            # Convert to format needed by execute_batch
            data_tuples = []
            for record_id, values in updates:
                data_tuple = tuple(values.get(col) for col in columns) + (record_id,)
                data_tuples.append(data_tuple)
            
            with self.connection.cursor() as cursor:
                execute_batch(cursor, query, data_tuples)
                self.connection.commit()
        except psycopg2.Error as e:
            logger.error(f"Failed to batch update {len(updates)} records in {table_name}: {e}")
            self.connection.rollback()
            raise
    
    def get_all_ids(self, table_name: str) -> set:
        """Get all IDs from a table"""
        try:
            query = f"SELECT id FROM {table_name}"
            result = self.execute_query(query)
            return {str(record['id']) for record in result}
        except psycopg2.Error as e:
            logger.error(f"Failed to fetch all IDs from {table_name}: {e}")
            return set()
    
    def close(self):
        if self.connection:
            self.connection.close()
            logger.info(f"Disconnected from PostgreSQL database {self.database}")