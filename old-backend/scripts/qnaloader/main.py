# DEPRECATED: This file is deprecated in favor of the separated pipeline approach.
# Use run_pipeline.py instead, which provides cleaner separation of:
# - extract_pipeline.py (environment agnostic)  
# - transform_pipeline.py (environment agnostic)
# - load_pipeline.py (environment specific)
#
# See README.md for usage instructions.

from pathlib import Path
from typing import List
from pdf_processor import PdfProcessor
from config import Config

class QuestionsProcessor:
    def __init__(self, config: Config, base_path: str = None):
        self.config = config
        if base_path is None:
            base_path = "files/raw"
        self.raw_folder_path = Path(base_path)
        
    def list_pdf_files(self) -> List[Path]:
        """List all PDF files in the raw folder."""
        if not self.raw_folder_path.exists():
            raise FileNotFoundError(f"Folder not found: {self.raw_folder_path}")
        
        pdf_files = list(self.raw_folder_path.glob("*.pdf"))
        return sorted(pdf_files)
    
    def get_pdf_names(self) -> List[str]:
        """Get just the names of PDF files without full paths."""
        return [pdf.name for pdf in self.list_pdf_files()]
    
    def process_files(self, process_pages: bool = True, limit: int = None):
        """
        Process all PDF files in the raw folder.
        
        Args:
            process_pages: If True, process each page after splitting
            limit: Maximum number of PDFs to process (None for all)
        """
        pdf_files = self.list_pdf_files()
        
        if not pdf_files:
            print("No PDF files found in the raw folder.")
            return []
        
        print(f"Found {len(pdf_files)} PDF files")
        if limit:
            print(f"Processing first {limit} file(s)")
            pdf_files = pdf_files[:limit]
        
        results = []
        for idx, pdf_file in enumerate(pdf_files, 1):
            print(f"\n[{idx}/{len(pdf_files)}] Processing: {pdf_file.name}")
            print("=" * 60)
            
            pdf_processor = PdfProcessor(self.config, str(pdf_file))
            result = pdf_processor.process(process_pages=process_pages)
            
            if result["success"]:
                print(f"\n✓ Summary for {pdf_file.name}:")
                print(f"  - Total pages: {result['total_pages']}")
                print(f"  - Pages split: {result['pages_split']}")
                if process_pages and result['pages_processed'] is not None:
                    print(f"  - Pages processed: {result['pages_processed']}")
                if result.get('errors'):
                    print(f"  - Errors: {len(result['errors'])}")
                print(f"  - Hash: {result['file_hash']}")
            else:
                print(f"\n✗ Failed: {result['error']}")
            
            results.append(result)
        
        # Print final summary
        print("\n" + "=" * 60)
        print("PROCESSING COMPLETE")
        print("=" * 60)
        successful = sum(1 for r in results if r["success"])
        print(f"Files processed: {successful}/{len(results)}")
        
        if process_pages:
            total_pages_processed = sum(r.get('pages_processed', 0) for r in results if r["success"])
            print(f"Total pages processed: {total_pages_processed}")
        
        return results


# Example usage
if __name__ == "__main__":
    import argparse
    
    parser = argparse.ArgumentParser(description="Process SAT PDF files")
    parser.add_argument("--limit", type=int, help="Limit number of PDFs to process")
    parser.add_argument("--skip-page-processing", action="store_true", 
                       help="Only split PDFs, don't process individual pages")
    
    args = parser.parse_args()
    
    # Load configuration once in main
    config = Config.from_env()
    
    # Print Gemini API key status (without showing the actual key)
    if config.gemini_api_key:
        print(f"Gemini API key loaded: {config.gemini_api_key[:10]}...")
    else:
        print("Warning: Gemini API key not found in environment")
    
    processor = QuestionsProcessor(config)
    processor.process_files(
        process_pages=not args.skip_page_processing,
        limit=args.limit
    )