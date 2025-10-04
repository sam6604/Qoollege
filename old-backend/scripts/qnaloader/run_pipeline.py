#!/usr/bin/env python3
"""
Orchestrator script to run the separated ETL pipelines.

Usage examples:
    # Run all pipelines for development
    python run_pipeline.py --env development
    
    # Run only extract and transform (environment agnostic)
    python run_pipeline.py --extract --transform
    
    # Run only load for uat environment
    python run_pipeline.py --load --env uat
    
    # Run with limits for testing
    python run_pipeline.py --env development --limit-pdfs 1 --limit-pages 2
"""

import argparse
import sys
from pathlib import Path
from datetime import datetime

from config import Config
from extract_pipeline import ExtractPipeline
from transform_pipeline import TransformPipeline
from load_pipeline import LoadPipeline
from thread_safe_console import console


def run_extract_pipeline(config: Config, test_type: str, limit_pdfs: int = None, max_workers: int = 4):
    """Run the extraction pipeline with parallel page processing."""
    console.print(f"\n{'='*60}")
    console.print(f"RUNNING EXTRACT PIPELINE - {test_type.upper()} (Parallel: {max_workers} workers)")
    console.print(f"{'='*60}")
    
    pipeline = ExtractPipeline(config, test_type=test_type, max_workers=max_workers)
    results = pipeline.run(limit=limit_pdfs)
    
    successful = sum(1 for r in results if r["success"])
    total_pages = sum(r.get("pages_processed", 0) for r in results)
    
    console.print(f"Extract Complete: {successful}/{len(results)} PDFs processed")
    console.print(f"Total pages extracted: {total_pages}")
    
    return {"success": successful > 0, "pages_extracted": total_pages}


def run_transform_pipeline(config: Config, test_type: str, limit_pages: int = None, max_workers: int = 4):
    """Run the transformation pipeline with parallel question processing."""
    console.print(f"\n{'='*60}")
    console.print(f"RUNNING TRANSFORM PIPELINE - {test_type.upper()} (Parallel: {max_workers} workers)")
    console.print(f"{'='*60}")
    
    pipeline = TransformPipeline(config, test_type=test_type, max_workers=max_workers)
    summary = pipeline.run(limit_pages=limit_pages)
    
    console.print(f"Transform Complete: {summary['pages_processed']}/{summary['total_pages']} pages")
    console.print(f"Total questions transformed: {summary['total_questions']}")
    
    return {"success": summary['pages_processed'] > 0, "questions_transformed": summary['total_questions']}


def run_load_pipeline(config: Config, test_type: str, environment: str, limit_pages: int = None):
    """Run the load pipeline for a specific environment."""
    console.print(f"\n{'='*60}")
    console.print(f"RUNNING LOAD PIPELINE - {test_type.upper()} -> {environment.upper()}")
    console.print(f"{'='*60}")
    console.print(f"Database: {config.database_url}")
    
    pipeline = LoadPipeline(config, environment, test_type=test_type)
    summary = pipeline.run(limit_pages=limit_pages)
    
    console.print(f"Load Complete: {summary['pages_processed']}/{summary['total_pages']} pages")
    console.print(f"Questions created: {summary['total_questions_created']}")
    console.print(f"Questions skipped: {summary['total_questions_skipped']}")
    
    return {
        "success": summary['pages_processed'] > 0, 
        "questions_created": summary['total_questions_created'],
        "questions_skipped": summary['total_questions_skipped']
    }


