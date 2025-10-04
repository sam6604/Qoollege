"""
Script to inspect the actual form structure on the login page.
"""
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))

from playwright.sync_api import sync_playwright

def inspect_login_form():
    """Inspect the actual login form structure."""
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=False)
        page = browser.new_page()
        
        try:
            page.goto("http://localhost:3000/sign-in")
            page.wait_for_load_state("networkidle")
            
            print("=== INSPECTING LOGIN FORM ===")
            
            # Get all input elements
            inputs = page.locator('input').all()
            print(f"Found {len(inputs)} input elements:")
            
            for i, input_elem in enumerate(inputs):
                try:
                    input_type = input_elem.get_attribute('type') or 'text'
                    input_name = input_elem.get_attribute('name') or 'no-name'
                    input_placeholder = input_elem.get_attribute('placeholder') or 'no-placeholder'
                    input_id = input_elem.get_attribute('id') or 'no-id'
                    print(f"  {i+1}. Type: {input_type}, Name: {input_name}, Placeholder: {input_placeholder}, ID: {input_id}")
                except Exception as e:
                    print(f"  {i+1}. Error getting attributes: {e}")
            
            # Get all button elements
            buttons = page.locator('button').all()
            print(f"\nFound {len(buttons)} button elements:")
            
            for i, button in enumerate(buttons):
                try:
                    button_text = button.text_content()[:50] if button.text_content() else 'no-text'
                    button_type = button.get_attribute('type') or 'button'
                    button_name = button.get_attribute('name') or 'no-name'
                    print(f"  {i+1}. Text: '{button_text}', Type: {button_type}, Name: {button_name}")
                except Exception as e:
                    print(f"  {i+1}. Error getting button info: {e}")
            
            # Try to find elements by common selectors
            print("\n=== TESTING SELECTORS ===")
            
            selectors_to_test = [
                'input[type="email"]',
                'input[placeholder*="email" i]',
                'input[name="email"]',
                'input[autocomplete="email"]',
                'input[type="password"]',
                'input[placeholder*="password" i]',
                'input[name="password"]',
                'button:has-text("Login")',
                'button[type="submit"]',
                'button:has-text("Google")'
            ]
            
            for selector in selectors_to_test:
                try:
                    elements = page.locator(selector)
                    count = elements.count()
                    print(f"  '{selector}': {count} elements found")
                    if count > 0:
                        first_elem = elements.first
                        if first_elem.is_visible():
                            print(f"    - First element is visible")
                        else:
                            print(f"    - First element is NOT visible")
                except Exception as e:
                    print(f"  '{selector}': Error - {e}")
            
            input("\nPress Enter to close browser...")
            
        except Exception as e:
            print(f"Error: {e}")
            page.screenshot(path="inspect_error.png")
        
        finally:
            browser.close()

if __name__ == "__main__":
    inspect_login_form()