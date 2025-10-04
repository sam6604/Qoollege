import os
import json
from typing import Optional, List, Dict, Any
from dotenv import load_dotenv
import logging

logger = logging.getLogger(__name__)


class Config:
    def __init__(self):
        load_dotenv()
        self.batch_size = int(os.getenv('BATCH_SIZE', '1000'))
        self.log_level = os.getenv('LOG_LEVEL', 'INFO')
        self.migration_threads = int(os.getenv('MIGRATION_THREADS', '4'))
        self.default_admin_email = os.getenv('DEFAULT_ADMIN_EMAIL', 'admin@qoollege.com')
        self.tables_config_file = os.getenv('TABLES_CONFIG_FILE', 'tables.json')
    
    def get_db_config(self, environment: str, param: str) -> str:
        """
        Get database configuration for a specific environment.
        First tries environment-specific config, then falls back to default.
        
        Args:
            environment: One of 'local', 'development', 'uat', 'production'
            param: One of 'SERVER', 'PORT', 'DB', 'USER', 'PASSWORD'
        
        Returns:
            Configuration value
        """
        env_upper = environment.upper()
        
        # Try environment-specific config first
        env_key = f"POSTGRES_{param}_{env_upper}"
        value = os.getenv(env_key)
        
        if value:
            return value
        
        # Fall back to default config
        default_key = f"POSTGRES_{param}"
        value = os.getenv(default_key)
        
        if not value:
            raise ValueError(f"No configuration found for {param} in {environment} environment")
        
        return value
    
    def get_tables_config(self) -> List[Dict[str, Any]]:
        """
        Load tables configuration from JSON file.
        
        Returns:
            List of table configuration dictionaries
        """
        try:
            config_path = os.path.join(os.path.dirname(__file__), self.tables_config_file)
            with open(config_path, 'r') as f:
                config = json.load(f)
                return config.get('tables', [])
        except FileNotFoundError:
            logger.error(f"Tables configuration file '{self.tables_config_file}' not found")
            return []
        except json.JSONDecodeError as e:
            logger.error(f"Invalid JSON in tables configuration file: {e}")
            return []
    
    def get_migration_tables(self) -> List[str]:
        """
        Get list of table names to migrate from JSON configuration.
        
        Returns:
            List of table names
        """
        tables_config = self.get_tables_config()
        return [table['name'] for table in tables_config]
    
    def get_table_user_columns(self, table_name: str) -> List[Dict[str, Any]]:
        """
        Get user column configuration for a specific table.
        
        Args:
            table_name: Name of the table
            
        Returns:
            List of user column configurations
        """
        tables_config = self.get_tables_config()
        for table in tables_config:
            if table['name'] == table_name:
                return table.get('user_columns', [])
        return []
    
    def get_default_admin_email(self) -> str:
        """
        Get the default admin email for user ID assignments.
        
        Returns:
            Default admin email address
        """
        return self.default_admin_email