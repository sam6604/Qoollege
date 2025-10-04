"""
UI-specific test fixtures for better test reliability.
"""
import pytest
from playwright.sync_api import Page, expect
from utils.auth_helper import AuthHelper

@pytest.fixture
def logged_in_user(page: Page):
    """Fixture that provides a page with logged-in user."""
    auth_helper = AuthHelper(page)
    auth_helper.login_as_admin()
    
    # Verify login was successful
    expect(page.locator('button:has-text("SA")')).to_be_visible(timeout=10000)
    
    return page

@pytest.fixture
def wait_for_page_ready(page: Page):
    """Fixture to ensure page is fully loaded and ready."""
    def _wait_ready():
        page.wait_for_load_state("networkidle")
        page.wait_for_load_state("domcontentloaded")
        # Wait for any loading spinners to disappear
        page.locator('.loading, .spinner, [role="status"]').wait_for(
            state="hidden", timeout=5000
        )
    return _wait_ready

@pytest.fixture
def screenshot_on_failure(request, page: Page):
    """Fixture to automatically take screenshots on test failure."""
    yield
    if request.node.rep_call.failed:
        screenshot_name = f"failure_{request.node.name}.png"
        page.screenshot(path=f"test-artifacts/screenshots/{screenshot_name}")

@pytest.fixture 
def clean_browser_state(page: Page):
    """Fixture to ensure clean browser state between tests."""
    # Clear cookies and local storage
    page.context.clear_cookies()
    page.evaluate("localStorage.clear(); sessionStorage.clear();")
    yield page

@pytest.fixture
def mock_api_responses(page: Page):
    """Fixture to mock API responses for testing edge cases."""
    def mock_route(pattern: str, response_data: dict, status: int = 200):
        page.route(pattern, lambda route: route.fulfill(
            json=response_data,
            status=status
        ))
    return mock_route