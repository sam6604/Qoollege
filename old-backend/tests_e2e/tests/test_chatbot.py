"""
Chatbot (Ollie) functionality test suite.
"""
import pytest
from playwright.sync_api import Page, expect
from utils.auth_helper import AuthHelper
import time

@pytest.mark.regression
class TestChatbot:
    """Test suite for Ollie chatbot functionality."""
    
    @pytest.mark.smoke
    def test_access_chatbot_page(self, authenticated_page: Page):
        """Test accessing the chatbot page."""
        # Navigate to chatbot
        authenticated_page.goto(f"{authenticated_page.url.split('/')[0]}//{authenticated_page.url.split('/')[2]}/chatbot")
        authenticated_page.wait_for_load_state("networkidle")
        
        # Assert chatbot page is loaded
        assert "/chatbot" in authenticated_page.url
        
        # Check for chat interface elements
        chat_input = authenticated_page.locator('textarea[placeholder*="Ask me about universities"], input[placeholder*="Ask"]')
        expect(chat_input).to_be_visible()
    
    @pytest.mark.smoke
    def test_send_message_to_chatbot(self, authenticated_page: Page):
        """Test sending a message to the chatbot and receiving a response."""
        # Navigate to chatbot
        authenticated_page.goto(f"{authenticated_page.url.split('/')[0]}//{authenticated_page.url.split('/')[2]}/chatbot")
        authenticated_page.wait_for_load_state("networkidle")
        
        # Find and fill chat input
        chat_input = authenticated_page.locator('textarea[placeholder*="Ask me about universities"], input[placeholder*="Ask"]')
        test_message = "Hello, can you help me find universities?"
        
        chat_input.fill(test_message)
        chat_input.press("Enter")
        
        # Wait for response
        authenticated_page.wait_for_timeout(3000)
        
        # Check that the message was sent
        user_message = authenticated_page.locator(f'p:has-text("{test_message}")')
        expect(user_message).to_be_visible()
        
        # Check for bot response
        bot_response = authenticated_page.locator('img[alt="Ollie"]').locator('..').locator('p').first
        expect(bot_response).to_be_visible()
    
    def test_chatbot_university_recommendation(self, authenticated_page: Page):
        """Test asking chatbot for university recommendations."""
        # Navigate to chatbot
        authenticated_page.goto(f"{authenticated_page.url.split('/')[0]}//{authenticated_page.url.split('/')[2]}/chatbot")
        authenticated_page.wait_for_load_state("networkidle")
        
        # Ask for recommendations
        chat_input = authenticated_page.locator('textarea[placeholder*="Ask me about universities"], input[placeholder*="Ask"]')
        chat_input.fill("Can you recommend universities for computer science?")
        chat_input.press("Enter")
        
        # Wait for response
        authenticated_page.wait_for_timeout(5000)
        
        # Check for recommendation cards or text
        response_area = authenticated_page.locator('div:has(img[alt="Ollie"])').last
        expect(response_area).to_contain_text_regex("university|college|recommend", "i")
    
    def test_chatbot_conversation_history(self, authenticated_page: Page):
        """Test that chatbot maintains conversation history."""
        # Navigate to chatbot
        authenticated_page.goto(f"{authenticated_page.url.split('/')[0]}//{authenticated_page.url.split('/')[2]}/chatbot")
        authenticated_page.wait_for_load_state("networkidle")
        
        chat_input = authenticated_page.locator('textarea[placeholder*="Ask me about universities"], input[placeholder*="Ask"]')
        
        # Send first message
        first_message = "What information can you provide?"
        chat_input.fill(first_message)
        chat_input.press("Enter")
        authenticated_page.wait_for_timeout(3000)
        
        # Send second message
        second_message = "Tell me about Harvard"
        chat_input.fill(second_message)
        chat_input.press("Enter")
        authenticated_page.wait_for_timeout(3000)
        
        # Verify both messages are visible in history
        expect(authenticated_page.locator(f'p:has-text("{first_message}")')).to_be_visible()
        expect(authenticated_page.locator(f'p:has-text("{second_message}")')).to_be_visible()
        
        # Verify there are at least 2 bot responses
        bot_responses = authenticated_page.locator('img[alt="Ollie"]')
        expect(bot_responses).to_have_count_greater_than(1)
    
    def test_chatbot_input_validation(self, authenticated_page: Page):
        """Test chatbot input validation for empty messages."""
        # Navigate to chatbot
        authenticated_page.goto(f"{authenticated_page.url.split('/')[0]}//{authenticated_page.url.split('/')[2]}/chatbot")
        authenticated_page.wait_for_load_state("networkidle")
        
        chat_input = authenticated_page.locator('textarea[placeholder*="Ask me about universities"], input[placeholder*="Ask"]')
        
        # Try to send empty message
        chat_input.fill("")
        chat_input.press("Enter")
        
        # Verify no new message is added (count should remain same)
        initial_message_count = authenticated_page.locator('p').count()
        authenticated_page.wait_for_timeout(1000)
        final_message_count = authenticated_page.locator('p').count()
        
        assert initial_message_count == final_message_count
    
    @pytest.mark.slow
    def test_chatbot_response_time(self, authenticated_page: Page):
        """Test that chatbot responds within acceptable time."""
        # Navigate to chatbot
        authenticated_page.goto(f"{authenticated_page.url.split('/')[0]}//{authenticated_page.url.split('/')[2]}/chatbot")
        authenticated_page.wait_for_load_state("networkidle")
        
        chat_input = authenticated_page.locator('textarea[placeholder*="Ask me about universities"], input[placeholder*="Ask"]')
        
        # Send message and measure response time
        start_time = time.time()
        chat_input.fill("What are the top universities in California?")
        chat_input.press("Enter")
        
        # Wait for bot response to appear
        bot_response = authenticated_page.locator('img[alt="Ollie"]').last.locator('..').locator('p')
        bot_response.wait_for(state="visible", timeout=10000)
        
        response_time = time.time() - start_time
        
        # Assert response time is within acceptable range (10 seconds)
        assert response_time < 10, f"Chatbot took {response_time:.2f} seconds to respond"
    
    def test_chatbot_university_details_request(self, authenticated_page: Page):
        """Test requesting specific university details from chatbot."""
        # Navigate to chatbot
        authenticated_page.goto(f"{authenticated_page.url.split('/')[0]}//{authenticated_page.url.split('/')[2]}/chatbot")
        authenticated_page.wait_for_load_state("networkidle")
        
        chat_input = authenticated_page.locator('textarea[placeholder*="Ask me about universities"], input[placeholder*="Ask"]')
        
        # Ask about specific university
        chat_input.fill("Tell me about MIT acceptance rate and programs")
        chat_input.press("Enter")
        
        # Wait for response
        authenticated_page.wait_for_timeout(5000)
        
        # Check response contains relevant information
        response_area = authenticated_page.locator('div:has(img[alt="Ollie"])').last
        response_text = response_area.text_content()
        
        # Verify response mentions MIT or relevant keywords
        assert any(keyword in response_text.lower() for keyword in ["mit", "massachusetts", "technology", "acceptance", "program"])
    
    def test_chatbot_scroll_behavior(self, authenticated_page: Page):
        """Test that chat scrolls to latest message automatically."""
        # Navigate to chatbot
        authenticated_page.goto(f"{authenticated_page.url.split('/')[0]}//{authenticated_page.url.split('/')[2]}/chatbot")
        authenticated_page.wait_for_load_state("networkidle")
        
        chat_input = authenticated_page.locator('textarea[placeholder*="Ask me about universities"], input[placeholder*="Ask"]')
        
        # Send multiple messages to create scroll
        for i in range(5):
            chat_input.fill(f"Test message {i+1}")
            chat_input.press("Enter")
            authenticated_page.wait_for_timeout(2000)
        
        # Check that the latest message is in viewport
        latest_message = authenticated_page.locator('p:has-text("Test message 5")')
        expect(latest_message).to_be_in_viewport()
    
    def test_chatbot_special_characters_handling(self, authenticated_page: Page):
        """Test chatbot handles special characters properly."""
        # Navigate to chatbot
        authenticated_page.goto(f"{authenticated_page.url.split('/')[0]}//{authenticated_page.url.split('/')[2]}/chatbot")
        authenticated_page.wait_for_load_state("networkidle")
        
        chat_input = authenticated_page.locator('textarea[placeholder*="Ask me about universities"], input[placeholder*="Ask"]')
        
        # Send message with special characters
        special_message = "What about universities with 90%+ acceptance rate & < $10,000 tuition?"
        chat_input.fill(special_message)
        chat_input.press("Enter")
        
        # Wait for response
        authenticated_page.wait_for_timeout(3000)
        
        # Verify message was sent correctly
        user_message = authenticated_page.locator('p').filter(has_text=special_message)
        expect(user_message).to_be_visible()
        
        # Verify bot responded
        bot_responses = authenticated_page.locator('img[alt="Ollie"]')
        expect(bot_responses).to_have_count_greater_than(0)