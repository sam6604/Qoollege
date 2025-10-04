import json
import sys
from pathlib import Path
from datetime import datetime
from typing import Dict, Any, Optional
from google import genai
from google.genai import types
from pydantic import BaseModel, Field
from sqlmodel import Session, create_engine, select
from config import Config

# Add the parent directory to sys.path to import from app/seeds
sys.path.append(str(Path(__file__).parent.parent.parent))
from app.seeds.question_content_models import MCQContent, ParagraphMCQContent, create_question_content
from app.models.question import Difficulty, Question, QuestionCreate, QuestionStatus, Subject, TestType



class QuestionContent(BaseModel):
    question_type: str  # "mcq" or "paragraph_mcq"
    content: str  = Field(..., description="everything else in markdown format")

class MCQContentResponse(BaseModel):
    subject: Subject
    category: str 
    difficulty: Difficulty
    content: MCQContent = None
    
class ParagraphMCQContentResponse(BaseModel):
    subject: Subject
    category: str 
    difficulty: Difficulty
    content: ParagraphMCQContent = None

class PageProcessor:
    def __init__(self, config: Config, page_dir_path: str):
        self.config = config
        self.page_dir = Path(page_dir_path)
        if not self.page_dir.exists():
            raise FileNotFoundError(f"Page directory not found: {page_dir_path}")
        
        self.page_pdf_path = self.page_dir / "page.pdf"
        if not self.page_pdf_path.exists():
            raise FileNotFoundError(f"Page PDF not found: {self.page_pdf_path}")
        
        self.log_file_path = self.page_dir / "logs.json"
        self.page_data = {}
        self.current_status = self._get_current_status()
        self.gemini_client = genai.Client(api_key=config.gemini_api_key)
    
    def _read_log(self) -> Dict[str, Any]:
        if self.log_file_path.exists():
            with open(self.log_file_path, 'r', encoding='utf-8') as f:
                return json.load(f)
        return {}
    
    def _write_log(self, data: Dict[str, Any]):
        with open(self.log_file_path, 'w', encoding='utf-8') as f:
            json.dump(data, f, indent=2, default=str)
    
    def _get_current_status(self) -> str:
        log_data = self._read_log()
        return log_data.get("status", "pending")
    
    def _update_status(self, status: str, additional_data: Optional[Dict] = None):
        log_data = self._read_log()
        log_data["status"] = status
        log_data[f"{status}_at"] = datetime.now().isoformat()
        
        if additional_data:
            log_data.update(additional_data)
        
        self._write_log(log_data)
        self.current_status = status
    
    def _add_process_log(self, step: str, status: str, details: Optional[Dict] = None):
        log_data = self._read_log()
        
        if "process_logs" not in log_data:
            log_data["process_logs"] = []
        
        entry = {
            "timestamp": datetime.now().isoformat(),
            "step": step,
            "status": status
        }
        
        if details:
            entry["details"] = details
        
        log_data["process_logs"].append(entry)
        self._write_log(log_data)
    
    def _should_skip_step(self, required_status: str) -> bool:
        """Check if a step should be skipped based on current status."""
        # Always read fresh status from file to avoid stale cached status
        current_status = self._get_current_status()
        
        status_hierarchy = {
            "pending": 0,
            "processing": 1,
            "extracted": 2,
            "transformed": 3,
            "loaded": 4,
            "completed": 5
        }
        
        current_level = status_hierarchy.get(current_status, 0)
        required_level = status_hierarchy.get(required_status, 0)
        
        return current_level > required_level
    
    def extract(self) -> Dict[str, Any]:
        """Extract content from the page PDF using Google Gemini API."""
        if self._should_skip_step("extracted"):
            self._add_process_log("extract", "skipped", 
                                 {"reason": f"Already in status: {self.current_status}"})
            return self._read_log().get("extraction_metadata", {})
        
        try:
            # Update status and start processing
            self._update_status("processing")
            self._add_process_log("extract", "started")
            
            # Upload PDF to Gemini
            sample_file = self.gemini_client.files.upload(
                file=self.page_pdf_path,
            )
            
            # Define the prompt for extraction
            extraction_prompt = """
            Extract all questions from this SAT practice test page. For each question, provide:

            - Subject: Extract from Evidence-Based Reading and Writing (EBRW) or Math
            - Category:
              - For EBRW: Craft and Structure, Information and Ideas, Standard English Conventions, Expression of Ideas
              - For Math: Algebra, Advanced Math, Problem Solving and Data Analysis, Geometry and Trigonometry
            - Difficulty: Determine automatically based on question complexity (very easy, easy, medium, hard, very hard)
            - Question: Include the full question text
            - Options: For multiple choice questions, provide all options
            - For English questions, include the relevant paragraph as well
            - For Evidence-Based Reading and Writing (EBRW) questions, include line numbers for reference
            - Format all content in LaTeX for mathematical expressions
            - Use markdown table if applicable
            - Use SVG if needed
            - Explanation: Provide a detailed explanation of the question, including any relevant context or background information.
            - Hints: Include any hints or tips that may help the student answer the question.
            - Correct answer: Provide the correct answer to the question.
            - Needs Calculator: Indicate if the question requires a calculator.

            Identify the question type as either "mcq" (multiple choice) or "paragraph_mcq" (free response).
            Note: math will always be "mcq"

            Consider is paragraph_mcq only if the paragraph is considerably longer than the question itself.
            """

            # Generate content with thinking enabled
            response = self.gemini_client.models.generate_content(
                model="gemini-2.5-pro",
                contents=[sample_file, extraction_prompt],
                config=types.GenerateContentConfig(
                    thinking_config=types.ThinkingConfig(thinking_budget=-1),
                    response_mime_type="application/json",
                    response_schema=list[QuestionContent]
                )
            )
            
            # Parse the structured response
            extracted_questions: list[QuestionContent] = response.parsed
            
            # Save content as markdown files
            markdown_files = []
            for i, question in enumerate(extracted_questions, 1):
                markdown_filename = f"question_{i:03d}.md"
                markdown_path = self.page_dir / markdown_filename
                
                # Write content to markdown file
                with open(markdown_path, 'w', encoding='utf-8') as f:
                    f.write(f"# Question {i}\n\n")
                    f.write(f"**Type:** {question.question_type}\n\n")
                    f.write(question.content)
                
                markdown_files.append(markdown_filename)
            
            # Convert to our internal format (store question types in logs for later use)
            extracted_data = {
                "questions": [
                    {
                        "question_type": q.question_type,
                        "markdown_file": f"question_{i:03d}.md"
                    } for i, q in enumerate(extracted_questions, 1)
                ],
                "question_types": [q.question_type for q in extracted_questions],
                "markdown_files": markdown_files,
                "metadata": {
                    "page_number": self._read_log().get("page_number"),
                    "source_pdf": self._read_log().get("source_pdf"),
                    "extraction_method": "gemini-2.5-pro",
                    "extraction_timestamp": datetime.now().isoformat(),
                    "file_id": sample_file.name,
                    "questions_found": len(extracted_questions)
                }
            }
            
            # Save minimal extraction metadata to log (no actual data)
            extraction_metadata = {
                "questions_found": len(extracted_questions),
                "question_types": [q.question_type for q in extracted_questions],
                "markdown_files": markdown_files,
                "extraction_method": "gemini-2.5-pro",
                "extraction_timestamp": datetime.now().isoformat(),
                "file_id": sample_file.name
            }
            self._update_status("extracted", {"extraction_metadata": extraction_metadata})
            self._add_process_log("extract", "completed", 
                                 {"questions_found": len(extracted_questions),
                                  "markdown_files_created": len(markdown_files),
                                  "question_types": [q.question_type for q in extracted_questions],
                                  "gemini_file_id": sample_file.name})
            
            # Store metadata for potential use by other methods
            self.page_data = {"extraction_metadata": extraction_metadata}
            return extraction_metadata
            
        except Exception as e:
            self._add_process_log("extract", "failed", {"error": str(e)})
            # Don't update status to failed - preserve current status
            # Just log the error details
            log_data = self._read_log()
            log_data["last_error"] = {
                "error": str(e),
                "failed_step": "extract",
                "timestamp": datetime.now().isoformat()
            }
            self._write_log(log_data)
            raise
    
    def transform(self) -> Dict[str, Any]:
        """Transform raw extracted data into structured questions and answers."""
        if self._should_skip_step("transformed"):
            self._add_process_log("transform", "skipped",
                                 {"reason": f"Already in status: {self.current_status}"})
            return self._read_log().get("transformation_metadata", {})
        
        if self.current_status != "extracted":
            raise ValueError(f"Cannot transform: current status is {self.current_status}, expected 'extracted'")
        
        try:
            self._add_process_log("transform", "started")
            
            # Get extraction metadata and read files directly
            log_data = self._read_log()
            extraction_metadata = log_data.get("extraction_metadata", {})
            markdown_files = extraction_metadata.get("markdown_files", [])
            
            questions_data = []
            
            # Process each markdown file directly
            question_types = extraction_metadata.get("question_types", [])
            for i, markdown_file in enumerate(markdown_files):
                # Get question type from metadata
                question_type = question_types[i] if i < len(question_types) else "mcq"
                
                if not markdown_file:
                    continue
                    
                markdown_path = self.page_dir / markdown_file
                if not markdown_path.exists():
                    continue
                
                # Read markdown content
                with open(markdown_path, 'r', encoding='utf-8') as f:
                    markdown_content = f.read()
                
                # Use wrapper class as schema for transform

                PossibleTypes = {
                    "mcq": MCQContent,
                    "paragraph_mcq": ParagraphMCQContent
                }

                if question_type not in PossibleTypes:
                    print(f"Unknown question type: {question_type}")
                    continue



                # Transform using Gemini API with proper schema
                transformation_prompt = f"""
                Transform this markdown question content into structured JSON format.
                
                The question type is: {question_type}
                
                
                Extract all information from the markdown content:
                - Question text (question_text field)
                - All options (options field as array)
                - Correct answer - convert letter to 0-based index array: A=[0], B=[1], C=[2], D=[3]
                - Explanation (explanation field)
                - Hints (hint field)
                - For paragraph_mcq: extract paragraph content as array of lines and line references if mentioned
                
                IMPORTANT: 
                - visual_type must be exactly "{question_type}"
                - correct_answer must be an array of integers, not a single integer
                - Only populate the appropriate field based on question type
                
                Markdown content:
                {markdown_content}
                """
                
                if question_type == "mcq":
                    config = types.GenerateContentConfig(
                        thinking_config=types.ThinkingConfig(thinking_budget=-1),
                        response_mime_type="application/json",
                        response_schema=MCQContentResponse
                    )
                elif question_type == "paragraph_mcq":
                    config = types.GenerateContentConfig(
                        thinking_config=types.ThinkingConfig(thinking_budget=-1),
                        response_mime_type="application/json",
                        response_schema=ParagraphMCQContentResponse
                    )


                try:
                    # Generate structured content with schema response
                    response = self.gemini_client.models.generate_content(
                        model="gemini-2.5-pro",
                        contents=[transformation_prompt],
                        config=config
                    )
                    
                    # Check if response has content
                    if not response or not hasattr(response, 'text') or not response.text or response.text.strip() == "":
                        print(f"Empty or invalid response from Gemini for {markdown_file}")
                        continue
                    
                    # Get the parsed structured response directly from schema validation
                    if not response.parsed:
                        print(f"No parsed response from Gemini for {markdown_file}")
                        continue
                    
                    # Extract the appropriate content from the wrapper
                    wrapper_response = response.parsed
                    question_json = wrapper_response.model_dump()

                    # Add metadata from log
                    question_json.update({
                        "page_number": log_data.get("page_number"),
                        "source_pdf": log_data.get("source_pdf"),
                        "markdown_file": markdown_file
                    })
                    
                    # Save transformed data as JSON file with same name as markdown file
                    json_filename = markdown_file.replace('.md', '.json')
                    json_path = self.page_dir / json_filename
                    
                    with open(json_path, 'w', encoding='utf-8') as f:
                        json.dump(question_json, f, indent=2, ensure_ascii=False)
                    
                    questions_data.append(question_json)
                    
                except Exception as e:
                    print(f"Error transforming {markdown_file}: {str(e)}")
                    continue
            
            # Aggregate data for summary
            question_types = [q.get("visual_type") for q in questions_data]
            json_files = [q.get("markdown_file", "").replace('.md', '.json') for q in questions_data if q.get("markdown_file")]
            all_options = []
            all_correct_answers = []
            difficulty_levels = []
            topics = []
            
            for q in questions_data:
                if "options" in q:
                    all_options.extend(q["options"])
                if "correct_answer" in q:
                    all_correct_answers.extend(q["correct_answer"])
            
            # Save minimal transformation metadata to log (no actual data)
            transformation_metadata = {
                "questions_processed": len(questions_data),
                "question_types": question_types,
                "json_files": json_files,
                "transformation_method": "gemini-2.5-pro",
                "transformation_timestamp": datetime.now().isoformat()
            }
            
            # Save minimal metadata to log
            self._update_status("transformed", {"transformation_metadata": transformation_metadata})
            self._add_process_log("transform", "completed", 
                                 {"questions_parsed": len(questions_data),
                                  "answer_choices_parsed": len(all_options),
                                  "json_files_created": len(json_files),
                                  "transformation_method": "gemini-2.5-pro"})
            
            # Store metadata for potential use by other methods
            self.page_data = {"transformation_metadata": transformation_metadata}
            return transformation_metadata
                
        except Exception as e:
            self._add_process_log("transform", "failed", {"error": str(e)})
            # Don't update status to failed - preserve current status
            # Just log the error details
            log_data = self._read_log()
            log_data["last_error"] = {
                "error": str(e),
                "failed_step": "transform",
                "timestamp": datetime.now().isoformat()
            }
            self._write_log(log_data)
            raise
    
    def _get_current_database_name(self) -> str:
        """Get the current database name from configuration."""
        return self.config.postgres_db
    
    def _get_database_connection(self) -> tuple[Session, Any]:
        """Create database connection using settings from configuration."""
        # Create engine and session using config's database URL
        engine = create_engine(self.config.database_url)
        session = Session(engine)
        
        return session, engine
    
    def _is_database_loaded(self, db_name: str) -> bool:
        """Check if data has been loaded to the specified database."""
        log_data = self._read_log()
        database_loads = log_data.get("database_loads", {})
        return database_loads.get(db_name, {}).get("loaded", False)
    
    def _mark_database_loaded(self, db_name: str, question_count: int):
        """Mark database as loaded with question count."""
        log_data = self._read_log()
        if "database_loads" not in log_data:
            log_data["database_loads"] = {}
        
        log_data["database_loads"][db_name] = {
            "loaded": True,
            "loaded_at": datetime.now().isoformat(),
            "question_count": question_count
        }
        self._write_log(log_data)
    
    def _check_question_exists(self, session: Session, question_text: str) -> bool:
        """Check if a question with the same text already exists."""
        # Query for existing questions with similar content
        # Since content is JSON, we need to be careful about comparison
        existing_questions = session.exec(select(Question)).all()
        
        for existing in existing_questions:
            if existing.content and existing.content.get("question_text") == question_text:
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
    
    def load(self) -> bool:
        """Load the transformed data into the database."""
        # Get current database name
        current_db = self._get_current_database_name()
        
        # Check if already loaded to current database
        if self._is_database_loaded(current_db):
            self._add_process_log("load", "skipped",
                                 {"reason": f"Already loaded to database: {current_db}"})
            return True
        
        if self._should_skip_step("loaded"):
            self._add_process_log("load", "skipped",
                                 {"reason": f"Already in status: {self.current_status}"})
            return True
        
        if self.current_status != "transformed":
            raise ValueError(f"Cannot load: current status is {self.current_status}, expected 'transformed'")
        
        try:
            self._add_process_log("load", "started")
            
            # Get transformation metadata and read JSON files directly
            log_data = self._read_log()
            transformation_metadata = log_data.get("transformation_metadata", {})
            json_files = transformation_metadata.get("json_files", [])
            
            # Get database connection
            session, engine = self._get_database_connection()
            
            load_result = {
                "success": True,
                "records_created": 0,
                "records_skipped": 0,
                "database": "postgresql",
                "table": "questions",
                "question_ids": [],
                "errors": []
            }
            
            try:
                # Process each JSON file
                for idx, json_file in enumerate(json_files):
                    try:
                        # Read question data from JSON file
                        json_path = self.page_dir / json_file
                        if not json_path.exists():
                            print(f"JSON file not found: {json_file}")
                            continue
                            
                        with open(json_path, 'r', encoding='utf-8') as f:
                            question_data = json.load(f)
                        # Get the content from the question data
                        content_raw = question_data.get("content", {})
                        
                        # Check if question has at least 2 options
                        options = content_raw.get("options", [])
                        if len(options) < 2:
                            print(f"Skipping question with less than 2 options: {json_file}")
                            load_result["records_skipped"] += 1
                            continue
                        
                        # Check for duplicates based on question text
                        question_text = content_raw.get("question_text", "")
                        if self._check_question_exists(session, question_text):
                            load_result["records_skipped"] += 1
                            continue
                        
                        # Validate content based on visual_type
                        validated_content = self._validate_and_format_content(content_raw)
                        
                        # Determine test type (default to SAT for now)
                        test_type = TestType.SAT
                        
                        # Get PDF hash from parent directory name or logs
                        pdf_hash = None
                        # Try to extract hash from the path (it's in the directory structure)
                        path_parts = str(self.page_dir).split('/')
                        for part in path_parts:
                            if len(part) == 32 and all(c in '0123456789abcdef' for c in part):
                                pdf_hash = part
                                break
                        
                        # Create question object
                        question_create = QuestionCreate(
                            content=validated_content,
                            test_type=test_type,
                            subject=Subject(question_data.get("subject", "math")),
                            category=question_data.get("category"),
                            difficulty=Difficulty(question_data.get("difficulty", "medium")),
                            tags={
                                "source_pdf": question_data.get("source_pdf"),
                                "pdf_hash": pdf_hash,
                                "page_number": question_data.get("page_number"),
                            },
                            status=QuestionStatus.PUBLISHED,
                            needs_cal=False  # Can be extracted from content if needed
                        )
                        
                        # Create the question in database
                        question = Question.model_validate(question_create)
                        session.add(question)
                        session.commit()
                        session.refresh(question)
                        
                        load_result["question_ids"].append(str(question.id))
                        load_result["records_created"] += 1
                        
                    except Exception as e:
                        error_msg = f"Question {idx + 1}: Error - {str(e)}"
                        print(error_msg)
                        load_result["errors"].append(error_msg)
                        # Continue with next question even if one fails
                        continue
            except Exception as e:
                print(f"Error processing page {self.page_dir}: {str(e)}")

            finally:
                # Always close the session
                session.close()
                engine.dispose()
            
            # Mark database as loaded with question count
            self._mark_database_loaded(current_db, load_result["records_created"])
            
            # Update status with results
            self._update_status("loaded", {"load_result": load_result})
            self._add_process_log("load", "completed", load_result)
            
            return True
            
        except Exception as e:
            self._add_process_log("load", "failed", {"error": str(e)})
            # Don't update status to failed - preserve current status
            # Just log the error details
            log_data = self._read_log()
            log_data["last_error"] = {
                "error": str(e),
                "failed_step": "load",
                "timestamp": datetime.now().isoformat()
            }
            self._write_log(log_data)
            raise
    
    def mark_completed(self) -> bool:
        """Mark the page as fully processed and completed."""
        if self.current_status == "completed":
            self._add_process_log("mark_completed", "skipped",
                                 {"reason": "Already completed"})
            return True
        
        if self.current_status != "loaded":
            raise ValueError(f"Cannot mark completed: current status is {self.current_status}, expected 'loaded'")
        
        try:
            self._add_process_log("mark_completed", "started")
            
            # Final completion
            completion_summary = {
                "processing_complete": True,
                "final_status": "completed",
                "steps_completed": ["extract", "transform", "load"],
                "etl_pipeline_version": "1.0"
            }
            
            self._update_status("completed", {"completion_summary": completion_summary})
            self._add_process_log("mark_completed", "completed", completion_summary)
            
            return True
            
        except Exception as e:
            self._add_process_log("mark_completed", "failed", {"error": str(e)})
            raise
    
    def process(self) -> Dict[str, Any]:
        """Main ETL processing pipeline that runs all steps in sequence."""
        result = {
            "page_dir": str(self.page_dir),
            "initial_status": self.current_status,
            "final_status": None,
            "success": False,
            "steps_completed": [],
            "pipeline": "ETL"
        }

        try:
            # Skip if already completed (read fresh status from file)
            current_status = self._get_current_status()
            if current_status == "completed":
                result["success"] = True
                result["final_status"] = "completed"
                result["message"] = "Page already fully processed"
                return result
            
            # Step 1: Extract raw data
            self.extract()
            result["steps_completed"].append("extract")
            
            # Step 2: Transform data into structured format
            self.transform()
            result["steps_completed"].append("transform")
            
            # Step 3: Load data into database
            if self.load():
                result["steps_completed"].append("load")
            
            # Step 4: Mark as completed
            if self.mark_completed():
                result["steps_completed"].append("mark_completed")
            
            result["success"] = True
            result["final_status"] = self.current_status
            result["message"] = "ETL pipeline completed successfully"
            
        except Exception as e:
            result["error"] = str(e)
            result["final_status"] = self.current_status
            result["message"] = f"ETL pipeline failed at status: {self.current_status}"
        
        return result


# Example usage
if __name__ == "__main__":
    # Example: Process a single page
    page_path = "files/processed/749ac397c00b05b9320d0e97b5fa96ca/pages/page_001"
    
    try:
        # Load configuration
        config = Config.from_env()
        processor = PageProcessor(config, page_path)
        result = processor.process()
        print(json.dumps(result, indent=2))
    except Exception as e:
        print(f"Error: {e}")