import os
from pathlib import Path
from dataclasses import dataclass
from typing import Optional
from dotenv import load_dotenv


@dataclass
class Config:
    """Configuration class to hold all environment variables."""
    
    # Google Gemini API
    gemini_api_key: str
    gemini_extract_model: str
    gemini_transform_model: str
    gemini_max_retries: int
    gemini_retry_delay: float
    
    # Database configuration
    postgres_user: str
    postgres_password: str
    postgres_server: str
    postgres_port: str
    postgres_db: str
    
    # Derived properties
    database_url: str
    environment: str
    
    @classmethod
    def from_env(cls, env_path: Optional[Path] = None, environment: str = "development") -> 'Config':
        """Load configuration from environment variables.
        
        Args:
            env_path: Path to .env file. If None, defaults to qnaloader/.env
            environment: Environment name (local, development, uat, production)
        """
        if env_path is None:
            # Default to qnaloader/.env (same directory as this script)
            env_path = Path(__file__).parent / ".env"
        
        # Load environment variables
        load_dotenv(env_path)
        
        # Get all required environment variables with environment-specific overrides
        gemini_api_key = os.getenv("GEMINI_API_KEY", "")
        gemini_extract_model = os.getenv("GEMINI_EXTRACT_MODEL", "gemini-2.5-pro")
        gemini_transform_model = os.getenv("GEMINI_TRANSFORM_MODEL", "gemini-2.5-pro")
        gemini_max_retries = int(os.getenv("GEMINI_MAX_RETRIES", "3"))
        gemini_retry_delay = float(os.getenv("GEMINI_RETRY_DELAY", "1.0"))
        
        # Try environment-specific variables first, then fall back to generic ones
        postgres_user = (
            os.getenv(f"POSTGRES_USER_{environment.upper()}") or 
            os.getenv("POSTGRES_USER", "postgres")
        )
        postgres_password = (
            os.getenv(f"POSTGRES_PASSWORD_{environment.upper()}") or 
            os.getenv("POSTGRES_PASSWORD", "localpassword123")
        )
        postgres_server = (
            os.getenv(f"POSTGRES_SERVER_{environment.upper()}") or 
            os.getenv("POSTGRES_SERVER", "localhost")
        )
        postgres_port = (
            os.getenv(f"POSTGRES_PORT_{environment.upper()}") or 
            os.getenv("POSTGRES_PORT", "5432")
        )
        postgres_db = (
            os.getenv(f"POSTGRES_DB_{environment.upper()}") or 
            os.getenv("POSTGRES_DB", f"qoollege_{environment}")
        )
        
        # Build database URL
        database_url = f"postgresql://{postgres_user}:{postgres_password}@{postgres_server}:{postgres_port}/{postgres_db}"
        
        return cls(
            gemini_api_key=gemini_api_key,
            gemini_extract_model=gemini_extract_model,
            gemini_transform_model=gemini_transform_model,
            gemini_max_retries=gemini_max_retries,
            gemini_retry_delay=gemini_retry_delay,
            postgres_user=postgres_user,
            postgres_password=postgres_password,
            postgres_server=postgres_server,
            postgres_port=postgres_port,
            postgres_db=postgres_db,
            database_url=database_url,
            environment=environment
        )
    
    @classmethod
    def for_environment(cls, environment: str, env_path: Optional[Path] = None) -> 'Config':
        """Create configuration for a specific environment.
        
        Args:
            environment: Environment name (local, development, uat, production)
            env_path: Path to .env file. If None, defaults to backend/.env
        """
        return cls.from_env(env_path=env_path, environment=environment)