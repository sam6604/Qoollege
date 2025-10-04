# Qoollege E2E Test Suite

Comprehensive end-to-end testing suite for the Qoollege application using Playwright and Python.

## 🚀 Quick Start

### Prerequisites
- Python 3.10+
- Node.js (for Playwright browsers)
- Running Qoollege backend (localhost:8000)
- Running Qoollege frontend (localhost:3000)

### Installation

1. **Create virtual environment:**
```bash
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
```

2. **Install dependencies:**
```bash
pip install -r requirements.txt
```

3. **Install Playwright browsers:**
```bash
playwright install chromium
```

4. **Set up environment variables:**
```bash
cp .env.example .env
# Edit .env with your test configuration
```

## 🧪 Running Tests

### Run all tests:
```bash
pytest
```

### Run specific test categories:
```bash
# Smoke tests (critical path)
pytest -m smoke

# Authentication tests
pytest -m auth

# Regression tests
pytest -m regression

# Critical tests only
pytest -m critical
```

### Run specific test files:
```bash
# Authentication tests
pytest tests/test_authentication.py

# Universities tests
pytest tests/test_universities.py

# Chatbot tests
pytest tests/test_chatbot.py
```

### Run with various options:
```bash
# Verbose output
pytest -v

# Parallel execution (4 workers)
pytest -n 4

# Generate HTML report
pytest --html=report.html --self-contained-html

# Run in headed mode (see browser)
HEADLESS=false pytest

# Run with slow motion (debugging)
SLOW_MO=500 pytest

# Stop on first failure
pytest -x

# Run last failed tests
pytest --lf
```

## 📁 Project Structure

```
tests_e2e/
├── conftest.py           # Pytest configuration and fixtures
├── requirements.txt      # Test dependencies
├── .env.example         # Environment variables template
├── README.md           # This file
├── run_tests.sh        # Test execution script
│
├── pages/              # Page Object Model
│   ├── base_page.py    # Base page with common methods
│   ├── login_page.py   # Login page object
│   └── universities_page.py  # Universities page object
│
├── tests/              # Test files
│   ├── test_authentication.py  # Auth tests
│   ├── test_universities.py    # University exploration tests
│   └── test_chatbot.py         # Chatbot tests
│
├── utils/              # Utility modules
│   └── auth_helper.py  # Authentication helpers
│
└── test-artifacts/     # Test outputs (auto-generated)
    ├── screenshots/    # Failure screenshots
    ├── videos/        # Test execution videos
    └── traces/        # Playwright traces
```

## 🎯 Test Coverage

### Authentication (`test_authentication.py`)
- ✅ Successful login with valid credentials
- ✅ Login validation (email, password)
- ✅ Failed login handling
- ✅ Password visibility toggle
- ✅ Logout functionality
- ✅ Session persistence
- ✅ Navigation to forgot password/sign up

### Universities (`test_universities.py`)
- ✅ View universities list
- ✅ Search universities by name
- ✅ Filter by SAT/ACT scores
- ✅ Filter by admission rate
- ✅ Pagination navigation
- ✅ View university details
- ✅ Compare universities
- ✅ Combined filters

### Chatbot (`test_chatbot.py`)
- ✅ Access chatbot page
- ✅ Send and receive messages
- ✅ University recommendations
- ✅ Conversation history
- ✅ Input validation
- ✅ Response time verification

## 🔧 Configuration

### Environment Variables (.env)

```env
# Application URLs
BASE_URL=http://localhost:3000
API_URL=http://localhost:8000

# Test Credentials
TEST_ADMIN_EMAIL=admin@example.com
TEST_ADMIN_PASSWORD=admin123

# Browser Settings
HEADLESS=false              # Run browser in headless mode
SLOW_MO=0                  # Slow down browser actions (ms)
VIEWPORT_WIDTH=1920        # Browser viewport width
VIEWPORT_HEIGHT=1080       # Browser viewport height
DEFAULT_TIMEOUT=30000      # Default timeout (ms)

# Test Configuration
PARALLEL_WORKERS=4         # Number of parallel workers
RETRY_COUNT=2             # Retry failed tests
SCREENSHOT_ON_FAILURE=true # Take screenshots on failure
VIDEO_ON_FAILURE=true     # Record videos on failure
TRACE_ON_FAILURE=true     # Create traces on failure
```

