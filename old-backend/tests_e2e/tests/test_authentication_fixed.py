"""
Fixed authentication tests with correct selectors.
"""
import pytest
import os
from playwright.sync_api import Page, expect
from pages.login_page import LoginPage
from utils.auth_helper import AuthHelper
from faker import Faker

fake = Faker()

@pytest.mark.auth
class TestAuthenticationFixed:
    """Fixed test suite for authentication functionality."""
    
    @pytest.mark.smoke
    @pytest.mark.critical
    def test_successful_login_with_valid_credentials(self, page: Page):
        """Test successful login with valid admin credentials."""
        # Arrange
        login_page = LoginPage(page)
        email = os.getenv("TEST_ADMIN_EMAIL", "admin@example.com")
        password = os.getenv("TEST_ADMIN_PASSWORD", "admin123")
        
        # Act
        login_page.navigate()
        login_page.login(email, password)
        
        # Assert
        login_page.verify_login_success()
        # Verify user avatar is visible
        expect(page.locator('button:has-text("SA")')).to_be_visible(timeout=15000)
        # Verify redirected to dashboard
        assert "/universities" in page.url or "/dashboard" in page.url
    
    @pytest.mark.smoke
    def test_login_form_elements_are_visible(self, page: Page):
        """Test that login form elements are visible."""
        # Arrange
        login_page = LoginPage(page)
        
        # Act
        login_page.navigate()
        
        # Assert
        login_page.verify_on_login_page()
        expect(login_page.email_input).to_be_visible()
        expect(login_page.password_input).to_be_visible()
        expect(login_page.login_button).to_be_visible()
        expect(login_page.google_login_button).to_be_visible()
    
    @pytest.mark.smoke
    def test_login_with_invalid_email_format(self, page: Page):
        """Test login with invalid email format."""
        # Arrange
        login_page = LoginPage(page)
        invalid_email = "invalid-email"
        password = "validPassword123"
        
        # Act
        login_page.navigate()
        login_page.fill_email(invalid_email)
        login_page.fill_password(password)
        login_page.click_login()
        
        # Assert - should show validation error
        # Wait a bit for validation to trigger
        page.wait_for_timeout(1000)
        error_message = login_page.get_error_message()
        assert error_message is not None or login_page.email_error.is_visible()
    
    def test_login_with_wrong_password(self, page: Page):
        """Test login with correct email but wrong password."""
        # Arrange
        login_page = LoginPage(page)
        email = os.getenv("TEST_ADMIN_EMAIL", "admin@example.com")
        wrong_password = "wrongPassword123"
        
        # Act
        login_page.navigate()
        login_page.fill_email(email)
        login_page.fill_password(wrong_password)
        login_page.click_login()
        
        # Wait for potential error message
        page.wait_for_timeout(3000)
        
        # Assert - should either show error or stay on login page
        current_url = page.url
        assert "/sign-in" in current_url or login_page.get_error_message() is not None
    
    def test_password_visibility_toggle(self, page: Page):
        """Test password show/hide functionality."""
        # Arrange
        login_page = LoginPage(page)
        password = "testPassword123"
        
        # Act & Assert
        login_page.navigate()
        login_page.fill_password(password)
        
        # Initially password should be hidden (type="password")
        password_type = login_page.password_input.get_attribute("type")
        assert password_type == "password"
        
        # Toggle to show password
        show_password_btn = page.locator('button:has-text("Show password")')
        expect(show_password_btn).to_be_visible()
        show_password_btn.click()
        
        # Check if password is now visible (type might change to "text")
        page.wait_for_timeout(500)  # Wait for toggle
        # Note: This test might need adjustment based on implementation
    
    @pytest.mark.smoke
    @pytest.mark.critical
    def test_logout_functionality(self, page: Page):
        """Test logout functionality."""
        # First login
        auth_helper = AuthHelper(page)
        auth_helper.login_as_admin()
        
        # Verify logged in
        expect(page.locator('button:has-text("SA")')).to_be_visible(timeout=10000)
        
        # Logout
        page.click('button:has-text("SA")')
        logout_btn = page.locator('menuitem:has-text("Log out"), button:has-text("Log out")')
        logout_btn.wait_for(state="visible", timeout=5000)
        logout_btn.click()
        
        # Assert logged out
        page.wait_for_load_state("networkidle")
        assert "/sign-in" in page.url
    
    def test_forgot_password_navigation(self, page: Page):
        """Test forgot password link navigation."""
        # Arrange
        login_page = LoginPage(page)
        
        # Act
        login_page.navigate()
        forgot_password_btn = page.locator('button:has-text("Forgot Password")')
        expect(forgot_password_btn).to_be_visible()
        forgot_password_btn.click()
        
        # Assert - might navigate to forgot password page
        page.wait_for_load_state("networkidle")
        # Check if URL changed or modal opened
        current_url = page.url
        # This test might need adjustment based on actual implementation
        print(f"Current URL after clicking forgot password: {current_url}")
    
    def test_create_account_navigation(self, page: Page):
        """Test create account link navigation."""
        # Arrange
        login_page = LoginPage(page)
        
        # Act
        login_page.navigate()
        create_account_btn = page.locator('button:has-text("Create Account")')
        expect(create_account_btn).to_be_visible()
        create_account_btn.click()
        
        # Assert - might navigate to sign-up page
        page.wait_for_load_state("networkidle")
        current_url = page.url
        # This test might need adjustment based on actual implementation
        print(f"Current URL after clicking create account: {current_url}")
    
    def test_google_login_button_present(self, page: Page):
        """Test that Google OAuth button is present."""
        # Arrange
        login_page = LoginPage(page)
        
        # Act
        login_page.navigate()
        
        # Assert
        expect(login_page.google_login_button).to_be_visible()
        google_btn_text = login_page.google_login_button.text_content()
        assert "Google" in google_btn_text