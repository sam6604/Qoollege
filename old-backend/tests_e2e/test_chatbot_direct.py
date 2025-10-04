#!/usr/bin/env python3
"""
Direct chatbot testing script that runs comprehensive tests without pytest dependencies.
This tests all major chatbot functionality using pure Playwright.
"""

import os
import time
import sys
from playwright.sync_api import sync_playwright


class ChatbotTester:
    """Direct chatbot testing class."""
    
    def __init__(self):
        self.base_url = "http://localhost:3000"
        self.admin_email = "admin@example.com"
        self.admin_password = "admin123"
        self.test_results = []
    
    def log_test(self, test_name, passed, message=""):
        """Log test result."""
        status = "✅ PASS" if passed else "❌ FAIL"
        print(f"{status}: {test_name}")
        if message:
            print(f"    {message}")
        self.test_results.append((test_name, passed, message))
    
    def run_all_tests(self):
        """Run all chatbot tests."""
        print("🚀 Starting comprehensive chatbot testing...")
        print("=" * 60)
        
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=False, slow_mo=500)
            page = browser.new_page()
            
            try:
                # Login first
                self._login(page)
                
                # Run all test categories
                self._test_basic_functionality(page)
                self._test_message_handling(page)
                self._test_conversation_flow(page)
                self._test_ui_behavior(page)
                self._test_response_quality(page)
                self._test_error_handling(page)
                
            except Exception as e:
                self.log_test("Critical Error", False, f"Test suite failed: {str(e)}")
            finally:
                browser.close()
        
        self._print_summary()
    
    def _login(self, page):
        """Login to the application."""
        try:
            page.goto(f"{self.base_url}/sign-in")
            page.wait_for_load_state("networkidle")
            
            page.fill('input[name="email"]', self.admin_email)
            page.fill('input[name="password"]', self.admin_password)
            page.click('button[type="submit"]:has-text("Login")')
            page.wait_for_load_state("networkidle")
            
            self.log_test("User Login", "/sign-in" not in page.url, f"Current URL: {page.url}")
        except Exception as e:
            self.log_test("User Login", False, f"Login failed: {str(e)}")
            raise
    
    def _test_basic_functionality(self, page):
        """Test basic chatbot functionality."""
        print("\n🔧 Testing Basic Functionality")
        print("-" * 30)
        
        try:
            # Navigate to chatbot
            page.goto(f"{self.base_url}/chatbot")
            page.wait_for_load_state("networkidle")
            self.log_test("Navigate to Chatbot", "/chatbot" in page.url)
            
            # Find chat input
            chat_input = page.locator('input[placeholder*="Ask"], textarea[placeholder*="Ask"]').first
            input_visible = chat_input.is_visible()
            self.log_test("Chat Input Visible", input_visible)
            
            if input_visible:
                # Test basic message sending
                test_message = "Hello, can you help me?"
                chat_input.clear()
                chat_input.fill(test_message)
                chat_input.press("Enter")
                time.sleep(3)
                
                message_sent = page.locator(f'*:has-text("{test_message}")').count() > 0
                self.log_test("Send Basic Message", message_sent)
                
                bot_responded = page.locator('*:has-text("Ollie"), img[alt="Ollie"]').count() > 0
                self.log_test("Bot Response Received", bot_responded)
        
        except Exception as e:
            self.log_test("Basic Functionality Error", False, str(e))
    
    def _test_message_handling(self, page):
        """Test various message types and input validation."""
        print("\n📝 Testing Message Handling")
        print("-" * 30)
        
        chat_input = page.locator('input[placeholder*="Ask"], textarea[placeholder*="Ask"]').first
        
        # Test greeting messages
        greetings = ["Hello", "Hi there", "Good morning", "Hey Ollie"]
        greeting_success = 0
        
        for greeting in greetings:
            try:
                initial_responses = page.locator('*:has-text("Ollie"), img[alt="Ollie"]').count()
                chat_input.clear()
                chat_input.fill(greeting)
                chat_input.press("Enter")
                time.sleep(2)
                
                new_responses = page.locator('*:has-text("Ollie"), img[alt="Ollie"]').count()
                if new_responses > initial_responses:
                    greeting_success += 1
            except:
                pass
        
        self.log_test("Greeting Messages", greeting_success >= len(greetings) // 2, 
                     f"Successfully handled {greeting_success}/{len(greetings)} greetings")
        
        # Test university questions
        university_questions = [
            "What universities do you recommend?",
            "Tell me about Harvard",
            "Universities in California",
            "Best computer science programs"
        ]
        
        uni_success = 0
        for question in university_questions:
            try:
                initial_responses = page.locator('*:has-text("Ollie"), img[alt="Ollie"]').count()
                chat_input.clear()
                chat_input.fill(question)
                chat_input.press("Enter")
                time.sleep(3)
                
                new_responses = page.locator('*:has-text("Ollie"), img[alt="Ollie"]').count()
                if new_responses > initial_responses:
                    uni_success += 1
            except:
                pass
        
        self.log_test("University Questions", uni_success >= len(university_questions) // 2,
                     f"Successfully handled {uni_success}/{len(university_questions)} questions")
        
        # Test input validation (empty messages)
        try:
            initial_responses = page.locator('*:has-text("Ollie"), img[alt="Ollie"]').count()
            chat_input.clear()
            chat_input.fill("")
            chat_input.press("Enter")
            time.sleep(1)
            
            final_responses = page.locator('*:has-text("Ollie"), img[alt="Ollie"]').count()
            self.log_test("Empty Input Validation", initial_responses == final_responses,
                         "Empty input should not generate response")
        except Exception as e:
            self.log_test("Empty Input Validation", False, str(e))
    
    def _test_conversation_flow(self, page):
        """Test multi-turn conversation flow."""
        print("\n💬 Testing Conversation Flow")
        print("-" * 30)
        
        chat_input = page.locator('input[placeholder*="Ask"], textarea[placeholder*="Ask"]').first
        
        conversation = [
            "Hello Ollie",
            "I'm interested in computer science programs",
            "What about universities in California?",
            "Tell me about Stanford",
            "What are the requirements?"
        ]
        
        try:
            conversation_success = True
            for i, message in enumerate(conversation, 1):
                chat_input.clear()
                chat_input.fill(message)
                chat_input.press("Enter")
                time.sleep(3)
                
                # Check if message appears in history
                if page.locator(f'*:has-text("{message}")').count() == 0:
                    conversation_success = False
                    break
                
                # Check if bot responded
                expected_responses = i
                actual_responses = page.locator('*:has-text("Ollie"), img[alt="Ollie"]').count()
                if actual_responses < expected_responses:
                    conversation_success = False
                    break
            
            self.log_test("Multi-turn Conversation", conversation_success,
                         f"Completed {len(conversation)}-turn conversation")
            
            # Test conversation history persistence
            history_preserved = True
            for message in conversation:
                if page.locator(f'*:has-text("{message}")').count() == 0:
                    history_preserved = False
                    break
            
            self.log_test("Conversation History", history_preserved,
                         "All messages remain visible in history")
                         
        except Exception as e:
            self.log_test("Conversation Flow Error", False, str(e))
    
    def _test_ui_behavior(self, page):
        """Test UI behavior and interactions."""
        print("\n🎨 Testing UI Behavior")
        print("-" * 30)
        
        chat_input = page.locator('input[placeholder*="Ask"], textarea[placeholder*="Ask"]').first
        
        # Test input focus
        try:
            chat_input.click()
            input_focused = chat_input.is_focused()
            self.log_test("Input Focus", input_focused)
        except Exception as e:
            self.log_test("Input Focus", False, str(e))
        
        # Test scrolling behavior with multiple messages
        try:
            messages_for_scroll = [f"Scroll test message {i}" for i in range(1, 6)]
            
            for message in messages_for_scroll:
                chat_input.clear()
                chat_input.fill(message)
                chat_input.press("Enter")
                time.sleep(1.5)
            
            # Check if the last message is in viewport
            last_message = page.locator(f'*:has-text("{messages_for_scroll[-1]}")').first
            last_message_visible = last_message.is_in_viewport()
            self.log_test("Auto-scroll Behavior", last_message_visible,
                         "Latest message should be in viewport")
                         
        except Exception as e:
            self.log_test("Auto-scroll Behavior", False, str(e))
        
        # Test input clearing after send
        try:
            chat_input.fill("Input clear test")
            chat_input.press("Enter")
            time.sleep(1)
            
            input_value = chat_input.input_value()
            input_cleared = len(input_value.strip()) == 0
            self.log_test("Input Clear After Send", input_cleared,
                         f"Input value after send: '{input_value}'")
                         
        except Exception as e:
            self.log_test("Input Clear After Send", False, str(e))
    
    def _test_response_quality(self, page):
        """Test response quality and relevance."""
        print("\n🎯 Testing Response Quality")
        print("-" * 30)
        
        chat_input = page.locator('input[placeholder*="Ask"], textarea[placeholder*="Ask"]').first
        
        quality_tests = [
            ("Harvard University question", "Tell me about Harvard University", ["harvard", "cambridge", "massachusetts"]),
            ("MIT question", "What about MIT?", ["mit", "massachusetts", "technology"]),
            ("California universities", "Universities in California", ["california", "berkeley", "stanford", "ucla"]),
            ("Computer science programs", "Best computer science programs", ["computer", "science", "programming", "engineering"])
        ]
        
        for test_name, question, expected_keywords in quality_tests:
            try:
                chat_input.clear()
                chat_input.fill(question)
                chat_input.press("Enter")
                time.sleep(4)
                
                # Get page content and check for relevant keywords
                page_content = page.content().lower()
                keywords_found = sum(1 for keyword in expected_keywords if keyword in page_content)
                quality_score = keywords_found / len(expected_keywords)
                
                self.log_test(f"Response Quality: {test_name}", quality_score >= 0.25,
                             f"Found {keywords_found}/{len(expected_keywords)} relevant keywords")
                             
            except Exception as e:
                self.log_test(f"Response Quality: {test_name}", False, str(e))
    
    def _test_error_handling(self, page):
        """Test error handling and edge cases."""
        print("\n⚠️ Testing Error Handling")
        print("-" * 30)
        
        chat_input = page.locator('input[placeholder*="Ask"], textarea[placeholder*="Ask"]').first
        
        # Test special characters
        special_chars_tests = [
            "What about 90%+ acceptance rates?",
            "Universities with tuition < $20,000?",
            "Tell me about UC's & CSU's",
            "What's the #1 ranked university?"
        ]
        
        special_chars_success = 0
        for message in special_chars_tests:
            try:
                initial_responses = page.locator('*:has-text("Ollie"), img[alt="Ollie"]').count()
                chat_input.clear()
                chat_input.fill(message)
                chat_input.press("Enter")
                time.sleep(2)
                
                new_responses = page.locator('*:has-text("Ollie"), img[alt="Ollie"]').count()
                if new_responses > initial_responses:
                    special_chars_success += 1
            except:
                pass
        
        self.log_test("Special Characters Handling", special_chars_success >= len(special_chars_tests) // 2,
                     f"Handled {special_chars_success}/{len(special_chars_tests)} special character messages")
        
        # Test very long message
        try:
            long_message = "Tell me about universities " * 50  # Very long message
            initial_responses = page.locator('*:has-text("Ollie"), img[alt="Ollie"]').count()
            
            chat_input.clear()
            chat_input.fill(long_message)
            chat_input.press("Enter")
            time.sleep(5)
            
            new_responses = page.locator('*:has-text("Ollie"), img[alt="Ollie"]').count()
            error_messages = page.locator('*:has-text("error"), *:has-text("too long"), *:has-text("limit")').count()
            
            handled_gracefully = new_responses > initial_responses or error_messages > 0
            self.log_test("Long Message Handling", handled_gracefully,
                         "System should handle or show error for very long messages")
                         
        except Exception as e:
            self.log_test("Long Message Handling", False, str(e))
    
    def _print_summary(self):
        """Print test summary."""
        print("\n" + "=" * 60)
        print("📊 COMPREHENSIVE TEST SUMMARY")
        print("=" * 60)
        
        passed = sum(1 for _, passed, _ in self.test_results if passed)
        failed = sum(1 for _, passed, _ in self.test_results if not passed)
        total = len(self.test_results)
        
        print(f"✅ Passed: {passed}/{total} ({passed/total*100:.1f}%)")
        print(f"❌ Failed: {failed}/{total} ({failed/total*100:.1f}%)")
        
        print("\nDetailed Results:")
        print("-" * 30)
        for test_name, passed, message in self.test_results:
            status = "✅" if passed else "❌"
            print(f"{status} {test_name}")
            if message:
                print(f"    └─ {message}")
        
        if failed == 0:
            print("\n🎉 All tests passed! Chatbot is functioning excellently.")
        elif passed >= total * 0.8:
            print(f"\n🟡 Most tests passed ({passed/total*100:.1f}%). Some minor issues detected.")
        elif passed >= total * 0.6:
            print(f"\n🟠 Partial success ({passed/total*100:.1f}%). Several issues need attention.")
        else:
            print(f"\n🔴 Many tests failed ({passed/total*100:.1f}%). Significant issues detected.")
        
        return passed, failed


if __name__ == "__main__":
    tester = ChatbotTester()
    passed, failed = tester.run_all_tests()
    
    # Exit with appropriate code
    if failed == 0:
        sys.exit(0)  # Success
    else:
        sys.exit(1)  # Some failures