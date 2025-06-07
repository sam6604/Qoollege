import time
import logging

from sqlmodel import Session

from app.models import SQLModel
from app.uni_utils import seed_database, seed_sat_questions
from app.core.db import engine

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

def init() -> None:
    with Session(engine) as session:
        logger.info("Waiting for database to be ready...")
        max_retries = 5
        retry_count = 0
        while retry_count < max_retries:
            try:
                init_db(session)
                break
            except Exception as e:
                retry_count += 1
                if retry_count == max_retries:
                    logger.error("Max retries reached. Could not initialize database.")
                    raise
                logger.warning(f"Retry {retry_count}/{max_retries} after error: {e}")
                time.sleep(5)

def init_db(session: Session):
    """Initialize the database"""
    logger.info("Creating initial data")
    try:
        # Create tables
        # SQLModel.metadata.create_all(bind=engine)
        
        # Seed the database
        seed_database(session)
        
        seed_sat_questions(session)
        
        logger.info("Initial data created")
    except Exception as e:
        logger.error(f"Error creating initial data: {e}")
        raise

if __name__ == "__main__":
    init() 