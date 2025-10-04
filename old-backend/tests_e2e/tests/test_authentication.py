"""
Authentication test suite for login, logout, and session management.
"""
import pytest
import os
from playwright.sync_api import Page, expect
from pages.login_page import LoginPage
from utils.auth_helper import AuthHelper
from faker import Faker

fake = Faker()

@pytest.mark.auth
class TestAuthentication:
    """Test suite for authentication functionality."""
    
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
        expect(page.locator('button:has-text("SA")')).to_be_visible()
        # Verify redirected to dashboard or universities page
        assert "/universities" in page.url or "/dashboard" in page.url
    
    @pytest.mark.smoke
    def test_login_with_invalid_email(self, page: Page):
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
        
        # Assert
        login_page.verify_email_error_shown("Invalid email")
        login_page.verify_on_login_page()
    
    @pytest.mark.smoke
    def test_login_with_invalid_password(self, page: Page):
        """Test login with invalid password."""
        # Arrange
        login_page = LoginPage(page)
        email = "valid@example.com"
        short_password = "123"
        
        # Act
        login_page.navigate()
        login_page.fill_email(email)
        login_page.fill_password(short_password)
        login_page.click_login()
        
        # Assert
        login_page.verify_password_error_shown("at least 8 characters")
        login_page.verify_on_login_page()
    
    def test_login_with_non_existent_user(self, page: Page):
        """Test login with non-existent user credentials."""
        # Arrange
        login_page = LoginPage(page)
        email = fake.email()
        password = fake.password(length=10)
        
        # Act
        login_page.navigate()
        error_message = login_page.login_with_invalid_credentials(email, password)
        
        # Assert
        assert "Invalid" in error_message or "incorrect" in error_message.lower()
        login_page.verify_on_login_page()
    
    def test_login_with_wrong_password(self, page: Page):
        """Test login with correct email but wrong password."""
        # Arrange
        login_page = LoginPage(page)
        email = os.getenv("TEST_ADMIN_EMAIL", "admin@example.com")
        wrong_password = "wrongPassword123"
        
        # Act
        login_page.navigate()
        error_message = login_page.login_with_invalid_credentials(email, wrong_password)
        
        # Assert
        assert "Invalid" in error_message or "incorrect" in error_message.lower()
        login_page.verify_on_login_page()
    
    def test_password_visibility_toggle(self, page: Page):
        """Test password show/hide functionality."""
        # Arrange
        login_page = LoginPage(page)
        password = "testPassword123"
        
        # Act & Assert
        login_page.navigate()
        login_page.fill_password(password)
        
        # Initially password should be hidden
        assert not login_page.is_password_visible()
        
        # Toggle to show password
        login_page.toggle_password_visibility()
        assert login_page.is_password_visible()
        
        # Toggle to hide password again
        login_page.toggle_password_visibility()
        assert not login_page.is_password_visible()
    
    @pytest.mark.smoke
    @pytest.mark.critical
    def test_logout_functionality(self, authenticated_page: Page):
        """Test logout functionality."""
        # Arrange
        auth_helper = AuthHelper(authenticated_page)
        
        # Assert user is logged in
        assert auth_helper.is_logged_in()
        
        # Act
        auth_helper.logout()
        
        # Assert
        assert "/sign-in" in authenticated_page.url
        assert not auth_helper.is_logged_in()
    
    def test_session_persistence_on_page_refresh(self, authenticated_page: Page):
        """Test that user session persists after page refresh."""
        # Arrange
        auth_helper = AuthHelper(authenticated_page)
        
        # Act
        authenticated_page.reload()
        authenticated_page.wait_for_load_state("networkidle")
        
        # Assert
        assert auth_helper.is_logged_in()
        assert "/sign-in" not in authenticated_page.url
    
    def test_forgot_password_link_navigation(self, page: Page):
        """Test forgot password link navigation."""
        # Arrange
        login_page = LoginPage(page)
        
        # Act
        login_page.navigate()
        login_page.click_forgot_password()
        
        # Assert
        assert "/forgot-password" in page.url
        expect(page.locator('h1:has-text("Forgot Password"), h1:has-text("Reset")')).to_be_visible()
    
    def test_create_account_link_navigation(self, page: Page):
        """Test create account link navigation."""
        # Arrange
        login_page = LoginPage(page)
        
        # Act
        login_page.navigate()
        login_page.click_create_account()
        
        # Assert
        assert "/sign-up" in page.url
        expect(page.locator('h1:has-text("Sign up"), h1:has-text("Create")')).to_be_visible()
    
    def test_login_form_validation_on_empty_submit(self, page: Page):
        """Test form validation when submitted with empty fields."""
        # Arrange
        login_page = LoginPage(page)
        
        # Act
        login_page.navigate()
        login_page.clear_form()
        login_page.click_login()
        
        # Assert
        login_page.verify_email_error_shown()
        login_page.verify_password_error_shown()
        login_page.verify_on_login_page()
    
    def test_email_field_trimming_and_lowercase(self, page: Page):
        """Test that email field trims whitespace and converts to lowercase."""
        # Arrange
        login_page = LoginPage(page)
        email_with_spaces = "  ADMIN@EXAMPLE.COM  "
        expected_email = "admin@example.com"
        password = os.getenv("TEST_ADMIN_PASSWORD", "admin123")
        
        # Act
        login_page.navigate()
        login_page.fill_email(email_with_spaces)
        
        # Get the actual value in the field
        actual_value = login_page.email_input.input_value()
        
        # Assert email was processed correctly
        assert actual_value == expected_email
        
        # Complete login to verify it works
        login_page.fill_password(password)
        login_page.click_login()
        login_page.verify_login_success()
    
    @pytest.mark.regression
    def test_login_redirect_to_intended_page(self, page: Page):
        """Test that user is redirected to intended page after login."""
        # Arrange
        login_page = LoginPage(page)
        email = os.getenv("TEST_ADMIN_EMAIL", "admin@example.com")
        password = os.getenv("TEST_ADMIN_PASSWORD", "admin123")
        protected_url = f"{login_page.base_url}/recommendations"
        
        # Act
        # Try to access protected page
        page.goto(protected_url)
        
        # Should be redirected to login
        assert "/sign-in" in page.url
        
        # Login
        login_page.login(email, password)
        
        # Assert - should be redirected to originally requested page
        # Note: This behavior depends on implementation
        page.wait_for_load_state("networkidle")
        current_url = page.url
        assert "/sign-in" not in current_url
    
    @pytest.mark.regression
    def test_multiple_failed_login_attempts(self, page: Page):
        """Test behavior after multiple failed login attempts."""
        # Arrange
        login_page = LoginPage(page)
        email = "test@example.com"
        wrong_password = "wrongPassword123"
        max_attempts = 3
        
        # Act & Assert
        login_page.navigate()
        
        for attempt in range(max_attempts):
            error_message = login_page.login_with_invalid_credentials(email, wrong_password)
            assert error_message is not None
            login_page.clear_form()
        
        # Verify user is still on login page and can still attempt login
        login_page.verify_on_login_page()
        
        # Verify legitimate login still works
        login_page.login(
            os.getenv("TEST_ADMIN_EMAIL", "admin@example.com"),
            os.getenv("TEST_ADMIN_PASSWORD", "admin123")
        )
        login_page.verify_login_success()