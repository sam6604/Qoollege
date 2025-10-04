"""
Base page object with common functionality for all pages.
"""
import os
from typing import Optional
from playwright.sync_api import Page, Locator, expect

class BasePage:
    """Base page object with common methods and properties."""
    
    def __init__(self, page: Page):
        self.page = page
        self.base_url = os.getenv("BASE_URL", "http://localhost:3000")
        self.timeout = int(os.getenv("DEFAULT_TIMEOUT", "30000"))
    
    # Common locators
    @property
    def sidebar(self) -> Locator:
        """Get sidebar element."""
        return self.page.locator('[role="complementary"], aside')
    
    @property
    def main_content(self) -> Locator:
        """Get main content area."""
        return self.page.locator('main')
    
    @property
    def user_avatar_button(self) -> Locator:
        """Get user avatar button."""
        return self.page.locator('button:has(div:has-text("SA")), button:has-text("SA")')
    
    @property
    def notification_button(self) -> Locator:
        """Get notification button."""
        return self.page.locator('button[aria-label*="notification" i]')
    
    @property
    def loading_spinner(self) -> Locator:
        """Get loading spinner element."""
        return self.page.locator('.animate-spin, [role="status"], .loader')
    
    # Navigation methods
    def navigate_to(self, path: str = "") -> None:
        """Navigate to a specific path."""
        url = f"{self.base_url}{path}"
        self.page.goto(url)
        self.wait_for_page_load()
    
    def wait_for_page_load(self) -> None:
        """Wait for page to fully load."""
        self.page.wait_for_load_state("networkidle")
        # Wait for any loading spinners to disappear
        self.loading_spinner.wait_for(state="hidden", timeout=self.timeout)
    
    def click_sidebar_link(self, link_text: str) -> None:
        """Click a link in the sidebar navigation."""
        self.sidebar.locator(f'a:has-text("{link_text}")').click()
        self.wait_for_page_load()
    
    def get_page_title(self) -> str:
        """Get the page title."""
        return self.page.title()
    
    def get_heading(self, level: int = 1) -> str:
        """Get heading text by level."""
        heading = self.main_content.locator(f'h{level}').first
        return heading.text_content() if heading.is_visible() else ""
    
    def take_screenshot(self, name: str) -> None:
        """Take a screenshot with the given name."""
        screenshot_dir = os.path.join(os.path.dirname(__file__), "..", "screenshots")
        os.makedirs(screenshot_dir, exist_ok=True)
        self.page.screenshot(path=os.path.join(screenshot_dir, f"{name}.png"))
    
    def is_element_visible(self, selector: str, timeout: Optional[int] = None) -> bool:
        """Check if an element is visible."""
        try:
            self.page.locator(selector).wait_for(
                state="visible", 
                timeout=timeout or self.timeout
            )
            return True
        except:
            return False
    
    def wait_for_toast_message(self, message: str = None) -> str:
        """Wait for and return toast message text."""
        toast = self.page.locator('[role="alert"], .toast, div[class*="toast"]')
        toast.wait_for(state="visible", timeout=self.timeout)
        
        if message:
            expect(toast).to_contain_text(message)
        
        return toast.text_content()
    
    def close_toast_message(self) -> None:
        """Close any visible toast messages."""
        toast_close = self.page.locator('[role="alert"] button, .toast button')
        if toast_close.is_visible():
            toast_close.click()
    
    def get_error_message(self) -> Optional[str]:
        """Get any visible error message on the page."""
        error_selectors = [
            '.error-message',
            '[role="alert"]',
            '.text-red-500',
            '.text-destructive',
            'p[class*="error"]'
        ]
        
        for selector in error_selectors:
            element = self.page.locator(selector).first
            if element.is_visible():
                return element.text_content()
        
        return None
    
    def scroll_to_element(self, selector: str) -> None:
        """Scroll to a specific element."""
        self.page.locator(selector).scroll_into_view_if_needed()
    
    def wait_for_api_response(self, url_pattern: str, timeout: Optional[int] = None) -> None:
        """Wait for a specific API response."""
        with self.page.expect_response(
            lambda response: url_pattern in response.url,
            timeout=timeout or self.timeout
        ):
            pass