"""
Login page object for authentication tests.
"""
from playwright.sync_api import Page, Locator, expect
from pages.base_page import BasePage

class LoginPage(BasePage):
    """Page object for the login page."""
    
    def __init__(self, page: Page):
        super().__init__(page)
        self.path = "/sign-in"
    
    # Locators
    @property
    def email_input(self) -> Locator:
        """Email input field."""
        return self.page.locator('input[name="email"], input[placeholder*="email" i]')
    
    @property
    def password_input(self) -> Locator:
        """Password input field."""
        return self.page.locator('input[name="password"], input[type="password"]')
    
    @property
    def login_button(self) -> Locator:
        """Login button."""
        return self.page.locator('button[type="submit"]:has-text("Login")')
    
    @property
    def google_login_button(self) -> Locator:
        """Google OAuth login button."""
        return self.page.locator('button:has-text("Google")')
    
    @property
    def forgot_password_link(self) -> Locator:
        """Forgot password link."""
        return self.page.locator('a:has-text("Forgot Password"), button:has-text("Forgot Password")')
    
    @property
    def create_account_link(self) -> Locator:
        """Create account/Sign up link."""
        return self.page.locator('a:has-text("Create Account"), button:has-text("Create Account")')
    
    @property
    def show_password_button(self) -> Locator:
        """Show/hide password toggle button."""
        return self.page.locator('button:has-text("Show password"), button[aria-label*="password" i]')
    
    @property
    def email_error(self) -> Locator:
        """Email validation error message."""
        return self.page.locator('text=/Invalid email|Email.*required/i')
    
    @property
    def password_error(self) -> Locator:
        """Password validation error message."""
        return self.page.locator('text=/Password.*required|Password.*characters/i')
    
    @property
    def general_error(self) -> Locator:
        """General error message (e.g., invalid credentials)."""
        return self.page.locator('.text-red-500, .text-destructive, [role="alert"]')
    
    # Actions
    def navigate(self) -> None:
        """Navigate to the login page."""
        self.navigate_to(self.path)
    
    def fill_email(self, email: str) -> None:
        """Fill in the email field."""
        self.email_input.fill(email)
    
    def fill_password(self, password: str) -> None:
        """Fill in the password field."""
        self.password_input.fill(password)
    
    def click_login(self) -> None:
        """Click the login button."""
        self.login_button.click()
    
    def toggle_password_visibility(self) -> None:
        """Toggle password visibility."""
        self.show_password_button.click()
    
    def login(self, email: str, password: str, wait_for_redirect: bool = True) -> None:
        """
        Complete login flow with given credentials.
        
        Args:
            email: User email
            password: User password
            wait_for_redirect: Whether to wait for redirect after login
        """
        self.fill_email(email)
        self.fill_password(password)
        self.click_login()
        
        if wait_for_redirect:
            # Wait for redirect away from login page
            self.page.wait_for_url(lambda url: "/sign-in" not in url, timeout=self.timeout)
            self.wait_for_page_load()
    
    def login_with_invalid_credentials(self, email: str, password: str) -> str:
        """
        Attempt login with invalid credentials and return error message.
        
        Args:
            email: User email
            password: User password
            
        Returns:
            Error message text
        """
        self.fill_email(email)
        self.fill_password(password)
        self.click_login()
        
        # Wait for error message to appear
        self.general_error.wait_for(state="visible", timeout=self.timeout)
        return self.general_error.text_content()
    
    def click_forgot_password(self) -> None:
        """Click the forgot password link."""
        self.forgot_password_link.click()
        self.page.wait_for_url("**/forgot-password")
    
    def click_create_account(self) -> None:
        """Click the create account link."""
        self.create_account_link.click()
        self.page.wait_for_url("**/sign-up")
    
    def is_password_visible(self) -> bool:
        """Check if password is currently visible."""
        return self.password_input.get_attribute("type") == "text"
    
    # Validations
    def verify_on_login_page(self) -> None:
        """Verify that we are on the login page."""
        expect(self.page).to_have_url(f"{self.base_url}{self.path}")
        expect(self.email_input).to_be_visible()
        expect(self.password_input).to_be_visible()
        expect(self.login_button).to_be_visible()
    
    def verify_login_success(self) -> None:
        """Verify successful login by checking redirect."""
        expect(self.page).not_to_have_url(f"{self.base_url}{self.path}")
        # Should not see login form elements
        expect(self.email_input).not_to_be_visible()
        expect(self.password_input).not_to_be_visible()
    
    def verify_email_error_shown(self, expected_text: str = None) -> None:
        """Verify email error is displayed."""
        expect(self.email_error).to_be_visible()
        if expected_text:
            expect(self.email_error).to_contain_text(expected_text)
    
    def verify_password_error_shown(self, expected_text: str = None) -> None:
        """Verify password error is displayed."""
        expect(self.password_error).to_be_visible()
        if expected_text:
            expect(self.password_error).to_contain_text(expected_text)
    
    def clear_form(self) -> None:
        """Clear all form fields."""
        self.email_input.clear()
        self.password_input.clear()