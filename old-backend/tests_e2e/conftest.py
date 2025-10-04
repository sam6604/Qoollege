"""
Pytest configuration and fixtures for Playwright E2E tests.
"""
import os
import sys
import pytest

# Add the current directory to Python path for imports
sys.path.insert(0, os.path.dirname(__file__))
from typing import Dict, Generator
from pathlib import Path
from datetime import datetime
from playwright.sync_api import (
    Playwright,
    Browser,
    BrowserContext,
    Page,
    sync_playwright
)
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

# Test configuration
class TestConfig:
    BASE_URL = os.getenv("BASE_URL", "http://localhost:3000")
    API_URL = os.getenv("API_URL", "http://localhost:8000")
    HEADLESS = os.getenv("HEADLESS", "false").lower() == "true"
    SLOW_MO = int(os.getenv("SLOW_MO", "0"))
    VIEWPORT_WIDTH = int(os.getenv("VIEWPORT_WIDTH", "1920"))
    VIEWPORT_HEIGHT = int(os.getenv("VIEWPORT_HEIGHT", "1080"))
    DEFAULT_TIMEOUT = int(os.getenv("DEFAULT_TIMEOUT", "30000"))
    SCREENSHOT_ON_FAILURE = os.getenv("SCREENSHOT_ON_FAILURE", "true").lower() == "true"
    VIDEO_ON_FAILURE = os.getenv("VIDEO_ON_FAILURE", "true").lower() == "true"
    TRACE_ON_FAILURE = os.getenv("TRACE_ON_FAILURE", "true").lower() == "true"

@pytest.fixture(scope="session")
def browser_context_args() -> Dict:
    """Browser context configuration."""
    return {
        "viewport": {
            "width": TestConfig.VIEWPORT_WIDTH,
            "height": TestConfig.VIEWPORT_HEIGHT
        },
        "ignore_https_errors": True,
        "base_url": TestConfig.BASE_URL,
    }

@pytest.fixture(scope="session")
def playwright_instance() -> Generator[Playwright, None, None]:
    """Create playwright instance."""
    with sync_playwright() as playwright:
        yield playwright

@pytest.fixture(scope="session")
def browser(playwright_instance: Playwright) -> Generator[Browser, None, None]:
    """Launch browser instance."""
    browser = playwright_instance.chromium.launch(
        headless=TestConfig.HEADLESS,
        slow_mo=TestConfig.SLOW_MO,
        args=[
            "--disable-blink-features=AutomationControlled",
            "--disable-dev-shm-usage",
            "--no-sandbox",
            "--disable-web-security",
            "--disable-features=IsolateOrigins,site-per-process",
        ]
    )
    yield browser
    browser.close()

@pytest.fixture
def context(browser: Browser, browser_context_args: Dict) -> Generator[BrowserContext, None, None]:
    """Create browser context with video and tracing."""
    artifacts_dir = Path("test-artifacts") / datetime.now().strftime("%Y%m%d_%H%M%S")
    artifacts_dir.mkdir(parents=True, exist_ok=True)
    
    context_args = browser_context_args.copy()
    
    if TestConfig.VIDEO_ON_FAILURE:
        context_args["record_video_dir"] = str(artifacts_dir / "videos")
        context_args["record_video_size"] = {
            "width": TestConfig.VIEWPORT_WIDTH,
            "height": TestConfig.VIEWPORT_HEIGHT
        }
    
    context = browser.new_context(**context_args)
    context.set_default_timeout(TestConfig.DEFAULT_TIMEOUT)
    
    if TestConfig.TRACE_ON_FAILURE:
        context.tracing.start(screenshots=True, snapshots=True, sources=True)
    
    yield context
    
    if TestConfig.TRACE_ON_FAILURE:
        trace_path = artifacts_dir / f"trace_{datetime.now().strftime('%H%M%S')}.zip"
        context.tracing.stop(path=str(trace_path))
    
    context.close()

@pytest.fixture
def page(context: BrowserContext) -> Generator[Page, None, None]:
    """Create a new page for each test."""
    page = context.new_page()
    yield page
    page.close()

@pytest.fixture
def authenticated_page(page: Page) -> Page:
    """Return a page with authenticated user session."""
    from utils.auth_helper import AuthHelper
    auth = AuthHelper(page)
    auth.login_as_admin()
    return page

@pytest.fixture
def api_client(page: Page):
    """Fixture for API testing through browser context."""
    return page.request

@pytest.hookimpl(tryfirst=True, hookwrapper=True)
def pytest_runtest_makereport(item, call):
    """Capture screenshots on test failure."""
    outcome = yield
    rep = outcome.get_result()
    
    if rep.when == "call" and rep.failed:
        if "page" in item.fixturenames:
            page = item.funcargs["page"]
            if TestConfig.SCREENSHOT_ON_FAILURE:
                screenshot_dir = Path("test-artifacts/screenshots")
                screenshot_dir.mkdir(parents=True, exist_ok=True)
                screenshot_path = screenshot_dir / f"{item.nodeid.replace('::', '_')}.png"
                page.screenshot(path=str(screenshot_path))
                print(f"Screenshot saved: {screenshot_path}")

def pytest_configure(config):
    """Configure pytest with custom markers."""
    config.addinivalue_line("markers", "smoke: mark test as smoke test")
    config.addinivalue_line("markers", "regression: mark test as regression test")
    config.addinivalue_line("markers", "auth: mark test as authentication test")
    config.addinivalue_line("markers", "critical: mark test as critical")
    config.addinivalue_line("markers", "slow: mark test as slow running")