def main():
    parser = argparse.ArgumentParser(
        description="Run QNA Loader ETL Pipelines",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Examples:
  # Run all pipelines for SAT development
  python run_pipeline.py --test-type sat --env development
  
  # Process ACT files for production
  python run_pipeline.py --test-type act --env production
  
  # Run only extract and transform for PSAT
  python run_pipeline.py --test-type psat --extract --transform
  
  # Run only load for SAT production
  python run_pipeline.py --test-type sat --load --env production
  
  # Run with limits for testing
  python run_pipeline.py --test-type sat --env development --limit-pdfs 1 --limit-pages 2
        """
    )
    
    # Pipeline selection
    parser.add_argument("--extract", action="store_true", help="Run extract pipeline")
    parser.add_argument("--transform", action="store_true", help="Run transform pipeline")
    parser.add_argument("--load", action="store_true", help="Run load pipeline")
    
    # Test type selection
    parser.add_argument("--test-type", default="sat",
                       choices=["sat", "act", "psat"],
                       help="Test type to process (default: sat)")
    
    # Environment configuration
    parser.add_argument("--env", default="local", 
                       choices=["local", "development", "uat", "production"],
                       help="Environment for load pipeline (default: development)")
    
    # Limits for testing
    parser.add_argument("--limit-pdfs", type=int, help="Limit number of PDFs to extract")
    parser.add_argument("--limit-pages", type=int, help="Limit number of pages to process")
    
    # Parallel processing configuration
    parser.add_argument("--max-workers", type=int, default=4,
                       help="Maximum number of concurrent workers for parallel processing (default: 4)")
    
    args = parser.parse_args()
    
    # If no specific pipeline is selected, run all
    if not any([args.extract, args.transform, args.load]):
        args.extract = True
        args.transform = True
        args.load = True
    
    console.print(f"🚀 QNA Loader Pipeline Runner (Parallel Processing)")
    console.print(f"⏰ Started at: {datetime.now().isoformat()}")
    console.print(f"📋 Test Type: {args.test_type}")
    console.print(f"🌍 Environment: {args.env}")
    console.print(f"⚙️ Max Workers: {args.max_workers}")
    
    # Load configuration
    config = Config.for_environment(args.env)
    
    # Validate Gemini API key
    if not config.gemini_api_key:
        console.print("❌ Error: GEMINI_API_KEY not found in environment")
        sys.exit(1)
    
    console.print(f"🔑 Gemini API key: {config.gemini_api_key[:10]}...")
    
    results = {}
    
    try:
        # Run extract pipeline
        if args.extract:
            results["extract"] = run_extract_pipeline(config, args.test_type, args.limit_pdfs, args.max_workers)
        
        # Run transform pipeline
        if args.transform:
            results["transform"] = run_transform_pipeline(config, args.test_type, args.limit_pages, args.max_workers)
        
        # Run load pipeline
        if args.load:
            results["load"] = run_load_pipeline(config, args.test_type, args.env, args.limit_pages)
        
        # Print final summary
        console.print(f"\n{'='*60}")
        console.print("🎉 PIPELINE EXECUTION COMPLETE")
        console.print(f"{'='*60}")
        
        for pipeline_name, result in results.items():
            status = "✅ SUCCESS" if result["success"] else "❌ FAILED"
            console.print(f"{status} {pipeline_name.upper()}: ", end="")
            
            if pipeline_name == "extract":
                console.print(f"{result.get('pages_extracted', 0)} pages extracted")
            elif pipeline_name == "transform":
                console.print(f"{result.get('questions_transformed', 0)} questions transformed")
            elif pipeline_name == "load":
                console.print(f"{result.get('questions_created', 0)} questions created, {result.get('questions_skipped', 0)} skipped")
        
        console.print(f"\n🏁 Completed at: {datetime.now().isoformat()}")
        
        # Exit with error if any pipeline failed
        if not all(r["success"] for r in results.values()):
            sys.exit(1)
    
    except KeyboardInterrupt:
        console.print("\n\n⏹️ Pipeline execution interrupted by user")
        sys.exit(1)
    except Exception as e:
        import traceback
        console.print(f"\n\n💥 Pipeline execution failed: {str(e)}")
        console.print("Full traceback:")
        traceback.print_exc()
        sys.exit(1)


if __name__ == "__main__":
    main()