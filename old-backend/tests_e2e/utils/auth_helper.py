"""
Authentication helper utilities for E2E tests.
"""
import os
from typing import Optional
from playwright.sync_api import Page, expect

class AuthHelper:
    """Helper class for authentication operations."""
    
    def __init__(self, page: Page):
        self.page = page
        self.base_url = os.getenv("BASE_URL", "http://localhost:3000")
        
    def login(self, email: str, password: str) -> None:
        """Perform login with given credentials."""
        # Navigate to login page
        self.page.goto(f"{self.base_url}/sign-in")
        
        # Fill in credentials
        self.page.fill('input[name="email"]', email)
        self.page.fill('input[name="password"]', password)
        
        # Click login button
        self.page.click('button[type="submit"]:has-text("Login")')
        
        # Wait for navigation to complete
        self.page.wait_for_load_state("networkidle")
        
        # Verify login success by checking we're redirected away from login
        expect(self.page).not_to_have_url(f"{self.base_url}/sign-in")
    
    def login_as_admin(self) -> None:
        """Login as admin user using env credentials."""
        email = os.getenv("TEST_ADMIN_EMAIL", "admin@example.com")
        password = os.getenv("TEST_ADMIN_PASSWORD", "admin123")
        self.login(email, password)
    
    
    def logout(self) -> None:
        """Perform logout."""
        # Click on user avatar
        self.page.click('button[aria-expanded="false"]:has-text("SA"), button[aria-expanded="false"]:has(div:has-text("SA"))')
        
        # Click logout from dropdown
        self.page.click('menuitem:has-text("Log out"), button:has-text("Log out")')
        
        # Wait for redirect to login page
        self.page.wait_for_url(f"{self.base_url}/sign-in")
    
    def is_logged_in(self) -> bool:
        """Check if user is currently logged in."""
        try:
            # Check if user avatar is visible (indicates logged in state)
            return self.page.locator('button:has(div:has-text("SA"))').is_visible(timeout=1000)
        except:
            return False
    
    def get_current_user_email(self) -> Optional[str]:
        """Get the email of currently logged in user."""
        if not self.is_logged_in():
            return None
        
        # Click on user avatar to open dropdown
        self.page.click('button[aria-expanded="false"]:has-text("SA"), button[aria-expanded="false"]:has(div:has-text("SA"))')
        
        # Get email from dropdown
        email_element = self.page.locator('p:has-text("@")')
        if email_element.is_visible():
            email = email_element.text_content()
            # Close dropdown
            self.page.press('body', 'Escape')
            return email
        
        return None