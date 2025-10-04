"""
Test data fixtures for consistent test data management.
"""
import pytest
from typing import Dict, Any
from faker import Faker

fake = Faker()

@pytest.fixture
def test_users() -> Dict[str, Dict[str, Any]]:
    """Test user credentials and data."""
    return {
        "admin": {
            "email": "admin@example.com",
            "password": "admin123",
            "role": "admin",
            "expected_avatar": "SA"
        }
    }

@pytest.fixture
def fake_user_data():
    """Generate fake user data for negative testing."""
    return {
        "email": fake.email(),
        "password": fake.password(length=10),
        "name": fake.name(),
        "invalid_email": fake.word()  # Not a valid email
    }

@pytest.fixture
def university_search_data():
    """Test data for university searches."""
    return {
        "valid_searches": ["Harvard", "MIT", "Stanford", "UC"],
        "invalid_searches": ["XYZUniversityNotExist123"],
        "partial_searches": ["Har", "M"]
    }

@pytest.fixture
def filter_test_data():
    """Test data for university filters."""
    return {
        "sat_ranges": [
            {"min": 1200, "max": 1400},
            {"min": 1400, "max": 1600}
        ],
        "act_ranges": [
            {"min": 25, "max": 30},
            {"min": 30, "max": 36}
        ],
        "admission_rates": [
            {"min": 10, "max": 30},
            {"min": 50, "max": 80}
        ]
    }

@pytest.fixture
def chatbot_test_messages():
    """Test messages for chatbot testing."""
    return {
        "greetings": [
            "hello", 
            "hi", 
            "Hey there",
            "Good morning",
            "Hello Ollie",
            "Hi there!"
        ],
        "university_questions": [
            "What universities do you recommend?",
            "Tell me about Harvard",
            "Universities in California",
            "Best computer science programs",
            "Top engineering schools",
            "Ivy League universities",
            "Universities with good financial aid",
            "What are the requirements for MIT?",
            "Compare Stanford vs Berkeley",
            "Universities near me"
        ],
        "invalid_inputs": [
            "", 
            "   ", 
            "\t\n", 
            "asdfghjkl", 
            "123456",
            "!@#$%^&*()",
            "a" * 5000  # Very long string
        ],
        "special_chars": [
            "What about 90%+ acceptance?", 
            "Cost < $10,000?",
            "Universities with 3.5+ GPA requirement",
            "SAT scores 1400-1600 range",
            "What's the #1 university?",
            "Tuition & fees information",
            "Universities (ranked) by programs",
            "Tell me about UC's & CSU's"
        ],
        "complex_queries": [
            "Compare Harvard, MIT, and Stanford for computer science programs including admission rates and tuition costs",
            "What are the best universities in California for engineering with good financial aid options?",
            "I have a 3.8 GPA and 1450 SAT score, which universities should I consider for business programs?",
            "Tell me about universities that offer both undergraduate and graduate programs in artificial intelligence",
            "What are the differences between public and private universities for out-of-state students?"
        ],
        "follow_up_questions": [
            "Can you tell me more?",
            "What about the requirements?",
            "How much does it cost?",
            "What are my chances of getting in?",
            "Are there any scholarships available?",
            "What about campus life?",
            "Tell me about the professors",
            "What's the job placement rate?"
        ]
    }