#!/usr/bin/env python3
"""
Test runner for pricing system tests.

This script runs all pricing system related tests and provides
a summary of results.

Usage:
    python run_pricing_tests.py [--verbose] [--coverage]
"""

import sys
import subprocess
import argparse
from pathlib import Path


def run_command(command, description):
    """Run a command and return success status."""
    print(f"\n{'='*60}")
    print(f"Running: {description}")
    print(f"Command: {' '.join(command)}")
    print(f"{'='*60}")

    try:
        result = subprocess.run(
            command,
            capture_output=True,
            text=True,
            check=False
        )

        if result.stdout:
            print("STDOUT:")
            print(result.stdout)

        if result.stderr:
            print("STDERR:")
            print(result.stderr)

        if result.returncode == 0:
            print(f"✅ {description} - PASSED")
            return True
        else:
            print(f"❌ {description} - FAILED (exit code: {result.returncode})")
            return False

    except Exception as e:
        print(f"❌ {description} - ERROR: {e}")
        return False


def main():
    """Main test runner function."""
    parser = argparse.ArgumentParser(description="Run pricing system tests")
    parser.add_argument("--verbose", "-v", action="store_true",
                       help="Run tests in verbose mode")
    parser.add_argument("--coverage", "-c", action="store_true",
                       help="Run tests with coverage reporting")
    parser.add_argument("--specific", "-s",
                       help="Run specific test file (e.g., test_pricing_system)")

    args = parser.parse_args()

    # Change to the backend directory
    backend_dir = Path(__file__).parent
    print(f"Running tests from: {backend_dir.absolute()}")

    # Base pytest command
    base_cmd = ["python", "-m", "pytest"]

    if args.verbose:
        base_cmd.append("-v")

    if args.coverage:
        base_cmd.extend(["--cov=app", "--cov-report=html", "--cov-report=term"])

    # Test files to run
    pricing_test_files = [
        "tests/test_pricing_system.py",
        "tests/test_cascade_delete.py",
        "tests/test_pricing_api.py",
        "tests/test_flat_fee_pricing_api.py",
        "tests/test_program_pricing_integration.py"
    ]

    # If specific test requested, run only that
    if args.specific:
        test_file = f"tests/{args.specific}.py"
        if not Path(test_file).exists():
            test_file = f"tests/test_{args.specific}.py"
        pricing_test_files = [test_file]

    results = []

    print("🚀 Starting Pricing System Test Suite")
    print(f"📁 Working directory: {backend_dir.absolute()}")
    print(f"🧪 Test files: {len(pricing_test_files)}")

    # Run each test file
    for test_file in pricing_test_files:
        test_path = backend_dir / test_file

        if not test_path.exists():
            print(f"⚠️  Test file not found: {test_file}")
            results.append(False)
            continue

        cmd = base_cmd + [str(test_path)]
        success = run_command(cmd, f"Pricing System Tests - {test_file}")
        results.append(success)

    # Summary
    print(f"\n{'='*60}")
    print("📊 TEST SUMMARY")
    print(f"{'='*60}")

    passed = sum(results)
    total = len(results)

    for i, test_file in enumerate(pricing_test_files):
        status = "✅ PASSED" if results[i] else "❌ FAILED"
        print(f"{test_file}: {status}")

    print(f"\nOverall: {passed}/{total} test files passed")

    if passed == total:
        print("🎉 All pricing system tests passed!")
        sys.exit(0)
    else:
        print("💥 Some pricing system tests failed!")
        sys.exit(1)


if __name__ == "__main__":
    main()