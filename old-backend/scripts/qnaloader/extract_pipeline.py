import hashlib
import argparse
from pathlib import Path
from datetime import datetime
from typing import List, Dict, Any
import PyPDF2
from tqdm import tqdm
from google import genai
from google.genai import types
from pydantic import BaseModel, Field
from concurrent.futures import ThreadPoolExecutor, as_completed
import json
import time
import sys

from pipeline_logger import PipelineLogger
from config import Config
from thread_safe_console import console, ThreadSafeTQDM


class QuestionContent(BaseModel):
    question_type: str  # "mcq" or "paragraph_mcq"
    content: str = Field(..., description="everything else in markdown format")


class ExtractPipeline:
    """Environment-agnostic PDF extraction pipeline with parallel page processing."""
    
    def __init__(self, config: Config, test_type: str = "sat", base_path: str = None, max_workers: int = 4):
        self.config = config
        self.test_type = test_type
        self.max_workers = max_workers  # For parallel page processing
        if base_path is None:
            base_path = f"files/raw/{test_type}"
        self.raw_folder_path = Path(base_path)
        self.processed_dir = Path("files") / "processed" / test_type
        self.processed_dir.mkdir(parents=True, exist_ok=True)
        
        # Initialize Gemini client
        self.gemini_client = genai.Client(api_key=config.gemini_api_key)
        
        # Initialize logger
        self.logger = PipelineLogger(f"extract_{test_type}", f"logs/extract_logs_{test_type}.json")
    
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
    
    def _generate_file_hash(self, pdf_file_path: Path) -> str:
        """Generate MD5 hash for PDF file."""
        hash_md5 = hashlib.md5()
        with open(pdf_file_path, "rb") as f:
            for chunk in iter(lambda: f.read(4096), b""):
                hash_md5.update(chunk)
        return hash_md5.hexdigest()
    
    def list_pdf_files(self) -> List[Path]:
        """List all PDF files in the raw folder."""
        if not self.raw_folder_path.exists():
            raise FileNotFoundError(f"Folder not found: {self.raw_folder_path}")
        
        pdf_files = list(self.raw_folder_path.glob("*.pdf"))
        return sorted(pdf_files)
    
    def _is_page_split(self, page_dir: Path) -> bool:
        """Check if a page has already been split (page.pdf exists)."""
        return (page_dir / "page.pdf").exists()
    
    def _split_single_page(self, page_num: int, pdf_file_path: Path, pages_dir: Path) -> Dict[str, Any]:
        """Split a single page from the PDF."""
        page_dir = pages_dir / f"page_{page_num + 1:03d}"
        page_dir.mkdir(exist_ok=True)
        
        # Skip if already split
        if self._is_page_split(page_dir):
            return {"status": "skipped", "page": page_num + 1}
        
        try:
            # Create a fresh PDF reader for this thread to avoid race conditions
            with open(pdf_file_path, 'rb') as pdf_file:
                pdf_reader = PyPDF2.PdfReader(pdf_file)
                
                # Check if page exists
                if page_num >= len(pdf_reader.pages):
                    return {"status": "error", "page": page_num + 1, "error": f"Page {page_num + 1} does not exist in PDF"}
                
                pdf_writer = PyPDF2.PdfWriter()
                pdf_writer.add_page(pdf_reader.pages[page_num])
                
                output_pdf_path = page_dir / "page.pdf"
                with open(output_pdf_path, 'wb') as output_file:
                    pdf_writer.write(output_file)
            
            # Create simple page metadata
            page_metadata = {
                "page_number": page_num + 1,
                "source_pdf": pdf_file_path.name,
                "split_at": datetime.now().isoformat()
            }
            
            metadata_path = page_dir / "metadata.json"
            with open(metadata_path, 'w', encoding='utf-8') as f:
                json.dump(page_metadata, f, indent=2)
            
            return {"status": "split", "page": page_num + 1}
            
        except Exception as e:
            return {"status": "error", "page": page_num + 1, "error": str(e)}
    
    def _split_pdf_to_pages(self, pdf_file_path: Path, output_dir: Path) -> Dict[str, Any]:
        """Split PDF into individual pages sequentially to avoid race conditions."""
        pages_dir = output_dir / "pages"
        pages_dir.mkdir(exist_ok=True)
        
        result = {
            "total_pages": 0,
            "pages_split": 0,
            "pages_skipped": 0,
            "errors": []
        }
        
        try:
            with open(pdf_file_path, 'rb') as pdf_file:
                pdf_reader = PyPDF2.PdfReader(pdf_file)
                total_pages = len(pdf_reader.pages)
                result["total_pages"] = total_pages
                
                # Split pages sequentially to avoid PDF reader race conditions
                for page_num in range(total_pages):
                    try:
                        page_result = self._split_single_page(page_num, pdf_file_path, pages_dir)
                        
                        if page_result["status"] == "split":
                            result["pages_split"] += 1
                        elif page_result["status"] == "skipped":
                            result["pages_skipped"] += 1
                        elif page_result["status"] == "error":
                            result["errors"].append({
                                "page": page_result["page"],
                                "error": page_result.get("error", "Unknown error")
                            })
                        
                    except Exception as e:
                        error = {
                            "page": page_num + 1,
                            "error": str(e)
                        }
                        result["errors"].append(error)
                
                return result
                
        except Exception as e:
            self.logger.log(f"Error reading PDF {pdf_file_path.name}: {str(e)}", "error")
            raise
    
    def _is_page_extracted(self, page_dir: Path) -> bool:
        """Check if a page has already been extracted (has markdown files)."""
        # Look for any question_XXX.md files
        return len(list(page_dir.glob("question_*.md"))) > 0
    
    def _extract_questions_from_page(self, page_dir: Path) -> Dict[str, Any]:
        """Extract questions from a single page using Gemini API."""
        page_pdf_path = page_dir / "page.pdf"
        
        if not page_pdf_path.exists():
            raise FileNotFoundError(f"Page PDF not found: {page_pdf_path}")
        
        # Skip if already extracted
        if self._is_page_extracted(page_dir):
            existing_questions = list(page_dir.glob("question_*.md"))
            return {
                "skipped": True,
                "questions_found": len(existing_questions),
                "reason": "already_extracted"
            }
        
        try:
            # Upload PDF to Gemini
            sample_file = self.gemini_client.files.upload(file=page_pdf_path)
            
            # Define extraction prompt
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
            - Explanation: Provide a detailed explanation of the question, including any relevant context or background information.
            - Hints: Include any hints or tips that may help the student answer the question.
            - Correct answer: Provide the correct answer to the question.
            - Needs Calculator: Indicate if the question requires a calculator.

            FORMATTING REQUIREMENTS:
            - ALL mathematical expressions, equations, and formulas MUST be in LaTeX format using $$ delimiters (e.g., $$x^2 + 5x - 6 = 0$$)
            - NO HTML tags are allowed - remove all HTML formatting
            - NO image tags (<img>, <figure>, etc.) - describe visual elements in text instead
            - Use only standard Markdown formatting (headers, bold, italic, lists, etc.)
            - Mathematical symbols must use LaTeX notation (e.g., $$\\frac{1}{2}$$, $$\\sqrt{x}$$, $$\\pi$$)

            Identify the question type as either "mcq" (multiple choice) or "paragraph_mcq" (free response).
            Note: math will always be "mcq"

            Consider is paragraph_mcq only if the paragraph is considerably longer than the question itself.
            """
            
            # Generate content with thinking enabled and retry mechanism
            response = self._call_gemini_with_retry(
                model=self.config.gemini_extract_model,
                contents=[sample_file, extraction_prompt],
                config=types.GenerateContentConfig(
                    # thinking_config=types.ThinkingConfig(thinking_budget=-1),
                    response_mime_type="application/json",
                    response_schema=list[QuestionContent]
                ),
                context=f"for page {page_dir.name}"
            )
            
            # Parse the structured response
            extracted_questions: list[QuestionContent] = response.parsed
            
            # Save content as markdown files
            for i, question in enumerate(extracted_questions, 1):
                markdown_filename = f"question_{i:03d}.md"
                markdown_path = page_dir / markdown_filename
                
                # Write content to markdown file
                with open(markdown_path, 'w', encoding='utf-8') as f:
                    f.write(f"# Question {i}\n\n")
                    f.write(f"**Type:** {question.question_type}\n\n")
                    f.write(question.content)
            
            return {
                "questions_found": len(extracted_questions),
                "extraction_method": "gemini-2.5-pro",
                "extraction_timestamp": datetime.now().isoformat()
            }
            
        except Exception as e:
            self.logger.log(f"Error extracting from {page_dir.name}: {str(e)}", "error")
            raise
    
    def _extract_questions_from_all_pages(self, pages_dir: Path) -> Dict[str, Any]:
        """Extract questions from all pages in parallel after splitting is complete."""
        
        if not pages_dir.exists():
            return {"pages_extracted": 0, "pages_skipped": 0, "errors": []}
        
        page_dirs = sorted([d for d in pages_dir.iterdir() if d.is_dir() and d.name.startswith("page_")])
        
        if not page_dirs:
            return {"pages_extracted": 0, "pages_skipped": 0, "errors": []}
        
        result = {
            "pages_extracted": 0,
            "pages_skipped": 0,
            "errors": []
        }
        
        # Process all pages in parallel for question extraction
        with ThreadPoolExecutor(max_workers=self.max_workers) as executor:
            futures = {
                executor.submit(self._extract_questions_from_page, page_dir): page_dir
                for page_dir in page_dirs
            }
            
            for future in as_completed(futures):
                page_dir = futures[future]
                try:
                    extraction_result = future.result()
                    
                    if extraction_result.get("skipped"):
                        result["pages_skipped"] += 1
                    else:
                        result["pages_extracted"] += 1
                    
                except Exception as e:
                    error = {
                        "page": page_dir.name,
                        "error": str(e)
                    }
                    result["errors"].append(error)
        
        console.print(f"✅ Extraction complete: {result['pages_extracted']} new, {result['pages_skipped']} skipped")
        return result
    
    def _extract_questions_from_all_pages_with_progress(self, pages_dir: Path, pbar) -> Dict[str, Any]:
        """Extract questions from all pages with progress updates."""
        
        if not pages_dir.exists():
            return {"pages_extracted": 0, "pages_skipped": 0, "errors": []}
        
        page_dirs = sorted([d for d in pages_dir.iterdir() if d.is_dir() and d.name.startswith("page_")])
        
        if not page_dirs:
            return {"pages_extracted": 0, "pages_skipped": 0, "errors": []}
        
        result = {
            "pages_extracted": 0,
            "pages_skipped": 0,
            "errors": []
        }
        
        # Process all pages in parallel for question extraction
        with ThreadPoolExecutor(max_workers=self.max_workers) as executor:
            futures = {
                executor.submit(self._extract_questions_from_page, page_dir): page_dir
                for page_dir in page_dirs
            }
            
            for future in as_completed(futures):
                page_dir = futures[future]
                try:
                    extraction_result = future.result()
                    
                    if extraction_result.get("skipped"):
                        result["pages_skipped"] += 1
                    else:
                        result["pages_extracted"] += 1
                    
                    pbar.set_postfix({
                        "extracted": result["pages_extracted"],
                        "skipped": result["pages_skipped"], 
                        "errors": len(result["errors"])
                    })
                    
                except Exception as e:
                    error = {
                        "page": page_dir.name,
                        "error": str(e)
                    }
                    result["errors"].append(error)
                    pbar.set_postfix({
                        "extracted": result["pages_extracted"],
                        "skipped": result["pages_skipped"], 
                        "errors": len(result["errors"])
                    })
                
                pbar.update(1)
        
        return result
    
    def process_pdf(self, pdf_file_path: Path) -> Dict[str, Any]:
        """Process a single PDF file through the extraction pipeline."""
        console.print(f"📄 Processing: {pdf_file_path.name}")
        
        # Generate hash and create output directory
        file_hash = self._generate_file_hash(pdf_file_path)
        pdf_output_dir = self.processed_dir / file_hash
        pdf_output_dir.mkdir(exist_ok=True)
        
        result = {
            "pdf_file": pdf_file_path.name,
            "file_hash": file_hash,
            "output_dir": str(pdf_output_dir),
            "success": False,
            "total_pages": 0,
            "pages_processed": 0,
            "errors": []
        }
        
        try:
            # Step 1: Split PDF into pages
            console.print(f"  🔪 Splitting pages...")
            split_result = self._split_pdf_to_pages(pdf_file_path, pdf_output_dir)
            result.update(split_result)
            
            # Step 2: Extract questions from pages with progress bar
            pages_dir = pdf_output_dir / "pages"
            if pages_dir.exists():
                page_dirs = sorted([d for d in pages_dir.iterdir() if d.is_dir() and d.name.startswith("page_")])
                
                if page_dirs:
                    with ThreadSafeTQDM.create_bar(total=len(page_dirs), desc=f"  🔍 Extracting from {pdf_file_path.name}", unit="page") as pbar:
                        extraction_result = self._extract_questions_from_all_pages_with_progress(pages_dir, pbar)
                else:
                    extraction_result = {"pages_extracted": 0, "pages_skipped": 0, "errors": []}
            else:
                extraction_result = {"pages_extracted": 0, "pages_skipped": 0, "errors": []}
            
            result["pages_extracted"] = extraction_result["pages_extracted"]
            result["pages_skipped"] = extraction_result["pages_skipped"]
            result["pages_processed"] = extraction_result["pages_extracted"] + extraction_result["pages_skipped"]
            result["errors"].extend(extraction_result["errors"])
            
            result["success"] = True
            console.print(f"  ✅ Completed: {result['pages_processed']}/{result['total_pages']} pages")
            
        except Exception as e:
            result["error"] = str(e)
            console.print(f"  ❌ Failed: {str(e)}")
        
        return result
    
    def run(self, limit: int = None) -> List[Dict[str, Any]]:
        """Run the extraction pipeline on all PDFs."""
        self.logger.set_status("running")
        
        try:
            pdf_files = self.list_pdf_files()
            
            if not pdf_files:
                self.logger.log("No PDF files found in raw folder")
                self.logger.set_status("completed", {"files_processed": 0})
                return []
            
            if limit:
                pdf_files = pdf_files[:limit]
            
            self.logger.log(f"Found {len(pdf_files)} PDF files to process")
            
            results = []
            for pdf_file in pdf_files:
                result = self.process_pdf(pdf_file)
                results.append(result)
            
            # Log final summary
            successful = sum(1 for r in results if r["success"])
            total_pages = sum(r.get("pages_processed", 0) for r in results)
            
            summary = {
                "files_processed": successful,
                "total_files": len(results),
                "total_pages_extracted": total_pages
            }
            
            self.logger.set_status("completed", summary)
            self.logger.add_result({"results": results, "summary": summary})
            
            return results
            
        except Exception as e:
            self.logger.log(f"Pipeline failed: {str(e)}", "error")
            self.logger.set_status("failed", {"error": str(e)})
            raise


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Extract questions from test PDF files with parallel page processing")
    parser.add_argument("--test-type", default="sat",
                       choices=["sat", "act", "psat"],
                       help="Test type to process (default: sat)")
    parser.add_argument("--limit", type=int, help="Limit number of PDFs to process")
    parser.add_argument("--max-workers", type=int, default=4,
                       help="Maximum number of concurrent workers for page processing (default: 4)")
    
    args = parser.parse_args()
    
    # Load configuration
    config = Config.from_env()
    
    # Print Gemini API key status
    if config.gemini_api_key:
        print(f"Gemini API key loaded: {config.gemini_api_key[:10]}...")
    else:
        print("Warning: Gemini API key not found in environment")
        exit(1)
    
    # Run extraction pipeline with parallel page processing
    pipeline = ExtractPipeline(config, test_type=args.test_type, max_workers=args.max_workers)
    results = pipeline.run(limit=args.limit)
    
    print(f"\n{'='*60}")
    print("EXTRACTION PIPELINE COMPLETE (with parallel page processing)")
    print(f"{'='*60}")
    
    successful = sum(1 for r in results if r["success"])
    total_pages = sum(r.get("pages_processed", 0) for r in results)
    
    print(f"Files processed: {successful}/{len(results)}")
    print(f"Total pages extracted: {total_pages}")