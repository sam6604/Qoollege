"""
Debug test to identify main issues with the test framework.
"""
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))

from playwright.sync_api import sync_playwright

def test_basic_browser():
    """Basic test to verify browser and page loading."""
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=False)
        context = browser.new_context()
        page = context.new_page()
        
        try:
            # Test basic navigation
            print("Navigating to localhost:3000...")
            page.goto("http://localhost:3000")
            page.wait_for_load_state("networkidle", timeout=10000)
            
            print(f"Current URL: {page.url}")
            print(f"Page title: {page.title()}")
            
            # Test if we can find login elements
            print("Looking for email input...")
            email_input = page.locator('input[type="email"], input[placeholder*="email" i]')
            if email_input.is_visible(timeout=5000):
                print("✓ Email input found")
            else:
                print("✗ Email input not found")
            
            # Check what we actually see on the page
            print(f"Page content preview: {page.content()[:500]}...")
            
            input("Press Enter to close browser...")
            
        except Exception as e:
            print(f"Error: {e}")
            page.screenshot(path="debug_screenshot.png")
            print("Screenshot saved as debug_screenshot.png")
        
        finally:
            browser.close()

if __name__ == "__main__":
    test_basic_browser()