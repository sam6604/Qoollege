"""
Configuration module for university validation scripts.
Loads environment variables from .env file and provides database connections.
"""

import os
from pathlib import Path
from dotenv import load_dotenv
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from contextlib import contextmanager

# Load environment variables from .env file
env_path = Path(__file__).parent / '.env'
load_dotenv(env_path)


class Config:
    """Configuration class for database connections and validation settings."""

    # Get the current environment
    ENVIRONMENT = os.getenv('ENVIRONMENT', 'local').lower()

    # Logging configuration
    LOG_LEVEL = os.getenv('LOG_LEVEL', 'INFO')

    # Validation configuration
    VALIDATION_BATCH_SIZE = int(os.getenv('VALIDATION_BATCH_SIZE', '50'))
    VALIDATION_TIMEOUT_SECONDS = int(os.getenv('VALIDATION_TIMEOUT_SECONDS', '300'))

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
            missing = [k for k, v in {'user': user, 'password': password, 'server': server, 'db': db}.items() if not v]
            raise ValueError(f"Missing database configuration for environment {env}: {', '.join(missing)}")

        return f"postgresql://{user}:{password}@{server}:{port}/{db}"

    @classmethod
    def validate_config(cls) -> bool:
        """Validate that the configuration is properly set."""
        try:
            url = cls.get_database_url()
            return bool(url)
        except ValueError as e:
            print(f"Configuration error: {e}")
            return False


class DatabaseManager:
    """Database manager for validation scripts."""

    def __init__(self, environment: str = None):
        """
        Initialize database manager.

        Args:
            environment: Database environment to use (local, uat, production, etc.)
        """
        self.environment = environment
        self._engine = None
        self._session_factory = None

    def get_engine(self):
        """Get SQLAlchemy engine, creating it if necessary."""
        if self._engine is None:
            database_url = Config.get_database_url(self.environment)
            self._engine = create_engine(
                database_url,
                pool_pre_ping=True,  # Verify connections before use
                pool_recycle=3600,   # Recycle connections every hour
                echo=False           # Set to True for SQL debugging
            )
        return self._engine

    def get_session_factory(self):
        """Get SQLAlchemy session factory."""
        if self._session_factory is None:
            engine = self.get_engine()
            self._session_factory = sessionmaker(bind=engine)
        return self._session_factory

    @contextmanager
    def get_session(self):
        """
        Get a database session with automatic cleanup.

        Usage:
            with db_manager.get_session() as session:
                universities = session.query(University).all()
        """
        session_factory = self.get_session_factory()
        session = session_factory()
        try:
            yield session
            session.commit()
        except Exception:
            session.rollback()
            raise
        finally:
            session.close()

    def test_connection(self) -> bool:
        """Test database connection."""
        try:
            from sqlalchemy import text
            engine = self.get_engine()
            with engine.connect() as conn:
                conn.execute(text("SELECT 1"))
            return True
        except Exception as e:
            print(f"Database connection failed: {e}")
            return False

    def execute_raw_query(self, query: str, params: tuple = None):
        """Execute a raw SQL query and return results."""
        try:
            from sqlalchemy import text
            engine = self.get_engine()
            with engine.connect() as conn:
                if params:
                    result = conn.execute(text(query), params)
                else:
                    result = conn.execute(text(query))
                return result
        except Exception as e:
            print(f"Query execution failed: {e}")
            raise

    def get_admin_user_id(self):
        """
        Get the default admin user ID for assigning published universities.
        Returns the first user with admin role, or None if not found.
        """
        try:
            with self.get_session() as session:
                # Import here to avoid circular imports
                from app.models.user import User
                from app.models.user_role import UserRole

                # Find first admin user
                admin_user = session.query(User).join(UserRole).filter(
                    UserRole.role == 'admin'
                ).first()

                if admin_user:
                    return str(admin_user.id)
                else:
                    # Fallback: get first user if no admin found
                    first_user = session.query(User).first()
                    if first_user:
                        print(f"Warning: No admin user found, using first user: {first_user.email}")
                        return str(first_user.id)

                print("Warning: No users found in database")
                return None

        except Exception as e:
            print(f"Error getting admin user ID: {e}")
            return None


def get_database_manager(environment: str = None) -> DatabaseManager:
    """
    Factory function to get a configured database manager.

    Args:
        environment: Database environment to use

    Returns:
        DatabaseManager instance
    """
    return DatabaseManager(environment)


def print_environment_info(runtime_environment: str = None):
    """Print current environment configuration."""
    current_env = runtime_environment or Config.ENVIRONMENT
    print(f"Environment: {current_env}")
    print(f"Log Level: {Config.LOG_LEVEL}")
    print(f"Batch Size: {Config.VALIDATION_BATCH_SIZE}")
    print(f"Timeout: {Config.VALIDATION_TIMEOUT_SECONDS}s")

    try:
        db_url = Config.get_database_url(runtime_environment)
        # Hide password in output
        safe_url = db_url.split('@')[1] if '@' in db_url else db_url
        print(f"Database: {safe_url}")
    except Exception as e:
        print(f"Database: Configuration error - {e}")


if __name__ == "__main__":
    # Test configuration when run directly
    print("University Validation - Configuration Test")
    print("=" * 50)

    print_environment_info()
    print()

    # Test database connection
    print("Testing database connection...")
    db_manager = get_database_manager()

    if db_manager.test_connection():
        print("✅ Database connection successful!")

        # Test admin user lookup
        admin_id = db_manager.get_admin_user_id()
        if admin_id:
            print(f"✅ Admin user found: {admin_id}")
        else:
            print("⚠️  No admin user found")
    else:
        print("❌ Database connection failed!")
        print("Please check your .env configuration.")