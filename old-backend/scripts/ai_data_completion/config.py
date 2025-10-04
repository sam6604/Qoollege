"""
Configuration module for AI data completion script.
Loads environment variables from .env file.
"""

import os
from pathlib import Path
from dotenv import load_dotenv

# Load environment variables from .env file
env_path = Path(__file__).parent / '.env'
load_dotenv(env_path)

class Config:
    """Configuration class for database connections and AI settings."""
    
    # Get the current environment
    ENVIRONMENT = os.getenv('ENVIRONMENT', 'local').lower()
    
    # Logging configuration
    LOG_LEVEL = os.getenv('LOG_LEVEL', 'INFO')
    
    # AI Configuration
    GEMINI_API_KEY = os.getenv('GEMINI_API_KEY')
    
    @classmethod
    def get_database_url(cls, environment: str = None) -> str:
        """
        Get database URL for the specified environment.
        If no environment is specified, uses the default from ENVIRONMENT variable.
        """
        env = environment or cls.ENVIRONMENT
        env = env.upper()
        
        if env == 'LOCAL':
            user = os.getenv('POSTGRES_USER_LOCAL', 'postgres')
            password = os.getenv('POSTGRES_PASSWORD_LOCAL', '')
            server = os.getenv('POSTGRES_SERVER_LOCAL', 'localhost')
            port = os.getenv('POSTGRES_PORT_LOCAL', '5432')
            db = os.getenv('POSTGRES_DB_LOCAL', 'qoollege')
        elif env == 'DEVELOPMENT':
            user = os.getenv('POSTGRES_USER_DEV')
            password = os.getenv('POSTGRES_PASSWORD_DEV')
            server = os.getenv('POSTGRES_SERVER_DEV')
            port = os.getenv('POSTGRES_PORT_DEV', '5432')
            db = os.getenv('POSTGRES_DB_DEV')
        elif env == 'UAT':
            user = os.getenv('POSTGRES_USER_UAT')
            password = os.getenv('POSTGRES_PASSWORD_UAT')
            server = os.getenv('POSTGRES_SERVER_UAT')
            port = os.getenv('POSTGRES_PORT_UAT', '5432')
            db = os.getenv('POSTGRES_DB_UAT')
        elif env == 'PRODUCTION':
            user = os.getenv('POSTGRES_USER_PROD')
            password = os.getenv('POSTGRES_PASSWORD_PROD')
            server = os.getenv('POSTGRES_SERVER_PROD')
            port = os.getenv('POSTGRES_PORT_PROD', '5432')
            db = os.getenv('POSTGRES_DB_PROD')
        else:
            raise ValueError(f"Invalid environment: {env}")
        
        if not all([user, password, server, db]):
            raise ValueError(f"Missing database configuration for environment: {env}")
        
        return f"postgresql://{user}:{password}@{server}:{port}/{db}"
    
    @classmethod
    def validate_config(cls) -> bool:
        """Validate that the configuration is properly set."""
        try:
            url = cls.get_database_url()
            api_key = cls.GEMINI_API_KEY
            return bool(url and api_key)
        except ValueError as e:
            print(f"Configuration error: {e}")
            return False