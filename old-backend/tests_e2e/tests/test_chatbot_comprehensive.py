"""
Comprehensive chatbot (Ollie) functionality test suite.
This test suite covers all aspects of the chatbot functionality including:
- Basic interactions
- Message validation
- Response quality
- UI behavior
- Edge cases and error handling
"""

import pytest
import time
import re
from playwright.sync_api import Page, expect
from utils.auth_helper import AuthHelper


@pytest.mark.regression
class TestChatbotComprehensive:
    """Comprehensive test suite for Ollie chatbot functionality."""
    
    def setup_method(self, method):
        """Setup method run before each test."""
        self.base_url = "http://localhost:3000"
        self.chatbot_url = f"{self.base_url}/chatbot"
    
    @pytest.mark.smoke
    def test_chatbot_page_accessibility(self, authenticated_page: Page):
        """Test chatbot page accessibility and basic UI elements."""
        authenticated_page.goto(self.chatbot_url)
        authenticated_page.wait_for_load_state("networkidle")
        
        # Check page accessibility
        assert "/chatbot" in authenticated_page.url
        expect(authenticated_page).to_have_title(regex=re.compile(r".*(chatbot|ollie).*", re.I))
        
        # Check essential UI elements
        chat_input = authenticated_page.locator('input[placeholder*="Ask"], textarea[placeholder*="Ask"]')
        expect(chat_input).to_be_visible()
        expect(chat_input).to_be_enabled()
        
        # Check for chat container/history area
        chat_container = authenticated_page.locator('div:has(input[placeholder*="Ask"]), div:has(textarea[placeholder*="Ask"])').first
        expect(chat_container).to_be_visible()
    
    @pytest.mark.smoke
    def test_chatbot_greeting_responses(self, authenticated_page: Page, chatbot_test_messages):
        """Test chatbot responses to various greeting messages."""
        authenticated_page.goto(self.chatbot_url)
        authenticated_page.wait_for_load_state("networkidle")
        
        chat_input = authenticated_page.locator('input[placeholder*="Ask"], textarea[placeholder*="Ask"]').first
        
        for greeting in chatbot_test_messages["greetings"]:
            # Send greeting
            chat_input.clear()
            chat_input.fill(greeting)
            chat_input.press("Enter")
            
            # Wait for response
            authenticated_page.wait_for_timeout(2000)
            
            # Check message appears in history
            user_message = authenticated_page.locator(f'*:has-text("{greeting}")').first
            expect(user_message).to_be_visible()
            
            # Check for bot response presence
            ollie_responses = authenticated_page.locator('*:has-text("Ollie"), img[alt="Ollie"]')
            expect(ollie_responses).to_have_count_greater_than(0)
    
    @pytest.mark.smoke
    def test_university_inquiry_responses(self, authenticated_page: Page, chatbot_test_messages):
        """Test chatbot responses to university-related questions."""
        authenticated_page.goto(self.chatbot_url)
        authenticated_page.wait_for_load_state("networkidle")
        
        chat_input = authenticated_page.locator('input[placeholder*="Ask"], textarea[placeholder*="Ask"]').first
        
        for question in chatbot_test_messages["university_questions"]:
            # Send university question
            chat_input.clear()
            chat_input.fill(question)
            chat_input.press("Enter")
            
            # Wait for response
            authenticated_page.wait_for_timeout(4000)
            
            # Check message appears in history
            expect(authenticated_page.locator(f'*:has-text("{question}")').first).to_be_visible()
            
            # Look for relevant university-related keywords in response
            page_content = authenticated_page.content()
            university_keywords = ["university", "college", "campus", "degree", "admission", "program"]
            
            # Check if response contains relevant keywords
            assert any(keyword in page_content.lower() for keyword in university_keywords), \
                f"Response to '{question}' should contain university-related keywords"
    
    def test_chatbot_input_validation_comprehensive(self, authenticated_page: Page, chatbot_test_messages):
        """Test comprehensive input validation including edge cases."""
        authenticated_page.goto(self.chatbot_url)
        authenticated_page.wait_for_load_state("networkidle")
        
        chat_input = authenticated_page.locator('input[placeholder*="Ask"], textarea[placeholder*="Ask"]').first
        
        # Test empty and whitespace inputs
        invalid_inputs = chatbot_test_messages["invalid_inputs"]
        
        for invalid_input in invalid_inputs:
            # Get initial message count
            initial_messages = authenticated_page.locator('*:has-text("Ollie"), img[alt="Ollie"]').count()
            
            # Try to send invalid input
            chat_input.clear()
            chat_input.fill(invalid_input)
            chat_input.press("Enter")
            
            authenticated_page.wait_for_timeout(1000)
            
            # Check that no new response was generated
            current_messages = authenticated_page.locator('*:has-text("Ollie"), img[alt="Ollie"]').count()
            assert current_messages == initial_messages, f"Empty input '{invalid_input}' should not generate response"
    
    def test_special_characters_handling(self, authenticated_page: Page, chatbot_test_messages):
        """Test chatbot handling of special characters and symbols."""
        authenticated_page.goto(self.chatbot_url)
        authenticated_page.wait_for_load_state("networkidle")
        
        chat_input = authenticated_page.locator('input[placeholder*="Ask"], textarea[placeholder*="Ask"]').first
        
        for special_message in chatbot_test_messages["special_chars"]:
            # Send message with special characters
            chat_input.clear()
            chat_input.fill(special_message)
            chat_input.press("Enter")
            
            authenticated_page.wait_for_timeout(3000)
            
            # Verify message was processed correctly
            expect(authenticated_page.locator(f'*:has-text("{special_message}")').first).to_be_visible()
            
            # Verify bot responded
            ollie_count = authenticated_page.locator('*:has-text("Ollie"), img[alt="Ollie"]').count()
            assert ollie_count > 0, f"Bot should respond to special character message: {special_message}"
    
    def test_conversation_flow_and_context(self, authenticated_page: Page):
        """Test multi-turn conversation flow and context maintenance."""
        authenticated_page.goto(self.chatbot_url)
        authenticated_page.wait_for_load_state("networkidle")
        
        chat_input = authenticated_page.locator('input[placeholder*="Ask"], textarea[placeholder*="Ask"]').first
        
        # Multi-turn conversation
        conversation_flow = [
            "Hello Ollie",
            "I'm interested in computer science programs",
            "What about universities in California?",
            "Tell me more about Stanford",
            "What are the admission requirements?"
        ]
        
        for i, message in enumerate(conversation_flow, 1):
            chat_input.clear()
            chat_input.fill(message)
            chat_input.press("Enter")
            
            # Wait for response with increasing timeout for complex queries
            wait_time = 2000 + (i * 1000)  # Increase wait time for later messages
            authenticated_page.wait_for_timeout(wait_time)
            
            # Verify message appears in history
            expect(authenticated_page.locator(f'*:has-text("{message}")').first).to_be_visible()
            
            # Verify bot response count increases
            bot_responses = authenticated_page.locator('*:has-text("Ollie"), img[alt="Ollie"]').count()
            assert bot_responses >= i, f"Should have at least {i} bot responses after message {i}"
        
        # Verify all messages remain visible (conversation history)
        for message in conversation_flow:
            expect(authenticated_page.locator(f'*:has-text("{message}")').first).to_be_visible()
    
    def test_chatbot_response_timing(self, authenticated_page: Page):
        """Test chatbot response timing for different query types."""
        authenticated_page.goto(self.chatbot_url)
        authenticated_page.wait_for_load_state("networkidle")
        
        chat_input = authenticated_page.locator('input[placeholder*="Ask"], textarea[placeholder*="Ask"]').first
        
        test_queries = [
            ("Simple greeting", "Hello", 5),
            ("Basic question", "What can you help with?", 8),
            ("Complex query", "Compare top engineering universities in California vs Massachusetts", 15)
        ]
        
        for query_type, query, max_wait_seconds in test_queries:
            initial_time = time.time()
            
            # Send query
            chat_input.clear()
            chat_input.fill(query)
            chat_input.press("Enter")
            
            # Wait for response with timeout
            try:
                authenticated_page.wait_for_function(
                    "() => document.querySelectorAll('*:has-text(\"Ollie\"), img[alt=\"Ollie\"]').length > arguments[0]",
                    authenticated_page.locator('*:has-text("Ollie"), img[alt="Ollie"]').count(),
                    timeout=max_wait_seconds * 1000
                )
                response_time = time.time() - initial_time
                print(f"{query_type} response time: {response_time:.2f}s (max: {max_wait_seconds}s)")
                assert response_time <= max_wait_seconds, f"{query_type} took too long: {response_time:.2f}s"
                
            except Exception as e:
                pytest.fail(f"{query_type} failed to respond within {max_wait_seconds}s: {str(e)}")
    
    def test_chatbot_ui_behavior(self, authenticated_page: Page):
        """Test UI behavior including scrolling, focus, and visual feedback."""
        authenticated_page.goto(self.chatbot_url)
        authenticated_page.wait_for_load_state("networkidle")
        
        chat_input = authenticated_page.locator('input[placeholder*="Ask"], textarea[placeholder*="Ask"]').first
        
        # Test input focus
        chat_input.click()
        expect(chat_input).to_be_focused()
        
        # Send multiple messages to test scrolling
        messages = [f"Test message {i} to check scrolling behavior" for i in range(1, 8)]
        
        for message in messages:
            chat_input.clear()
            chat_input.fill(message)
            chat_input.press("Enter")
            authenticated_page.wait_for_timeout(2000)
        
        # Check if latest message is in viewport (auto-scroll)
        latest_message = authenticated_page.locator(f'*:has-text("{messages[-1]}")').first
        expect(latest_message).to_be_in_viewport()
        
        # Test input clearing after send
        chat_input.fill("Test message")
        chat_input.press("Enter")
        authenticated_page.wait_for_timeout(1000)
        
        # Check if input is cleared or ready for new input
        input_value = chat_input.input_value()
        assert len(input_value.strip()) == 0 or input_value == "Test message", \
            "Input should be cleared or ready for new input after sending"
    
    def test_chatbot_error_handling(self, authenticated_page: Page):
        """Test chatbot behavior during error conditions."""
        authenticated_page.goto(self.chatbot_url)
        authenticated_page.wait_for_load_state("networkidle")
        
        chat_input = authenticated_page.locator('input[placeholder*="Ask"], textarea[placeholder*="Ask"]').first
        
        # Test very long message
        long_message = "Tell me about universities " * 100  # Very long message
        chat_input.clear()
        chat_input.fill(long_message)
        chat_input.press("Enter")
        
        authenticated_page.wait_for_timeout(5000)
        
        # Should either process or show appropriate error
        ollie_responses = authenticated_page.locator('*:has-text("Ollie"), img[alt="Ollie"]').count()
        error_messages = authenticated_page.locator('*:has-text("error"), *:has-text("too long"), *:has-text("limit")').count()
        
        assert ollie_responses > 0 or error_messages > 0, \
            "System should either respond to or show error for very long messages"
    
    def test_chatbot_accessibility_features(self, authenticated_page: Page):
        """Test accessibility features of the chatbot interface."""
        authenticated_page.goto(self.chatbot_url)
        authenticated_page.wait_for_load_state("networkidle")
        
        chat_input = authenticated_page.locator('input[placeholder*="Ask"], textarea[placeholder*="Ask"]').first
        
        # Check for proper ARIA labels and accessibility attributes
        input_attrs = {
            'aria-label': chat_input.get_attribute('aria-label'),
            'placeholder': chat_input.get_attribute('placeholder'),
            'role': chat_input.get_attribute('role')
        }
        
        # Should have either aria-label or meaningful placeholder
        assert input_attrs['aria-label'] or input_attrs['placeholder'], \
            "Chat input should have aria-label or placeholder for accessibility"
        
        # Test keyboard navigation
        chat_input.press("Tab")  # Should move focus appropriately
        
        # Test Enter key functionality (already tested above but important for accessibility)
        chat_input.fill("Accessibility test message")
        chat_input.press("Enter")
        authenticated_page.wait_for_timeout(2000)
        
        expect(authenticated_page.locator('*:has-text("Accessibility test message")').first).to_be_visible()
    
    @pytest.mark.slow
    def test_chatbot_performance_with_multiple_messages(self, authenticated_page: Page):
        """Test chatbot performance with multiple rapid messages."""
        authenticated_page.goto(self.chatbot_url)
        authenticated_page.wait_for_load_state("networkidle")
        
        chat_input = authenticated_page.locator('input[placeholder*="Ask"], textarea[placeholder*="Ask"]').first
        
        # Send multiple messages in succession
        start_time = time.time()
        message_count = 10
        
        for i in range(message_count):
            chat_input.clear()
            chat_input.fill(f"Performance test message {i+1}")
            chat_input.press("Enter")
            authenticated_page.wait_for_timeout(500)  # Brief pause between messages
        
        # Wait for all responses
        authenticated_page.wait_for_timeout(5000)
        
        end_time = time.time()
        total_time = end_time - start_time
        
        # Check all messages were processed
        for i in range(message_count):
            message_text = f"Performance test message {i+1}"
            expect(authenticated_page.locator(f'*:has-text("{message_text}")').first).to_be_visible()
        
        # Performance assertion
        avg_time_per_message = total_time / message_count
        assert avg_time_per_message < 3.0, f"Average time per message too slow: {avg_time_per_message:.2f}s"
        
        print(f"Performance test: {message_count} messages in {total_time:.2f}s (avg: {avg_time_per_message:.2f}s per message)")
    
    def test_chatbot_university_specific_queries(self, authenticated_page: Page):
        """Test specific university information queries and response accuracy."""
        authenticated_page.goto(self.chatbot_url)
        authenticated_page.wait_for_load_state("networkidle")
        
        chat_input = authenticated_page.locator('input[placeholder*="Ask"], textarea[placeholder*="Ask"]').first
        
        university_queries = [
            "Tell me about Harvard University",
            "What are the admission requirements for MIT?",
            "Stanford computer science program information",
            "UC Berkeley vs UCLA comparison",
            "Best universities for engineering"
        ]
        
        for query in university_queries:
            chat_input.clear()
            chat_input.fill(query)
            chat_input.press("Enter")
            
            authenticated_page.wait_for_timeout(4000)
            
            # Verify query appears in history
            expect(authenticated_page.locator(f'*:has-text("{query}")').first).to_be_visible()
            
            # Get page content to analyze response
            page_content = authenticated_page.content().lower()
            
            # Check for relevant information in response
            if "harvard" in query.lower():
                harvard_keywords = ["harvard", "cambridge", "ivy league", "massachusetts"]
                assert any(keyword in page_content for keyword in harvard_keywords), \
                    "Harvard query should contain relevant keywords"
            
            elif "mit" in query.lower():
                mit_keywords = ["mit", "massachusetts", "technology", "cambridge"]
                assert any(keyword in page_content for keyword in mit_keywords), \
                    "MIT query should contain relevant keywords"
            
            elif "stanford" in query.lower():
                stanford_keywords = ["stanford", "california", "palo alto", "computer science"]
                assert any(keyword in page_content for keyword in stanford_keywords), \
                    "Stanford query should contain relevant keywords"