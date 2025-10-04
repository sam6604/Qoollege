import json
import argparse
from pathlib import Path
from datetime import datetime
from typing import List, Dict, Any
from google import genai
from google.genai import types
from pydantic import BaseModel
from tqdm import tqdm
from concurrent.futures import ThreadPoolExecutor, as_completed
import time
import sys

from pipeline_logger import PipelineLogger
from config import Config
from thread_safe_console import console, ThreadSafeTQDM


# Import the content models from the main app
import sys
sys.path.append(str(Path(__file__).parent.parent.parent))
from app.seeds.question_content_models import MCQContent, ParagraphMCQContent
from app.models.question import Difficulty, Subject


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


class TransformPipeline:
    """Environment-agnostic transformation pipeline with parallel question processing."""
    
    def __init__(self, config: Config, test_type: str = "sat", processed_dir: str = None, max_workers: int = 4):
        self.config = config
        self.test_type = test_type
        self.max_workers = max_workers  # For parallel question processing
        if processed_dir is None:
            processed_dir = f"files/processed/{test_type}"
        self.processed_dir = Path(processed_dir)
        
        # Initialize Gemini client
        self.gemini_client = genai.Client(api_key=config.gemini_api_key)
        
        # Initialize logger
        self.logger = PipelineLogger(f"transform_{test_type}", f"logs/transform_logs_{test_type}.json")
    
    def _call_gemini_with_retry(self, model: str, contents: list, config: types.GenerateContentConfig, context: str = "") -> types.GenerateContentResponse:
        """Call Gemini API with retry mechanism."""
        last_error = None
        
        for attempt in range(self.config.gemini_max_retries):
            try:
                response = self.gemini_client.models.generate_content(
                    model=model,
                    contents=contents,
                    config=config
                )
                return response
                
            except Exception as e:
                last_error = e
                attempt_num = attempt + 1
                self.logger.log(f"Gemini API call failed (attempt {attempt_num}/{self.config.gemini_max_retries}) {context}: {str(e)}", "warning")
                
                if attempt_num < self.config.gemini_max_retries:
                    console.print(f"⚠️ API call failed, retrying in {self.config.gemini_retry_delay}s... (attempt {attempt_num}/{self.config.gemini_max_retries})")
                    time.sleep(self.config.gemini_retry_delay)
                else:
                    # Final attempt failed
                    error_msg = f"Gemini API call failed after {self.config.gemini_max_retries} attempts {context}: {str(last_error)}"
                    self.logger.log(error_msg, "error")
                    console.print(f"❌ {error_msg}")
                    console.print("🛑 Stopping pipeline execution due to repeated API failures")
                    raise Exception(error_msg)
    
    def _find_extracted_pages(self) -> List[Path]:
        """Find all pages that have been extracted (have markdown files)."""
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
                
                # Check if page has markdown files (meaning it's been extracted)
                markdown_files = list(page_dir.glob("question_*.md"))
                if markdown_files:
                    pages.append(page_dir)
        
        return sorted(pages)
    
    def _is_page_transformed(self, page_dir: Path) -> bool:
        """Check if a page has already been transformed (has JSON files)."""
        json_files = list(page_dir.glob("question_*.json"))
        return len(json_files) > 0
    
    def _get_question_type_from_markdown(self, markdown_path: Path) -> str:
        """Extract question type from markdown file."""
        try:
            with open(markdown_path, 'r', encoding='utf-8') as f:
                content = f.read()
                # Look for **Type:** line
                for line in content.split('\n'):
                    if line.startswith("**Type:**"):
                        return line.replace("**Type:**", "").strip()
        except Exception:
            pass
        return "mcq"  # default
    
    def _transform_single_markdown(self, markdown_path: Path, page_metadata: Dict[str, Any]) -> Dict[str, Any]:
        """Transform a single markdown file to JSON."""
        json_path = markdown_path.with_suffix('.json')
        
        # Check if JSON already exists for this markdown file
        if json_path.exists():
            return {"status": "skipped", "file": markdown_path.name}
        
        try:
            # Get question type from markdown
            question_type = self._get_question_type_from_markdown(markdown_path)
            
            # Read markdown content
            with open(markdown_path, 'r', encoding='utf-8') as f:
                markdown_content = f.read()
            
            # Define transformation prompt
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
            
            FORMATTING REQUIREMENTS:
            - Ensure ALL mathematical expressions are in LaTeX format using $$ delimiters
            - Mathematical expressions should be treated as STRING LITERALS, not code to execute
            - Example: The text "$$x^2 + 5x - 6 = 0$$" should remain as the exact string "$$x^2 + 5x - 6 = 0$$"
            - LaTeX symbols like $$\\frac{{1}}{{2}}$$, $$\\sqrt{{x}}$$, $$\\pi$$ should remain as literal strings
            - Remove ALL HTML tags and convert to plain text or markdown
            - Remove ALL image tags (<img>, <figure>, etc.) and replace with text descriptions
            - Convert any remaining HTML formatting to standard markdown
            - DO NOT interpret mathematical variables as Python variables - treat them as text content
            
            IMPORTANT: 
            - visual_type must be exactly "{question_type}"
            - correct_answer must be an array of integers, not a single integer
            - Only populate the appropriate field based on question type
            
            Markdown content:
            {markdown_content}
            """
            
            # Choose appropriate schema based on question type
            if question_type == "mcq":
                config = types.GenerateContentConfig(
                    # thinking_config=types.ThinkingConfig(thinking_budget=-1),
                    response_mime_type="application/json",
                    response_schema=MCQContentResponse
                )
            elif question_type == "paragraph_mcq":
                config = types.GenerateContentConfig(
                    # thinking_config=types.ThinkingConfig(thinking_budget=-1),
                    response_mime_type="application/json",
                    response_schema=ParagraphMCQContentResponse
                )
            else:
                raise ValueError(f"Unknown question type: {question_type}")
            
            # Generate structured content with retry mechanism
            response = self._call_gemini_with_retry(
                model=self.config.gemini_transform_model,
                contents=[transformation_prompt],
                config=config,
                context=f"for {markdown_path.name}"
            )
            
            # Validate response
            if not response or not hasattr(response, 'text') or not response.text or response.text.strip() == "":
                raise ValueError(f"Empty or invalid response from Gemini for {markdown_path.name}")
            
            if not response.parsed:
                # Log the raw response for debugging
                self.logger.log(f"No parsed response from Gemini for {markdown_path.name}. Raw response: {response.text[:500]}...", "error")
                raise ValueError(f"No parsed response from Gemini for {markdown_path.name}")
            
            # Extract the structured response with error handling
            try:
                wrapper_response = response.parsed
                question_json = wrapper_response.model_dump()
            except Exception as e:
                # Log the parsing error and raw response for debugging
                self.logger.log(f"Error parsing response for {markdown_path.name}: {str(e)}. Raw response: {response.text[:500]}...", "error")
                raise ValueError(f"Error parsing response for {markdown_path.name}: {str(e)}")
            
            # Add metadata
            question_json.update({
                "page_number": page_metadata.get("page_number"),
                "source_pdf": page_metadata.get("source_pdf"),
                "markdown_file": markdown_path.name
            })
            
            # Save as JSON file with safe serialization
            try:
                with open(json_path, 'w', encoding='utf-8') as f:
                    json.dump(question_json, f, indent=2, ensure_ascii=False)
            except Exception as e:
                self.logger.log(f"Error saving JSON for {markdown_path.name}: {str(e)}", "error")
                raise ValueError(f"Error saving JSON for {markdown_path.name}: {str(e)}")
            
            return {"status": "processed", "file": markdown_path.name}
            
        except Exception as e:
            return {"status": "error", "file": markdown_path.name, "error": str(e)}
    
    def _get_page_metadata(self, page_dir: Path) -> Dict[str, Any]:
        """Get page metadata from metadata.json."""
        metadata_path = page_dir / "metadata.json"
        if metadata_path.exists():
            with open(metadata_path, 'r', encoding='utf-8') as f:
                return json.load(f)
        return {}
    
    def _transform_page(self, page_dir: Path) -> Dict[str, Any]:
        """Transform all questions in a page from markdown to JSON using parallel processing."""
        
        # Check if already transformed
        if self._is_page_transformed(page_dir):
            existing_json = list(page_dir.glob("question_*.json"))
            return {
                "skipped": True, 
                "reason": "already_transformed",
                "questions_found": len(existing_json)
            }
        
        # Find markdown files to transform
        markdown_files = sorted(page_dir.glob("question_*.md"))
        
        if not markdown_files:
            return {"skipped": True, "reason": "no_markdown_files"}
        
        result = {
            "page_dir": str(page_dir),
            "questions_processed": 0,
            "questions_skipped": 0,
            "errors": []
        }
        
        # Get page metadata once
        page_metadata = self._get_page_metadata(page_dir)
        
        # Transform each markdown file in parallel
        with ThreadPoolExecutor(max_workers=self.max_workers) as executor:
            futures = {
                executor.submit(self._transform_single_markdown, markdown_path, page_metadata): markdown_path
                for markdown_path in markdown_files
            }
            
            for future in as_completed(futures):
                markdown_path = futures[future]
                try:
                    transform_result = future.result()
                    
                    if transform_result["status"] == "processed":
                        result["questions_processed"] += 1
                    elif transform_result["status"] == "skipped":
                        result["questions_skipped"] += 1
                    elif transform_result["status"] == "error":
                        error = {
                            "markdown_file": transform_result["file"],
                            "error": transform_result.get("error", "Unknown error")
                        }
                        result["errors"].append(error)
                    
                except Exception as e:
                    error = {
                        "markdown_file": markdown_path.name,
                        "error": str(e)
                    }
                    result["errors"].append(error)
        
        return result
    
    def run(self, limit_pages: int = None) -> Dict[str, Any]:
        """Run the transformation pipeline on all extracted pages."""
        self.logger.set_status("running")
        
        try:
            # Find all pages that have been extracted
            pages = self._find_extracted_pages()
            
            if not pages:
                self.logger.log("No extracted pages found to transform")
                self.logger.set_status("completed", {"pages_processed": 0})
                return {"pages_processed": 0, "total_questions": 0}
            
            if limit_pages:
                pages = pages[:limit_pages]
            
            # Transform each page with progress bar
            total_questions = 0
            pages_processed = 0
            pages_skipped = 0
            all_errors = []
            
            with ThreadSafeTQDM.create_bar(total=len(pages), desc="🔄 Transforming pages", unit="page") as main_pbar:
                for page_dir in pages:
                    try:
                        result = self._transform_page(page_dir)
                        
                        if result.get("skipped"):
                            pages_skipped += 1
                        else:
                            pages_processed += 1
                            total_questions += result.get("questions_processed", 0)
                            all_errors.extend(result.get("errors", []))
                        
                        main_pbar.set_postfix({
                            "processed": pages_processed,
                            "skipped": pages_skipped,
                            "questions": total_questions,
                            "errors": len(all_errors)
                        })
                        
                    except Exception as e:
                        error = {
                            "page_dir": str(page_dir),
                            "error": str(e)
                        }
                        all_errors.append(error)
                    
                    main_pbar.update(1)
            
            # Log final summary
            summary = {
                "pages_processed": pages_processed,
                "pages_skipped": pages_skipped,
                "total_pages": len(pages),
                "total_questions": total_questions,
                "total_errors": len(all_errors)
            }
            
            self.logger.set_status("completed", summary)
            self.logger.add_result({"summary": summary, "errors": all_errors})
            
            return summary
            
        except Exception as e:
            self.logger.log(f"Pipeline failed: {str(e)}", "error")
            self.logger.set_status("failed", {"error": str(e)})
            raise


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Transform extracted questions with parallel processing")
    parser.add_argument("--test-type", default="sat",
                       choices=["sat", "act", "psat"],
                       help="Test type to process (default: sat)")
    parser.add_argument("--limit-pages", type=int, help="Limit number of pages to process")
    parser.add_argument("--max-workers", type=int, default=4,
                       help="Maximum number of concurrent workers for question processing (default: 4)")
    
    args = parser.parse_args()
    
    # Load configuration
    config = Config.from_env()
    
    # Print Gemini API key status
    if config.gemini_api_key:
        print(f"Gemini API key loaded: {config.gemini_api_key[:10]}...")
    else:
        print("Warning: Gemini API key not found in environment")
        exit(1)
    
    # Run transformation pipeline with parallel question processing
    pipeline = TransformPipeline(config, test_type=args.test_type, max_workers=args.max_workers)
    summary = pipeline.run(limit_pages=args.limit_pages)
    
    print(f"\n{'='*60}")
    print("TRANSFORMATION PIPELINE COMPLETE (with parallel question processing)")
    print(f"{'='*60}")
    print(f"Pages processed: {summary['pages_processed']}/{summary['total_pages']}")
    print(f"Total questions transformed: {summary['total_questions']}")
    if summary['total_errors'] > 0:
        print(f"Errors encountered: {summary['total_errors']}")