## 📊 Test Reporting

### HTML Reports
```bash
# Generate HTML report
pytest --html=reports/report.html --self-contained-html

# With custom report title
pytest --html=reports/report.html --html-title="Qoollege E2E Test Report"
```

### Allure Reports
```bash
# Run tests with Allure
pytest --alluredir=allure-results

# Generate Allure report
allure generate allure-results --clean -o allure-report

# Open Allure report
allure open allure-report
```

## 🐛 Debugging

### View browser during tests:
```bash
HEADLESS=false pytest
```

### Slow down execution:
```bash
SLOW_MO=1000 pytest  # 1 second delay between actions
```

### Debug specific test:
```bash
pytest tests/test_authentication.py::TestAuthentication::test_successful_login_with_valid_credentials -v --pdb
```

### View Playwright traces:
```bash
# Traces are saved in test-artifacts/traces/
npx playwright show-trace test-artifacts/traces/trace_*.zip
```

## 🔄 CI/CD Integration

### GitHub Actions Example
```yaml
name: E2E Tests

on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v2
      
      - name: Setup Python
        uses: actions/setup-python@v2
        with:
          python-version: '3.10'
      
      - name: Install dependencies
        run: |
          pip install -r tests_e2e/requirements.txt
          playwright install chromium
      
      - name: Run E2E tests
        env:
          BASE_URL: ${{ secrets.BASE_URL }}
          TEST_ADMIN_EMAIL: ${{ secrets.TEST_ADMIN_EMAIL }}
          TEST_ADMIN_PASSWORD: ${{ secrets.TEST_ADMIN_PASSWORD }}
        run: |
          cd tests_e2e
          pytest -m smoke --html=report.html
      
      - name: Upload artifacts
        if: failure()
        uses: actions/upload-artifact@v2
        with:
          name: test-artifacts
          path: tests_e2e/test-artifacts/
```

## 🎨 Best Practices

1. **Page Object Model**: All page interactions through page objects
2. **Fixtures**: Reusable test setup via pytest fixtures
3. **Environment Variables**: Configuration through .env files
4. **Parallel Execution**: Tests designed for parallel running
5. **Retry Logic**: Automatic retry for flaky tests
6. **Comprehensive Logging**: Screenshots, videos, and traces on failure
7. **Markers**: Organized test categorization (smoke, regression, etc.)
8. **Data Isolation**: Each test cleans up after itself

## 🤝 Contributing

1. Follow existing patterns and structure
2. Add page objects for new pages
3. Use appropriate markers for new tests
4. Update README with new test coverage
5. Ensure tests are idempotent and isolated
6. Add meaningful assertions and error messages

## 📝 Notes

- Tests assume the application is running locally
- Default admin credentials: admin@example.com / admin123
- Tests create artifacts in `test-artifacts/` directory
- Videos and traces are only saved on test failure (configurable)
- Parallel execution may require additional test user accounts

## 🚨 Troubleshooting

### Common Issues:

1. **Browser not installed:**
   ```bash
   playwright install chromium
   ```

2. **Application not running:**
   - Ensure frontend is running on localhost:3000
   - Ensure backend is running on localhost:8000

3. **Permission errors:**
   ```bash
   chmod +x run_tests.sh
   ```

4. **Timeout errors:**
   - Increase DEFAULT_TIMEOUT in .env
   - Check network connectivity
   - Verify application is responding

5. **Element not found:**
   - Check for UI changes
   - Update page object locators
   - Add appropriate waits