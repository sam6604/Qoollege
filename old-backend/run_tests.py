#!/usr/bin/env python3
"""
Test runner script for the recommendation system.
"""
import sys
import subprocess
import argparse
from pathlib import Path


def run_command(cmd, description):
    """Run a command and handle errors."""
    print(f"\n{'='*60}")
    print(f"Running: {description}")
    print(f"Command: {' '.join(cmd)}")
    print(f"{'='*60}")
    
    result = subprocess.run(cmd, capture_output=False, text=True)
    if result.returncode != 0:
        print(f"❌ {description} failed with exit code {result.returncode}")
        return False
    else:
        print(f"✅ {description} completed successfully")
        return True


def main():
    parser = argparse.ArgumentParser(description="Run tests for the recommendation system")
    parser.add_argument(
        "--type", 
        choices=["unit", "integration", "security", "all"],
        default="all",
        help="Type of tests to run"
    )
    parser.add_argument(
        "--coverage", 
        action="store_true",
        help="Run with coverage reporting"
    )
    parser.add_argument(
        "--verbose", "-v",
        action="store_true", 
        help="Verbose output"
    )
    parser.add_argument(
        "--parallel", "-n",
        type=int,
        default=1,
        help="Number of parallel processes"
    )
    parser.add_argument(
        "--security-scan",
        action="store_true",
        help="Run security scans (bandit, safety)"
    )
    
    args = parser.parse_args()
    
    # Base pytest command - restrict to tests directory only
    pytest_cmd = ["python", "-m", "pytest", "tests/"]
    
    # Add test type filters
    if args.type == "unit":
        pytest_cmd.extend(["-m", "unit"])
    elif args.type == "integration": 
        pytest_cmd.extend(["-m", "integration"])
    elif args.type == "security":
        pytest_cmd.extend(["-m", "security"])
    
    # Add verbosity
    if args.verbose:
        pytest_cmd.append("-v")
    
    # Add parallel execution
    if args.parallel > 1:
        pytest_cmd.extend(["-n", str(args.parallel)])
    
    # Add coverage
    if args.coverage:
        pytest_cmd.extend([
            "--cov=app",
            "--cov-report=term-missing",
            "--cov-report=html:htmlcov",
            "--cov-report=xml"
        ])
    
    # Run tests
    success = True
    
    if args.type in ["all", "unit", "integration", "security"]:
        success = run_command(pytest_cmd, f"{args.type.title()} Tests") and success
    
    # Run security scans
    if args.security_scan or args.type == "security":
        print(f"\n{'='*60}")
        print("Running Security Scans")
        print(f"{'='*60}")
        
        # Bandit security scan
        bandit_cmd = [
            "python", "-m", "bandit", 
            "-r", "app/",
            "-f", "json",
            "-o", "bandit-report.json"
        ]
        success = run_command(bandit_cmd, "Bandit Security Scan") and success
        
        # Safety vulnerability check
        safety_cmd = ["python", "-m", "safety", "check", "--json"]
        success = run_command(safety_cmd, "Safety Vulnerability Check") and success
    
    # Summary
    print(f"\n{'='*60}")
    if success:
        print("🎉 All tests and checks passed!")
        return 0
    else:
        print("❌ Some tests or checks failed!")
        return 1


if __name__ == "__main__":
    sys.exit(main())