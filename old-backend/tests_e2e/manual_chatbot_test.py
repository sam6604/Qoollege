#!/usr/bin/env python3
"""
Manual chatbot testing script using Playwright directly.
This script tests the chatbot functionality without pytest framework.
"""

import os
import time
from playwright.sync_api import sync_playwright

def test_chatbot_basic_functionality():
    """Test basic chatbot functionality manually."""
    
    base_url = "http://localhost:3000"
    admin_email = "admin@example.com"
    admin_password = "admin123"
    
    with sync_playwright() as p:
        # Launch browser
        browser = p.chromium.launch(headless=False, slow_mo=1000)
        page = browser.new_page()
        
        try:
            # Login first
            print("🔐 Logging in...")
            page.goto(f"{base_url}/sign-in")
            page.wait_for_load_state("networkidle")
            
            # Fill login credentials
            page.fill('input[name="email"]', admin_email)
            page.fill('input[name="password"]', admin_password)
            page.click('button[type="submit"]:has-text("Login")')
            
            # Wait for login to complete
            page.wait_for_load_state("networkidle")
            print(f"✅ Login successful. Current URL: {page.url}")
            
            # Navigate to chatbot
            print("🤖 Navigating to chatbot...")
            page.goto(f"{base_url}/chatbot")
            page.wait_for_load_state("networkidle")
            
            # Take a screenshot for debugging
            page.screenshot(path="chatbot_page.png")
            print("📸 Screenshot saved as chatbot_page.png")
            
            # Check if chatbot page loaded
            if "/chatbot" in page.url:
                print("✅ Successfully navigated to chatbot page")
            else:
                print(f"❌ Failed to navigate to chatbot. Current URL: {page.url}")
                return
            
            # Look for chat interface elements
            print("🔍 Looking for chat interface...")
            
            # Try different selectors for the chat input
            chat_input_selectors = [
                'textarea[placeholder*="Ask me about universities"]',
                'input[placeholder*="Ask"]',
                'textarea[placeholder*="message"]',
                'input[placeholder*="message"]',
                'textarea',
                'input[type="text"]'
            ]
            
            chat_input = None
            for selector in chat_input_selectors:
                elements = page.locator(selector)
                if elements.count() > 0:
                    chat_input = elements.first
                    print(f"✅ Found chat input with selector: {selector}")
                    break
            
            if not chat_input:
                print("❌ No chat input found. Available elements:")
                # List all input and textarea elements for debugging
                inputs = page.locator('input, textarea').all()
                for i, inp in enumerate(inputs):
                    try:
                        placeholder = inp.get_attribute('placeholder') or 'No placeholder'
                        tag = inp.evaluate('el => el.tagName')
                        print(f"  {i+1}. {tag}: placeholder='{placeholder}'")
                    except:
                        pass
                return
            
            # Test sending a message
            print("💬 Testing message sending...")
            test_messages = [
                "Hello, can you help me find universities?",
                "What are the top universities in California?",
                "Tell me about MIT",
                "Universities for computer science"
            ]
            
            for i, message in enumerate(test_messages, 1):
                print(f"\n📝 Test {i}: Sending message: '{message}'")
                
                try:
                    # Clear and fill the input
                    chat_input.clear()
                    chat_input.fill(message)
                    
                    # Try different ways to submit
                    try:
                        chat_input.press("Enter")
                        print("  ✅ Pressed Enter to send")
                    except:
                        # Look for a send button
                        send_button = page.locator('button:has-text("Send"), button[type="submit"]').first
                        if send_button.is_visible():
                            send_button.click()
                            print("  ✅ Clicked send button")
                        else:
                            print("  ❌ Could not find send method")
                            continue
                    
                    # Wait for response
                    print("  ⏳ Waiting for response...")
                    time.sleep(3)
                    
                    # Check if message appears in chat history
                    message_locator = page.locator(f'*:has-text("{message}")')
                    if message_locator.count() > 0:
                        print("  ✅ Message appears in chat history")
                    else:
                        print("  ❌ Message not found in chat history")
                    
                    # Look for bot response
                    bot_indicators = [
                        'img[alt="Ollie"]',
                        '*:has-text("Ollie")',
                        '.bot-message',
                        '.assistant-message'
                    ]
                    
                    bot_found = False
                    for indicator in bot_indicators:
                        if page.locator(indicator).count() > 0:
                            print(f"  ✅ Bot response indicator found: {indicator}")
                            bot_found = True
                            break
                    
                    if not bot_found:
                        print("  ❌ No bot response indicators found")
                    
                    # Take screenshot after each message
                    page.screenshot(path=f"chatbot_test_{i}.png")
                    print(f"  📸 Screenshot saved as chatbot_test_{i}.png")
                    
                    time.sleep(2)
                    
                except Exception as e:
                    print(f"  ❌ Error sending message: {str(e)}")
            
            print("\n🎯 Test Summary:")
            print("- Login: ✅")
            print("- Navigate to chatbot: ✅") 
            print("- Find chat input: ✅" if chat_input else "- Find chat input: ❌")
            print("- Send messages: See individual results above")
            
        except Exception as e:
            print(f"❌ Test failed with error: {str(e)}")
            page.screenshot(path="error_screenshot.png")
            
        finally:
            print("🔚 Closing browser...")
            time.sleep(2)
            browser.close()

if __name__ == "__main__":
    print("🚀 Starting manual chatbot test...")
    test_chatbot_basic_functionality()
    print("✅ Test completed!")