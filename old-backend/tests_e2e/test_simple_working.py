"""
Simple working test to demonstrate the framework is functional.
This test uses the actual selectors found in the application.
"""
import pytest
import os
from playwright.sync_api import Page, expect

class TestSimpleWorking:
    """Simple tests that should work with the current application."""
    
    def test_homepage_loads(self, page: Page):
        """Test that the homepage loads successfully."""
        page.goto("http://localhost:3000")
        page.wait_for_load_state("networkidle")
        
        # Should redirect to login page for unauthenticated users
        expect(page).to_have_title("Qoollege")
        assert "/sign-in" in page.url
    
    def test_login_form_elements_visible(self, page: Page):
        """Test that login form elements are visible."""
        page.goto("http://localhost:3000/sign-in")
        page.wait_for_load_state("networkidle")
        
        # Check for actual elements that exist
        email_input = page.locator('input[type="email"]')
        password_input = page.locator('input[type="password"]')
        login_button = page.locator('button:has-text("Login"):not(:has-text("Google"))')
        
        expect(email_input).to_be_visible()
        expect(password_input).to_be_visible()
        expect(login_button).to_be_visible()
    
    def test_successful_login_basic(self, page: Page):
        """Test basic login functionality."""
        page.goto("http://localhost:3000/sign-in")
        page.wait_for_load_state("networkidle")
        
        # Fill credentials
        page.fill('input[type="email"]', 'admin@example.com')
        page.fill('input[type="password"]', 'admin123')
        
        # Click login
        page.click('button:has-text("Login"):not(:has-text("Google"))')
        
        # Wait for navigation
        page.wait_for_load_state("networkidle")
        
        # Should be logged in and redirected
        assert "/sign-in" not in page.url
        
        # Check for logged-in indicator (user avatar)
        user_avatar = page.locator('button:has-text("SA")')
        expect(user_avatar).to_be_visible(timeout=10000)
    
    def test_navigation_after_login(self, page: Page):
        """Test navigation works after login."""
        # Login first
        page.goto("http://localhost:3000/sign-in")
        page.fill('input[type="email"]', 'admin@example.com')
        page.fill('input[type="password"]', 'admin123')
        page.click('button:has-text("Login"):not(:has-text("Google"))')
        page.wait_for_load_state("networkidle")
        
        # Try to navigate to universities
        page.goto("http://localhost:3000/universities")
        page.wait_for_load_state("networkidle")
        
        assert "/universities" in page.url
        
        # Check that the page has loaded content
        heading = page.locator('h2:has-text("College List"), h1:has-text("College")')
        expect(heading).to_be_visible(timeout=10000)
    
    def test_logout_basic(self, page: Page):
        """Test basic logout functionality."""
        # Login first
        page.goto("http://localhost:3000/sign-in")
        page.fill('input[type="email"]', 'admin@example.com')
        page.fill('input[type="password"]', 'admin123')
        page.click('button:has-text("Login"):not(:has-text("Google"))')
        page.wait_for_load_state("networkidle")
        
        # Click user avatar to open menu
        page.click('button:has-text("SA")')
        
        # Wait for dropdown and click logout
        logout_option = page.locator('menuitem:has-text("Log out"), button:has-text("Log out")')
        logout_option.wait_for(state="visible")
        logout_option.click()
        
        # Should be redirected to login page
        page.wait_for_load_state("networkidle")
        assert "/sign-in" in page.url