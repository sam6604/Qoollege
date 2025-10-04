#!/bin/bash

# Qoollege E2E Test Runner Script
# Usage: ./run_tests.sh [options]

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Default values
TEST_TYPE="all"
HEADLESS="false"  # Changed to false to show browser by default
WORKERS=4
REPORT=false
VERBOSE=false

# Function to print colored output
print_color() {
    echo -e "${2}${1}${NC}"
}

# Function to check if services are running
check_services() {
    print_color "Checking services..." "$YELLOW"
    
    # Check frontend
    if curl -s http://localhost:3000 > /dev/null; then
        print_color "✓ Frontend is running on localhost:3000" "$GREEN"
    else
        print_color "✗ Frontend is not running on localhost:3000" "$RED"
        print_color "  Please start the frontend first: cd qoollege-fe && npm run dev" "$YELLOW"
        exit 1
    fi
    
    # Check backend
    if curl -s http://localhost:8000/docs > /dev/null; then
        print_color "✓ Backend is running on localhost:8000" "$GREEN"
    else
        print_color "✗ Backend is not running on localhost:8000" "$RED"
        print_color "  Please start the backend first: cd qoollege-be/backend && fastapi run --reload app/main.py" "$YELLOW"
        exit 1
    fi
    
    echo ""
}

# Function to setup environment
setup_environment() {
    print_color "Setting up test environment..." "$YELLOW"
    
    # Check if virtual environment exists
    if [ ! -d "venv" ]; then
        print_color "Creating virtual environment..." "$YELLOW"
        python3 -m venv venv
    fi
    
    # Activate virtual environment
    source venv/bin/activate
    
    # Install/upgrade dependencies
    print_color "Installing dependencies..." "$YELLOW"
    pip install -q --upgrade pip
    pip install -q -r requirements.txt
    
    # Install Playwright browsers if needed
    if ! playwright --version > /dev/null 2>&1; then
        print_color "Installing Playwright browsers..." "$YELLOW"
        playwright install chromium
    fi
    
    # Copy .env.example to .env if .env doesn't exist
    if [ ! -f ".env" ]; then
        print_color "Creating .env file from template..." "$YELLOW"
        cp .env.example .env
    fi
    
    print_color "✓ Environment setup complete" "$GREEN"
    echo ""
}

# Function to show usage
show_usage() {
    echo "Usage: $0 [options]"
    echo ""
    echo "Options:"
    echo "  -t, --type <type>     Test type: all, smoke, auth, regression, critical (default: all)"
    echo "  -f, --file <file>     Run specific test file"
    echo "  -k, --keyword <word>  Run tests matching keyword"
    echo "  -h, --headless        Run in headless mode (default: true)"
    echo "  -w, --workers <n>     Number of parallel workers (default: 4)"
    echo "  -r, --report          Generate HTML report"
    echo "  -v, --verbose         Verbose output"
    echo "  -x, --stop            Stop on first failure"
    echo "  --setup               Setup environment only"
    echo "  --help                Show this help message"
    echo ""
    echo "Examples:"
    echo "  $0                    # Run all tests"
    echo "  $0 -t smoke          # Run smoke tests"
    echo "  $0 -t auth -v        # Run auth tests with verbose output"
    echo "  $0 -f test_login.py  # Run specific test file"
    echo "  $0 -h false -w 1     # Run in headed mode with 1 worker"
    exit 0
}

# Parse command line arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        -t|--type)
            TEST_TYPE="$2"
            shift 2
            ;;
        -f|--file)
            TEST_FILE="$2"
            shift 2
            ;;
        -k|--keyword)
            KEYWORD="$2"
            shift 2
            ;;
        -h|--headless)
            if [[ "$2" == "true" || "$2" == "false" ]]; then
                HEADLESS="$2"
                shift 2
            else
                HEADLESS="true"  # Default to headless if no value provided
                shift 1
            fi
            ;;
        -w|--workers)
            WORKERS="$2"
            shift 2
            ;;
        -r|--report)
            REPORT=true
            shift
            ;;
        -v|--verbose)
            VERBOSE=true
            shift
            ;;
        -x|--stop)
            STOP_ON_FAILURE=true
            shift
            ;;
        --setup)
            setup_environment
            exit 0
            ;;
        --help)
            show_usage
            ;;
        *)
            echo "Unknown option: $1"
            show_usage
            ;;
    esac
done

# Main execution
print_color "=====================================" "$GREEN"
print_color "   Qoollege E2E Test Runner" "$GREEN"
print_color "=====================================" "$GREEN"
echo ""

# Check services
check_services

# Setup environment
setup_environment

# Build pytest command
PYTEST_CMD="pytest"

# Add test selection
if [ ! -z "$TEST_FILE" ]; then
    PYTEST_CMD="$PYTEST_CMD tests/$TEST_FILE"
elif [ ! -z "$KEYWORD" ]; then
    PYTEST_CMD="$PYTEST_CMD -k $KEYWORD"
elif [ "$TEST_TYPE" != "all" ]; then
    PYTEST_CMD="$PYTEST_CMD -m $TEST_TYPE"
fi

# Add options
if [ "$VERBOSE" = true ]; then
    PYTEST_CMD="$PYTEST_CMD -v"
fi

if [ "$STOP_ON_FAILURE" = true ]; then
    PYTEST_CMD="$PYTEST_CMD -x"
fi

if [ "$WORKERS" -gt 1 ]; then
    PYTEST_CMD="$PYTEST_CMD -n $WORKERS"
fi

if [ "$REPORT" = true ]; then
    REPORT_DIR="reports/$(date +%Y%m%d_%H%M%S)"
    mkdir -p $REPORT_DIR
    PYTEST_CMD="$PYTEST_CMD --html=$REPORT_DIR/report.html --self-contained-html"
fi

# Set environment variables
export HEADLESS=$HEADLESS
export SCREENSHOT_ON_FAILURE=true
export VIDEO_ON_FAILURE=true
export TRACE_ON_FAILURE=true

# Run tests
print_color "Running tests..." "$YELLOW"
print_color "Command: $PYTEST_CMD" "$YELLOW"
echo ""

# Execute tests and capture exit code
set +e
$PYTEST_CMD
TEST_EXIT_CODE=$?
set -e

echo ""

# Show results
if [ $TEST_EXIT_CODE -eq 0 ]; then
    print_color "=====================================" "$GREEN"
    print_color "   ✓ All tests passed!" "$GREEN"
    print_color "=====================================" "$GREEN"
else
    print_color "=====================================" "$RED"
    print_color "   ✗ Some tests failed" "$RED"
    print_color "=====================================" "$RED"
    
    # Show artifact location
    if [ -d "test-artifacts" ]; then
        print_color "\nTest artifacts saved in: test-artifacts/" "$YELLOW"
        print_color "- Screenshots: test-artifacts/screenshots/" "$YELLOW"
        print_color "- Videos: test-artifacts/videos/" "$YELLOW"
        print_color "- Traces: test-artifacts/traces/" "$YELLOW"
    fi
fi

# Show report location
if [ "$REPORT" = true ]; then
    print_color "\nHTML report saved in: $REPORT_DIR/report.html" "$YELLOW"
    print_color "Open with: open $REPORT_DIR/report.html" "$YELLOW"
fi

exit $TEST_EXIT_CODE