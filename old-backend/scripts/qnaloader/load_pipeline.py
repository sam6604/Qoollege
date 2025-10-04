import json
import argparse
import time
from pathlib import Path
from datetime import datetime, timedelta
from typing import List, Dict, Any, Optional, Tuple
from concurrent.futures import ThreadPoolExecutor, as_completed
from sqlmodel import Session, create_engine, select

from pipeline_logger import PipelineLogger
from config import Config

# Import the models from the main app
import sys
sys.path.append(str(Path(__file__).parent.parent.parent))
from app.seeds.question_content_models import create_question_content
from app.models.question import Difficulty, Question, QuestionCreate, QuestionStatus, Subject, TestType


class LoadPipeline:
    """Environment-specific database loading pipeline."""
    
    def __init__(self, config: Config, environment: str = "development", test_type: str = "sat", processed_dir: str = None):
        self.config = config
        self.environment = environment
        self.test_type = test_type
        if processed_dir is None:
            processed_dir = f"files/processed/{test_type}"
        self.processed_dir = Path(processed_dir)

        # Initialize environment-specific logger
        self.logger = PipelineLogger(f"load_{test_type}_{environment}", f"logs/load_logs_{test_type}_{environment}.json")

        # Database connection with connection pooling
        self.engine = create_engine(
            config.database_url,
            pool_size=10,  # Number of connections to maintain in pool
            max_overflow=20,  # Maximum overflow connections allowed
            pool_pre_ping=True,  # Test connections before using
            pool_recycle=3600  # Recycle connections after 1 hour
        )

        # Cache for existing questions (loaded on first run)
        self.existing_questions_cache = None
        self.questions_added_this_session = set()

        # Cache for marker files to avoid repeated disk reads
        self.marker_cache = {}
    
    def _find_transformed_pages(self) -> List[Path]:
        """Find all pages that have been transformed (have JSON files)."""
        pages = []
        
        if not self.processed_dir.exists():
            return pages
        
        for pdf_dir in self.processed_dir.iterdir():
            if not pdf_dir.is_dir():
                continue
            
            pages_dir = pdf_dir / "pages"
            if not pages_dir.exists():
                continue
            
            for page_dir in pages_dir.iterdir():
                if not page_dir.is_dir() or not page_dir.name.startswith("page_"):
                    continue
                
                # Check if page has JSON files (meaning it's been transformed)
                json_files = list(page_dir.glob("question_*.json"))
                if json_files:
                    pages.append(page_dir)
        
        return sorted(pages)
    
    def _is_question_loaded(self, json_path: Path) -> bool:
        """Check if a specific question has already been loaded to current environment."""
        marker_name = json_path.stem + f".{self.environment}.marker"
        marker_file = json_path.parent / marker_name

        # Check cache first
        cache_key = str(marker_file)
        if cache_key in self.marker_cache:
            return self.marker_cache[cache_key]

        if not marker_file.exists():
            self.marker_cache[cache_key] = False
            return False

        # Validate marker file content
        try:
            with open(marker_file, 'r', encoding='utf-8') as f:
                content = f.read()
                if not content.strip():
                    self.logger.log(f"ERROR: Empty marker file: {marker_file}", "error")
                    marker_file.unlink()
                    self.marker_cache[cache_key] = False
                    return False
                marker_data = json.loads(content)

            # Check if load was successful
            is_loaded = marker_data.get("status") == "success"
            if not is_loaded:
                # Previous load failed, delete marker and retry
                marker_file.unlink()

            self.marker_cache[cache_key] = is_loaded
            return is_loaded

        except (json.JSONDecodeError, KeyError) as e:
            # Invalid marker file, delete and retry
            self.logger.log(f"ERROR: Invalid marker file {marker_file}: {str(e)}", "error")
            marker_file.unlink()
            self.marker_cache[cache_key] = False
            return False
    
    def _get_transform_metadata(self, page_dir: Path) -> Dict[str, Any]:
        """Read transform metadata from page directory."""
        metadata_path = page_dir / "transform_metadata.json"
        if metadata_path.exists():
            try:
                with open(metadata_path, 'r', encoding='utf-8') as f:
                    content = f.read()
                    if not content.strip():
                        self.logger.log(f"WARNING: Empty transform_metadata file: {metadata_path}", "warning")
                        return {}
                    return json.loads(content)
            except json.JSONDecodeError as e:
                self.logger.log(f"ERROR: Invalid JSON in transform_metadata {metadata_path}: {str(e)}", "error")
                return {}
        return {}
    
    def _get_page_metadata(self, page_dir: Path) -> Dict[str, Any]:
        """Get page metadata from metadata.json."""
        metadata_path = page_dir / "metadata.json"
        if metadata_path.exists():
            try:
                with open(metadata_path, 'r', encoding='utf-8') as f:
                    content = f.read()
                    if not content.strip():
                        self.logger.log(f"WARNING: Empty metadata file: {metadata_path}", "warning")
                        return {}
                    return json.loads(content)
            except json.JSONDecodeError as e:
                self.logger.log(f"ERROR: Invalid JSON in metadata {metadata_path}: {str(e)}", "error")
                return {}
        return {}
    
    def _load_existing_questions_cache(self, session: Session) -> None:
        """Load all existing questions into memory for fast duplicate checking."""
        if self.existing_questions_cache is None:
            print("  Loading existing questions into memory for fast duplicate checking...")
            start_time = time.time()

            existing_questions = session.exec(select(Question)).all()
            self.existing_questions_cache = set()

            for question in existing_questions:
                if question.content and "question_text" in question.content:
                    self.existing_questions_cache.add(question.content["question_text"])

            load_time = time.time() - start_time
            cache_size_mb = len(str(self.existing_questions_cache)) / (1024 * 1024)
            print(f"  [OK] Loaded {len(self.existing_questions_cache)} existing questions in {load_time:.2f}s (~{cache_size_mb:.2f} MB)\n")
            self.logger.log(f"Loaded {len(self.existing_questions_cache)} existing questions into cache")

    def _check_question_exists(self, question_text: str) -> bool:
        """Check if a question with the same text already exists (uses in-memory cache)."""
        # Check in the pre-loaded cache
        if question_text in self.existing_questions_cache:
            return True

        # Also check questions added during this session
        if question_text in self.questions_added_this_session:
            return True

        return False
    
    def _validate_and_format_content(self, content_data: dict) -> dict:
        """Validate content based on visual_type and return formatted content."""
        try:
            # Create the appropriate content model based on visual_type
            content_model = create_question_content(content_data)
            # Convert back to dict for storage in JSON column
            return content_model.model_dump()
        except ValueError as e:
            raise ValueError(f"Content validation failed: {str(e)}")
        except Exception as e:
            raise Exception(f"Error processing content: {str(e)}")
    
    def _get_pdf_hash(self, page_dir: Path) -> Optional[str]:
        """Extract PDF hash from the directory structure."""
        path_parts = str(page_dir).replace('\\', '/').split('/')
        for part in path_parts:
            if len(part) == 32 and all(c in '0123456789abcdef' for c in part):
                return part
        return None
    
    def _prepare_question_for_batch(self, json_path: Path) -> Optional[Tuple[Dict, Path]]:
        """Prepare a question for batch insertion (reading and validation only, no DB operations)."""
        if not json_path.exists():
            raise FileNotFoundError(f"JSON file not found: {json_path}")

        # Check if this question is already loaded
        if self._is_question_loaded(json_path):
            return None  # Skip already loaded

        # Read question data
        try:
            with open(json_path, 'r', encoding='utf-8') as f:
                content = f.read()
                if not content.strip():
                    self.logger.log(f"ERROR: Empty JSON file: {json_path}", "error")
                    raise ValueError(f"Empty JSON file: {json_path}")
                question_data = json.loads(content)
        except (json.JSONDecodeError, Exception) as e:
            self.logger.log(f"ERROR: Failed to read {json_path}: {str(e)}", "error")
            raise

        return (question_data, json_path)

    def _load_question(self, session: Session, json_path: Path, question_data: Dict = None) -> Dict[str, Any]:
        """Load a single question into the database."""
        # If question_data not provided, read it
        if question_data is None:
            prepared = self._prepare_question_for_batch(json_path)
            if prepared is None:
                return {"skipped": True, "reason": "already_loaded"}
            question_data, _ = prepared
        
        # Get the content from the question data
        content_raw = question_data.get("content", {})
        
        # Validate minimum requirements
        options = content_raw.get("options", [])
        if len(options) < 2:
            return {"skipped": True, "reason": "insufficient_options"}
        
        # Check for duplicates
        question_text = content_raw.get("question_text", "")
        if self._check_question_exists(question_text):
            return {"skipped": True, "reason": "duplicate"}
        
        # Validate content based on visual_type
        validated_content = self._validate_and_format_content(content_raw)
        
        # Get metadata
        page_metadata = self._get_page_metadata(json_path.parent)
        pdf_hash = self._get_pdf_hash(json_path.parent)
        
        # Map difficulty values to enum
        difficulty_mapping = {
            "very easy": "easy",
            "easy": "easy", 
            "medium": "medium",
            "hard": "hard",
            "very hard": "hard"
        }
        difficulty_raw = question_data.get("difficulty", "medium").lower()
        difficulty_mapped = difficulty_mapping.get(difficulty_raw, "medium")
        
        # Create question object
        question_create = QuestionCreate(
            content=validated_content,
            test_type=TestType(self.test_type.lower()),
            subject=Subject(question_data.get("subject", "math").lower()),
            category=question_data.get("category"),
            difficulty=Difficulty(difficulty_mapped),
            tags={
                "source_pdf": question_data.get("source_pdf"),
                "pdf_hash": pdf_hash,
                "page_number": question_data.get("page_number"),
                "environment": self.environment,
                "loaded_at": datetime.now().isoformat()
            },
            status=QuestionStatus.PUBLISHED,
            needs_cal=False  # Can be extracted from content if needed
        )
        
        # Create the question in database
        question = Question.model_validate(question_create)
        session.add(question)
        session.commit()
        session.refresh(question)

        # Add to our session cache to prevent duplicates within this run
        self.questions_added_this_session.add(question_text)
        
        # Create marker file for this question (batch write later for performance)
        marker_name = json_path.stem + f".{self.environment}.marker"
        marker_file = json_path.parent / marker_name

        # Write marker file asynchronously for better performance
        marker_data = {
            "status": "success",
            "environment": self.environment,
            "loaded_at": datetime.now().isoformat(),
            "question_id": str(question.id),
            "database_url": self.config.database_url
        }

        # Update cache immediately
        self.marker_cache[str(marker_file)] = True

        # Write to disk (could be batched in future)
        with open(marker_file, 'w', encoding='utf-8') as f:
            f.write(json.dumps(marker_data, indent=2))
        
        return {"created": True, "question_id": str(question.id)}
    
    def _load_page(self, page_dir: Path) -> Dict[str, Any]:
        """Load all questions from a page into the database with batch processing."""
        self.logger.log(f"Loading page: {page_dir.name} to environment: {self.environment}")

        # Find JSON files to load
        json_files = sorted(page_dir.glob("question_*.json"))

        if not json_files:
            self.logger.log(f"No JSON files found in {page_dir.name}", "warning")
            return {"skipped": True, "reason": "no_json_files"}

        result = {
            "page_dir": str(page_dir),
            "questions_created": 0,
            "questions_skipped": 0,
            "question_ids": [],
            "errors": []
        }

        # Phase 1: Parallel reading and validation of JSON files
        questions_to_load = []
        total_questions = len(json_files)

        print(f"    Reading {total_questions} question files...")
        with ThreadPoolExecutor(max_workers=5) as executor:
            future_to_path = {executor.submit(self._prepare_question_for_batch, json_path): json_path
                            for json_path in json_files}

            for future in as_completed(future_to_path):
                json_path = future_to_path[future]
                try:
                    prepared = future.result()
                    if prepared:
                        questions_to_load.append(prepared)
                    else:
                        result["questions_skipped"] += 1
                except Exception as e:
                    error = {
                        "json_file": json_path.name,
                        "error": str(e)
                    }
                    result["errors"].append(error)
                    self.logger.log(f"Error reading {json_path.name}: {str(e)}", "error")

        # Phase 2: Batch database operations
        if questions_to_load:
            session = Session(self.engine)
            try:
                # Load existing questions cache on first page
                if self.existing_questions_cache is None:
                    self._load_existing_questions_cache(session)

                # Process questions in batch
                batch_questions = []
                for question_data, json_path in questions_to_load:
                    q_idx = json_files.index(json_path) + 1
                    try:
                        # Perform all validation and preparation without DB operations
                        load_result = self._load_question(session, json_path, question_data)

                        if load_result.get("created"):
                            result["questions_created"] += 1
                            result["question_ids"].append(load_result["question_id"])
                            print(f"    [{q_idx}/{total_questions}] [OK] {json_path.name} - Created")
                        elif load_result.get("skipped"):
                            result["questions_skipped"] += 1
                            reason = load_result.get("reason", "unknown")
                            print(f"    [{q_idx}/{total_questions}] [SKIP] {json_path.name} - Skipped ({reason})")

                    except Exception as e:
                        error = {
                            "json_file": json_path.name,
                            "error": str(e)
                        }
                        result["errors"].append(error)
                        self.logger.log(f"Error loading {json_path.name}: {str(e)}", "error")
                        print(f"    [{q_idx}/{total_questions}] [ERROR] {json_path.name} - Error: {str(e)[:50]}...")

                # Log summary for this page
                self.logger.log(f"Page {page_dir.name} processed: {result['questions_created']} created, {result['questions_skipped']} skipped, {len(result['errors'])} errors")

            finally:
                session.close()

        return result
    
    def run(self, limit_pages: int = None) -> Dict[str, Any]:
        """Run the load pipeline on all transformed pages."""
        self.logger.set_status("running")
        start_time = time.time()

        try:
            # Find all pages that have been transformed
            print(f"\n{'='*60}")
            print(f"LOAD PIPELINE STARTING - {self.test_type.upper()} -> {self.environment.upper()}")
            print(f"{'='*60}")
            print("Searching for transformed pages...")

            pages = self._find_transformed_pages()

            if not pages:
                self.logger.log("No transformed pages found to load")
                self.logger.set_status("completed", {"pages_processed": 0})
                print("\n[X] No transformed pages found to load")
                return {"pages_processed": 0, "total_questions_created": 0}

            if limit_pages:
                pages = pages[:limit_pages]

            total_pages = len(pages)
            self.logger.log(f"Found {total_pages} pages to load to environment: {self.environment}")
            print(f"\n[OK] Found {total_pages} pages to process")
            print(f"[OK] Target environment: {self.environment}")
            print(f"[OK] Database: {self.config.database_url}")
            print(f"\n{'-'*60}")

            # Initialize the questions cache by loading from first page's session
            if total_pages > 0:
                print("\nInitializing duplicate detection cache...")
                with Session(self.engine) as init_session:
                    self._load_existing_questions_cache(init_session)
            print(f"{'-'*60}\n")

            # Load each page
            total_questions_created = 0
            total_questions_skipped = 0
            pages_processed = 0
            all_errors = []
            all_question_ids = []
            
            for idx, page_dir in enumerate(pages, 1):
                page_start_time = time.time()

                # Calculate progress
                progress_pct = (idx - 1) / total_pages * 100

                # Calculate ETA
                if idx > 1:
                    elapsed = time.time() - start_time
                    avg_time_per_page = elapsed / (idx - 1)
                    remaining_pages = total_pages - (idx - 1)
                    eta_seconds = avg_time_per_page * remaining_pages
                    eta = str(timedelta(seconds=int(eta_seconds)))
                else:
                    eta = "Calculating..."

                # Extract PDF name and page number for cleaner display
                path_parts = str(page_dir).replace('\\', '/').split('/')
                pdf_name = path_parts[-3] if len(path_parts) >= 3 else "unknown"
                page_name = page_dir.name

                print(f"[{idx}/{total_pages}] ({progress_pct:.1f}%) Processing: {pdf_name[:20]}.../{page_name}")
                print(f"  |-- ETA: {eta}")

                try:
                    result = self._load_page(page_dir)

                    page_time = time.time() - page_start_time

                    if not result.get("skipped"):
                        pages_processed += 1
                        created = result.get("questions_created", 0)
                        skipped = result.get("questions_skipped", 0)
                        errors = len(result.get("errors", []))

                        total_questions_created += created
                        total_questions_skipped += skipped
                        all_question_ids.extend(result.get("question_ids", []))
                        all_errors.extend(result.get("errors", []))

                        # Show results for this page
                        status_icon = "[OK]" if errors == 0 else "[WARN]"
                        print(f"  {status_icon} Completed in {page_time:.2f}s: {created} created, {skipped} skipped{f', {errors} errors' if errors > 0 else ''}")
                        print(f"  |-- Total so far: {total_questions_created} questions\n")
                    else:
                        print(f"  [SKIP] Skipped (reason: {result.get('reason', 'unknown')}) - {page_time:.2f}s\n")

                except Exception as e:
                    page_time = time.time() - page_start_time
                    error = {
                        "page_dir": str(page_dir),
                        "error": str(e)
                    }
                    all_errors.append(error)
                    self.logger.log(f"Error processing page {page_dir.name}: {str(e)}", "error")
                    print(f"  [ERROR] Error after {page_time:.2f}s: {str(e)[:100]}...\n")
            
            # Calculate final statistics
            total_time = time.time() - start_time

            # Log final summary
            summary = {
                "environment": self.environment,
                "pages_processed": pages_processed,
                "total_pages": len(pages),
                "total_questions_created": total_questions_created,
                "total_questions_skipped": total_questions_skipped,
                "total_errors": len(all_errors),
                "database_url": self.config.database_url,
                "total_time_seconds": total_time,
                "total_time_formatted": str(timedelta(seconds=int(total_time)))
            }

            self.logger.set_status("completed", summary)
            self.logger.add_result({
                "summary": summary,
                "question_ids": all_question_ids,
                "errors": all_errors
            })

            # Print final summary
            print(f"\n{'='*60}")
            print(f"LOAD PIPELINE COMPLETE - {self.test_type.upper()} -> {self.environment.upper()}")
            print(f"{'='*60}")
            print(f"[OK] Pages processed: {pages_processed}/{total_pages}")
            print(f"[OK] Questions created: {total_questions_created}")
            print(f"[OK] Questions skipped: {total_questions_skipped}")
            if len(all_errors) > 0:
                print(f"[WARN] Errors encountered: {len(all_errors)}")
            print(f"[TIME] Total time: {str(timedelta(seconds=int(total_time)))}")
            avg_time = total_time / total_pages if total_pages > 0 else 0
            print(f"[TIME] Average time per page: {avg_time:.2f}s")
            print(f"[INFO] Questions checked in memory: {len(self.existing_questions_cache) if self.existing_questions_cache else 0}")
            print(f"[INFO] New questions added this session: {len(self.questions_added_this_session)}")
            print(f"[INFO] Marker files cached: {len(self.marker_cache)}")
            print(f"{'='*60}\n")

            return summary
            
        except Exception as e:
            self.logger.log(f"Pipeline failed: {str(e)}", "error")
            self.logger.set_status("failed", {"error": str(e)})
            raise
        
        finally:
            # Always dispose of the engine
            self.engine.dispose()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Load transformed questions into database")
    parser.add_argument("--test-type", default="sat",
                       choices=["sat", "act", "psat"],
                       help="Test type to process (default: sat)")
    parser.add_argument("--env", default="development",
                       choices=["local", "development", "uat", "production"],
                       help="Environment to load data into")
    parser.add_argument("--limit-pages", type=int, help="Limit number of pages to process")

    args = parser.parse_args()

    # Load configuration for specific environment
    config = Config.for_environment(args.env)

    # Run load pipeline
    pipeline = LoadPipeline(config, args.env, test_type=args.test_type)
    summary = pipeline.run(limit_pages=args.limit_pages)