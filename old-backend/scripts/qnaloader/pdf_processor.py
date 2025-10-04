import json
import hashlib
from pathlib import Path
from datetime import datetime
from typing import Dict, Any, Optional, List
import PyPDF2
from tqdm import tqdm
from page_processor import PageProcessor
from config import Config


class PdfProcessor:
    def __init__(self, config: Config, pdf_file_path: str):
        self.config = config
        self.pdf_file_path = Path(pdf_file_path)
        if not self.pdf_file_path.exists():
            raise FileNotFoundError(f"PDF file not found: {pdf_file_path}")
        
        self.base_dir = Path(__file__).parent
        self.processed_dir = self.base_dir / "files" / "processed"
        
        self.processed_dir.mkdir(parents=True, exist_ok=True)
        
        self.file_hash = self._generate_file_hash()
        self.pdf_hash_dir = self.processed_dir / self.file_hash
        self.pdf_hash_dir.mkdir(exist_ok=True)
        self.log_file_path = self.pdf_hash_dir / "logs.json"
        
        self._initialize_log_file()
    
    def _generate_file_hash(self) -> str:
        hash_md5 = hashlib.md5()
        with open(self.pdf_file_path, "rb") as f:
            for chunk in iter(lambda: f.read(4096), b""):
                hash_md5.update(chunk)
        return hash_md5.hexdigest()
    
    def _initialize_log_file(self):
        if not self.log_file_path.exists():
            initial_log = {
                "file_path": str(self.pdf_file_path.absolute()),
                "file_name": self.pdf_file_path.name,
                "file_hash": self.file_hash,
                "created_at": datetime.now().isoformat(),
                "status": "initialized",
                "logs": []
            }
            self._write_log(initial_log)
            # Initial log entry is sufficient, no need for extra entry
        # No need to log if file already exists
    
    def _write_log(self, data: Dict[str, Any]):
        with open(self.log_file_path, 'w', encoding='utf-8') as f:
            json.dump(data, f, indent=2, default=str)
    
    def _read_log(self) -> Dict[str, Any]:
        if self.log_file_path.exists():
            with open(self.log_file_path, 'r', encoding='utf-8') as f:
                return json.load(f)
        return {}
    
    def _add_log_entry(self, message: str, level: str = "info", details: Optional[Dict] = None):
        log_data = self._read_log()
        if "logs" not in log_data:
            log_data["logs"] = []
        
        entry = {
            "timestamp": datetime.now().isoformat(),
            "level": level,
            "message": message
        }
        if details:
            entry["details"] = details
        
        log_data["logs"].append(entry)
        self._write_log(log_data)
    
    def _get_current_database_name(self) -> str:
        """Get the current database name from configuration."""
        return self.config.postgres_db
    
    def _check_all_pages_loaded_to_database(self, db_name: str) -> int:
        """Check how many pages are loaded to the specified database."""
        pages_dir = self.pdf_hash_dir / "pages"
        if not pages_dir.exists():
            return 0
        
        loaded_pages = 0
        for page_dir in pages_dir.iterdir():
            if page_dir.is_dir() and page_dir.name.startswith("page_"):
                page_log_path = page_dir / "logs.json"
                if page_log_path.exists():
                    with open(page_log_path, 'r', encoding='utf-8') as f:
                        page_log = json.load(f)
                    
                    database_loads = page_log.get("database_loads", {})
                    if database_loads.get(db_name, {}).get("loaded", False):
                        loaded_pages += 1
        
        return loaded_pages
    
    def process(self, process_pages: bool = True):
        """
        Process the PDF file by splitting it into pages and optionally processing each page.
        
        Args:
            process_pages: If True, process each page after splitting using PageProcessor
        
        Returns:
            Dict containing processing results
        """
        try:
            # Read current status
            log_data = self._read_log()
            current_status = log_data.get("status", "initialized")
            
            print(f"Current PDF status: {current_status}")
            
            # Get current database name
            current_db = self._get_current_database_name()
            
            # Check if completed for current database
            if current_status == "completed" and log_data.get("completed_for_database") == current_db:
                print(f"PDF already fully processed for database '{current_db}'. Pages split: {log_data.get('pages_split', 0)}")
                return {
                    "success": True,
                    "file_hash": self.file_hash,
                    "total_pages": log_data.get("total_pages", 0),
                    "pages_split": log_data.get("pages_split", 0),
                    "pages_processed": log_data.get("pages_processed", 0),
                    "message": f"PDF already fully processed for database '{current_db}'",
                    "errors": log_data.get("page_errors", [])
                }
            elif current_status == "completed" and log_data.get("completed_for_database") != current_db:
                print(f"PDF was completed for database '{log_data.get('completed_for_database')}' but current database is '{current_db}'. Need to reprocess for current database.")
                # Reset status to processing so it will reload to the new database
                log_data["status"] = "processing"
                log_data["reprocessing_for_database"] = current_db
                self._write_log(log_data)
                current_status = "processing"
            
            # If split already done but processing not completed, skip splitting
            if current_status in ["split_completed", "processing"]:
                print(f"PDF already split (status: {current_status}). Skipping to processing...")
                # Get existing split info
                with open(self.pdf_file_path, 'rb') as pdf_file:
                    pdf_reader = PyPDF2.PdfReader(pdf_file)
                    total_pages = len(pdf_reader.pages)
                pages_split = log_data.get("pages_split", 0)
                pages_processed = log_data.get("pages_processed", 0)
                page_errors = log_data.get("page_errors", [])
            else:
                # Status is "initialized" - need to split
                print("Starting PDF splitting process...")
                
                with open(self.pdf_file_path, 'rb') as pdf_file:
                    pdf_reader = PyPDF2.PdfReader(pdf_file)
                    total_pages = len(pdf_reader.pages)
                    
                    # Create pages directory inside hash folder
                    pages_dir = self.pdf_hash_dir / "pages"
                    pages_dir.mkdir(exist_ok=True)
                    
                    # Track processing statistics
                    pages_split = 0
                    pages_processed = 0
                    page_errors = []
                    
                    # Create progress bar for splitting pages
                    with tqdm(total=total_pages, desc=f"Splitting {self.pdf_file_path.name}", unit="page") as pbar:
                        for page_num in range(total_pages):
                            page_dir = pages_dir / f"page_{page_num + 1:03d}"
                            page_dir.mkdir(exist_ok=True)
                            
                            # Create page-level log (preserve existing status if page already processed)
                            page_log_path = page_dir / "logs.json"
                            if page_log_path.exists():
                                # Read existing log and preserve status if completed
                                with open(page_log_path, 'r', encoding='utf-8') as f:
                                    existing_log = json.load(f)
                                page_log = existing_log
                                # Only update split completion if not already completed
                                if page_log.get("status") != "completed":
                                    page_log.update({
                                        "split_completed_at": datetime.now().isoformat()
                                    })
                            else:
                                # Create new page log
                                page_log = {
                                    "page_number": page_num + 1,
                                    "created_at": datetime.now().isoformat(),
                                    "status": "pending",
                                    "source_pdf": self.pdf_file_path.name,
                                    "file_hash": self.file_hash
                                }
                            
                            try:
                                pdf_writer = PyPDF2.PdfWriter()
                                pdf_writer.add_page(pdf_reader.pages[page_num])
                                
                                output_pdf_path = page_dir / "page.pdf"
                                with open(output_pdf_path, 'wb') as output_file:
                                    pdf_writer.write(output_file)

                                page_log["status"] = "split_completed"
                                page_log["output_file"] = "page.pdf"
                                page_log["split_completed_at"] = datetime.now().isoformat()
                                pages_split += 1
                            except Exception as e:
                                page_log["status"] = "split_failed"
                                page_log["error"] = str(e)
                                page_log["failed_at"] = datetime.now().isoformat()
                                page_errors.append({
                                    "page": page_num + 1,
                                    "error": str(e),
                                    "step": "splitting"
                                })
                            
                            # Write page-level log (only if needed)
                            if not page_log_path.exists() or page_log.get("status") != "completed":
                                with open(page_log_path, 'w', encoding='utf-8') as f:
                                    json.dump(page_log, f, indent=2)
                            
                            pbar.update(1)
                    
                    # Update status to split_completed
                    log_data = self._read_log()
                    log_data.update({
                        "status": "split_completed",
                        "total_pages": total_pages,
                        "pages_split": pages_split,
                        "split_completed_at": datetime.now().isoformat()
                    })
                    self._write_log(log_data)
                    print(f"Splitting completed. {pages_split}/{total_pages} pages split successfully.")
            
            # At this point, we have pages_dir, total_pages, pages_split set from either path above
            pages_dir = self.pdf_hash_dir / "pages"
            
            # Process each page if requested
            if process_pages:
                # Update status to processing
                log_data = self._read_log()
                log_data["status"] = "processing"
                self._write_log(log_data)
                
                print(f"\nProcessing {pages_split} pages...")
                
                # Create progress bar for processing pages  
                with tqdm(total=pages_split, desc="Processing pages", unit="page") as pbar:
                    for page_num in range(total_pages):
                        page_dir = pages_dir / f"page_{page_num + 1:03d}"
                        
                        # Skip if page wasn't split successfully
                        if not (page_dir / "page.pdf").exists():
                            pbar.update(1)
                            continue
                        
                        try:
                            # Process the page using PageProcessor
                            page_processor = PageProcessor(self.config, str(page_dir))
                            result = page_processor.process()
                            
                            if result["success"]:
                                pages_processed += 1
                                pbar.set_postfix({"processed": pages_processed, "errors": len(page_errors)})
                            else:
                                page_errors.append({
                                    "page": page_num + 1,
                                    "error": result.get("error", "Processing failed"),
                                    "step": "processing"
                                })
                        except Exception as e:
                            print(f"Error processing page {page_num + 1}: {str(e)}")
                            page_errors.append({
                                "page": page_num + 1,
                                "error": str(e),
                                "step": "processing"
                            })
                        
                        pbar.update(1)
            else:
                # If not processing pages, just update to split_completed if we just finished splitting
                if current_status == "initialized":
                    log_data = self._read_log()
                    log_data["status"] = "split_completed"
                    self._write_log(log_data)
                
            # Update main log with completion status
            log_data = self._read_log()
            if process_pages:
                # Get current database name
                current_db = self._get_current_database_name()
                
                # Check how many pages are loaded to current database
                pages_loaded_to_db = self._check_all_pages_loaded_to_database(current_db)
                
                # Only mark as completed if ALL pages were successfully processed AND loaded to current database
                if pages_processed == pages_split and pages_split == total_pages and pages_loaded_to_db == total_pages:
                    log_data["status"] = "completed"
                    log_data["completed_at"] = datetime.now().isoformat()
                    log_data["completed_for_database"] = current_db
                else:
                    # Keep status as "processing" to allow retry
                    log_data["status"] = "processing"
                    log_data["last_processing_at"] = datetime.now().isoformat()
                    log_data["current_database"] = current_db
                    log_data["pages_loaded_to_current_db"] = pages_loaded_to_db
                log_data["pages_processed"] = pages_processed
            else:
                # Only splitting was requested
                if log_data.get("status") != "completed":
                    log_data["status"] = "split_completed"
                    log_data["pages_processed"] = None
            
            log_data["total_pages"] = total_pages
            log_data["pages_split"] = pages_split
            log_data["processing_enabled"] = process_pages
            
            if page_errors:
                log_data["page_errors"] = page_errors
            
            self._write_log(log_data)
                
            return {
                "success": True,
                "file_hash": self.file_hash,
                "total_pages": total_pages,
                "pages_split": pages_split,
                "pages_processed": pages_processed if process_pages else None,
                "errors": page_errors,
                "output_dir": str(self.pdf_hash_dir)
            }
            
        except Exception as e:
            error_msg = f"Error processing PDF: {str(e)}"
            self._add_log_entry(error_msg, "error", {"exception": str(e)})
            
            log_data = self._read_log()
            # Don't change status to failed - preserve current status for retry
            # Just log the error
            log_data["last_error"] = {
                "error": str(e),
                "timestamp": datetime.now().isoformat()
            }
            self._write_log(log_data)
            
            return {
                "success": False,
                "error": str(e),
                "file_hash": self.file_hash
            }