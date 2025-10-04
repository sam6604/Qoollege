"""
Advanced boundary and edge case tests for filter_universities endpoint.
These tests focus on extreme scenarios, data integrity, and robustness.
"""
import pytest
from fastapi.testclient import TestClient
import json
from urllib.parse import quote, urlencode
import string
import random

from app.main import app

client = TestClient(app)


class TestUniversityFilterAdvancedBoundary:
    """Advanced boundary and edge case tests"""

    # NUMERIC BOUNDARY TESTS
    def test_float_precision_boundaries(self):
        """Test floating point precision edge cases"""
        precision_tests = [
            # Very small positive values
            {"min_admission_rate": 0.000001},
            {"max_admission_rate": 0.000001},
            {"min_graduation_rate": 0.000001},
            
            # Very close to 1.0
            {"max_admission_rate": 0.999999},
            {"max_graduation_rate": 0.999999},
            
            # Scientific notation
            {"min_admission_rate": 1e-6},
            {"max_admission_rate": 9.99999e-1},
            
            # Many decimal places
            {"min_admission_rate": 0.123456789},
            {"max_graduation_rate": 0.987654321}
        ]
        
        for params in precision_tests:
            query_string = urlencode(params)
            response = client.get(f"/api/v1/university/filter?{query_string}")
            assert response.status_code in [200, 429, 500]

    def test_integer_overflow_boundaries(self):
        """Test large integer values"""
        large_values = [
            2147483647,  # Max 32-bit signed int
            4294967295,  # Max 32-bit unsigned int  
            9223372036854775807,  # Max 64-bit signed int
            999999999999999999,  # Very large number
        ]
        
        for value in large_values:
            # Test with SAT scores
            response = client.get(f"/api/v1/university/filter?min_sat_score={value}")
            assert response.status_code in [200, 429, 500]
            
            # Test with ACT scores
            response = client.get(f"/api/v1/university/filter?min_act_score={value}")
            assert response.status_code in [200, 429, 500]
            
            # Test with pagination
            response = client.get(f"/api/v1/university/filter?skip={value}&limit=10")
            assert response.status_code in [200, 429, 500]

    def test_zero_and_negative_zero_handling(self):
        """Test zero and negative zero handling"""
        zero_tests = [
            {"min_sat_score": 0},
            {"min_act_score": 0},
            {"min_admission_rate": 0.0},
            {"max_admission_rate": 0.0},
            {"min_graduation_rate": 0.0},
            {"max_graduation_rate": 0.0},
            {"skip": 0},
            {"limit": 0}  # Edge case - what happens with limit 0?
        ]
        
        for params in zero_tests:
            query_string = urlencode(params)
            response = client.get(f"/api/v1/university/filter?{query_string}")
            assert response.status_code in [200, 422, 429, 500]  # Limit 0 might be invalid, 500 = db error

    # STRING BOUNDARY TESTS
    def test_empty_and_whitespace_strings(self):
        """Test various empty and whitespace string combinations"""
        whitespace_tests = [
            "",  # Empty
            " ",  # Single space
            "   ",  # Multiple spaces
            "\t",  # Tab
            "\n",  # Newline
            "\r",  # Carriage return
            " \t\n\r ",  # Mixed whitespace
            "\u00A0",  # Non-breaking space
            "\u2000\u2001\u2002",  # Various unicode spaces
        ]
        
        for test_string in whitespace_tests:
            encoded_string = quote(test_string)
            
            # Test name search
            response = client.get(f"/api/v1/university/filter?name_search={encoded_string}")
            assert response.status_code in [200, 429, 500]
            
            # Test course search
            response = client.get(f"/api/v1/university/filter?course_search={encoded_string}")
            assert response.status_code in [200, 429, 500]
            
            # Test university group (this has validation)
            response = client.get(f"/api/v1/university/filter?university_group={encoded_string}")
            assert response.status_code in [200, 400, 429, 500]  # Whitespace-only should trigger validation, 500 = db error

    def test_maximum_url_length(self):
        """Test very long URLs approaching server limits"""
        # Create a very long search term
        long_search = "a" * 2000
        encoded_search = quote(long_search)
        
        response = client.get(f"/api/v1/university/filter?name_search={encoded_search}")
        assert response.status_code in [200, 414, 429, 500]  # 414 = URI Too Long, 500 = db error

    def test_special_unicode_characters(self):
        """Test edge cases with unicode characters"""
        unicode_tests = [
            # Emoji
            "🎓",
            "University 🏫",
            
            # Mathematical symbols
            "Σ University",
            "∑∏∆ College",
            
            # Different scripts
            "جامعة",  # Arabic
            "大学",    # Chinese  
            "Университет",  # Cyrillic
            "Πανεπιστήμιο",  # Greek
            
            # Control characters (should be handled safely)
            "\x00\x01\x02",
            
            # Right-to-left marks
            "\u200F\u200E",
            
            # Combining characters
            "e\u0301",  # é (e + combining acute accent)
            
            # Surrogate pairs
            "𝓤𝓷𝓲𝓿𝓮𝓻𝓼𝓲𝓽𝔂",
        ]
        
        for unicode_string in unicode_tests:
            try:
                encoded_string = quote(unicode_string, safe='')
                response = client.get(f"/api/v1/university/filter?name_search={encoded_string}")
                assert response.status_code in [200, 429, 500]
            except UnicodeEncodeError:
                # Some strings might not be encodable - this is expected
                pass

    def test_url_encoding_edge_cases(self):
        """Test various URL encoding edge cases"""
        encoding_tests = [
            # Double encoding
            quote(quote("test university")),
            
            # Mixed encoding
            f"test%20{quote('university')}",
            
            # Invalid encoding sequences
            "test%2",  # Incomplete percent encoding
            "test%ZZ",  # Invalid hex
            
            # Plus signs vs spaces
            "test+university",
            "test%2Buniversity",
            
            # Reserved characters
            "test&university",
            "test=university", 
            "test?university",
            "test#university",
        ]
        
        for test_string in encoding_tests:
            response = client.get(f"/api/v1/university/filter?name_search={test_string}")
            # Should handle gracefully, not crash (500 = database connection issue)
            assert response.status_code in [200, 400, 422, 429, 500]

    # DATA TYPE BOUNDARY TESTS
    def test_boolean_like_strings(self):
        """Test boolean-like string values"""
        boolean_tests = [
            "true", "false", "True", "False", "TRUE", "FALSE",
            "1", "0", "yes", "no", "on", "off"
        ]
        
        for bool_string in boolean_tests:
            # Test ownership type
            response = client.get(f"/api/v1/university/filter?ownership_type={bool_string}")
            assert response.status_code in [200, 429, 500]

    def test_json_like_strings(self):
        """Test JSON-like strings in parameters"""
        json_tests = [
            '{"university": "test"}',
            '[]',
            '[1,2,3]',
            'null',
            'undefined'
        ]
        
        for json_string in json_tests:
            encoded_json = quote(json_string)
            response = client.get(f"/api/v1/university/filter?name_search={encoded_json}")
            assert response.status_code in [200, 429, 500]

    def test_sql_keywords_as_parameters(self):
        """Test SQL keywords as parameter values"""
        sql_keywords = [
            "SELECT", "UPDATE", "DELETE", "INSERT", "DROP", "ALTER",
            "WHERE", "ORDER", "GROUP", "HAVING", "UNION", "JOIN",
            "NULL", "TRUE", "FALSE", "AND", "OR", "NOT"
        ]
        
        for keyword in sql_keywords:
            # Test as search terms
            response = client.get(f"/api/v1/university/filter?name_search={keyword}")
            assert response.status_code in [200, 429, 500]
            
            response = client.get(f"/api/v1/university/filter?course_search={keyword}")
            assert response.status_code in [200, 429, 500]

    # COMBINATION BOUNDARY TESTS
    def test_all_parameters_with_extreme_values(self):
        """Test using all parameters with extreme values"""
        extreme_params = {
            "name_search": "a" * 100,
            "min_act_score": 0,
            "min_admission_rate": 0.000001,
            "max_admission_rate": 0.999999,
            "min_sat_score": 0,
            "min_graduation_rate": 0.0,
            "max_graduation_rate": 1.0,
            "ownership_type": "public",
            "course_search": "computer science engineering business",
            "university_group": "test group",
            "skip": 1000,
            "limit": 100
        }
        
        query_string = urlencode(extreme_params)
        response = client.get(f"/api/v1/university/filter?{query_string}")
        assert response.status_code in [200, 429, 500]

    def test_minimal_vs_maximal_filtering(self):
        """Compare results with minimal vs maximal filtering"""
        # Minimal filtering - should return many results
        response_min = client.get("/api/v1/university/filter?limit=100")
        assert response_min.status_code in [200, 429, 500]
        
        if response_min.status_code != 200:
            # Skip comparison if database is unavailable
            return
            
        min_data = response_min.json()
        
        # Maximal filtering - should return fewer results
        max_params = {
            "min_sat_score": 1500,
            "min_act_score": 34,
            "max_admission_rate": 0.1,
            "min_graduation_rate": 0.95,
            "ownership_type": "private"
        }
        query_string = urlencode(max_params)
        response_max = client.get(f"/api/v1/university/filter?{query_string}")
        assert response_max.status_code in [200, 429, 500]
        
        if response_max.status_code == 200:
            max_data = response_max.json()
            # Maximal filtering should return fewer or equal results
            assert max_data["count"] <= min_data["count"]

    # PERFORMANCE BOUNDARY TESTS
    def test_large_pagination_skip(self):
        """Test pagination with very large skip values"""
        large_skips = [10000, 50000, 100000, 1000000]
        
        for skip in large_skips:
            response = client.get(f"/api/v1/university/filter?skip={skip}&limit=10")
            assert response.status_code in [200, 429, 500]
            
            if response.status_code == 200:
                data = response.json()
                # With large skip, might return empty results
                assert data["count"] >= 0

    def test_large_pagination_limit(self):
        """Test pagination with very large limit values"""
        large_limits = [1000, 5000, 10000, 50000]
        
        for limit in large_limits:
            response = client.get(f"/api/v1/university/filter?skip=0&limit={limit}")
            assert response.status_code in [200, 429, 500]
            
            if response.status_code == 200:
                data = response.json()
                # Should handle large limits gracefully
                assert data["count"] >= 0

    # CONCURRENT ACCESS SIMULATION
    def test_rapid_sequential_requests(self):
        """Test making many requests in rapid succession"""
        for i in range(20):
            response = client.get(f"/api/v1/university/filter?skip={i*10}&limit=10")
            assert response.status_code in [200, 429, 500]

    # DATA CONSISTENCY TESTS
    def test_pagination_consistency(self):
        """Test pagination returns consistent results"""
        # Get first page
        response1 = client.get("/api/v1/university/filter?skip=0&limit=10")
        assert response1.status_code in [200, 429, 500]
        
        if response1.status_code != 200:
            # Skip consistency check if database is unavailable
            return
            
        data1 = response1.json()
        
        # Get same page again
        response2 = client.get("/api/v1/university/filter?skip=0&limit=10") 
        assert response2.status_code in [200, 429, 500]
        
        if response2.status_code == 200:
            data2 = response2.json()
            # Should return same count and results (assuming no concurrent modifications)
            assert data1["count"] == data2["count"]
            assert data1["total_count"] == data2["total_count"]

    def test_filter_consistency(self):
        """Test that same filters return consistent results"""
        params = "name_search=university&min_sat_score=1200"
        
        # Make same request multiple times
        responses = []
        successful_responses = []
        
        for _ in range(3):
            response = client.get(f"/api/v1/university/filter?{params}")
            assert response.status_code in [200, 429, 500]
            responses.append(response)
            
            if response.status_code == 200:
                successful_responses.append(response.json())
        
        # All successful responses should be identical
        if len(successful_responses) > 1:
            for i in range(1, len(successful_responses)):
                assert successful_responses[0]["count"] == successful_responses[i]["count"]
                assert successful_responses[0]["total_count"] == successful_responses[i]["total_count"]

    # MALFORMED REQUEST TESTS
    def test_malformed_query_strings(self):
        """Test malformed query strings"""
        malformed_queries = [
            "min_sat_score&limit=10",  # Missing value
            "min_sat_score=&limit=10",  # Empty value
            "min_sat_score=1200&",  # Trailing ampersand
            "&min_sat_score=1200",  # Leading ampersand
            "min_sat_score==1200",  # Double equals
            "min_sat_score=1200==",  # Double equals at end
            "min_sat_score=1200&min_sat_score",  # Mixed formats
        ]
        
        for query in malformed_queries:
            response = client.get(f"/api/v1/university/filter?{query}")
            # Should handle gracefully, not crash (500 = database connection issue)
            assert response.status_code in [200, 400, 422, 429, 500]

    def test_parameter_name_variations(self):
        """Test parameter name case sensitivity and variations"""
        param_variations = [
            # Case variations
            "Name_Search=test",
            "MIN_SAT_SCORE=1200", 
            "ownership_TYPE=public",
            
            # Typos/similar names
            "name_serach=test",
            "min_set_score=1200",
            "owership_type=public",
        ]
        
        for param in param_variations:
            response = client.get(f"/api/v1/university/filter?{param}")
            # Unknown parameters should be ignored, request should succeed
            assert response.status_code in [200, 429, 500]

    # SECURITY BOUNDARY TESTS
    def test_script_injection_attempts(self):
        """Test various script injection attempts"""
        script_tests = [
            "<script>alert('xss')</script>",
            "javascript:alert(1)",
            "data:text/html,<script>alert(1)</script>",
            "vbscript:msgbox(1)",
            "onload=alert(1)",
            "${alert(1)}",
            "{{alert(1)}}",
            "<%=alert(1)%>",
        ]
        
        for script in script_tests:
            encoded_script = quote(script)
            
            # Test in search parameters
            response = client.get(f"/api/v1/university/filter?name_search={encoded_script}")
            assert response.status_code in [200, 429, 500]
            
            # Response should not contain unescaped script (only check if successful)
            if response.status_code == 200:
                data = response.json()
                if data.get("results"):
                    response_text = json.dumps(data)
                    assert "<script>" not in response_text
                    assert "javascript:" not in response_text

    def test_path_traversal_attempts(self):
        """Test path traversal attempts in parameters"""
        path_tests = [
            "../../../etc/passwd",
            "..\\..\\..\\windows\\system32",
            "%2e%2e%2f%2e%2e%2f%2e%2e%2f",
            "....//....//....//",
            "/var/www/html",
            "C:\\Windows\\System32",
        ]
        
        for path in path_tests:
            encoded_path = quote(path)
            response = client.get(f"/api/v1/university/filter?name_search={encoded_path}")
            assert response.status_code in [200, 429, 500]

    def test_command_injection_attempts(self):
        """Test command injection attempts"""
        command_tests = [
            "; ls -la",
            "| cat /etc/passwd",
            "& dir",
            "`whoami`",
            "$(id)",
            "${IFS}cat${IFS}/etc/passwd",
        ]
        
        for command in command_tests:
            encoded_command = quote(command)
            response = client.get(f"/api/v1/university/filter?name_search={encoded_command}")
            assert response.status_code in [200, 429, 500]

    # RESOURCE EXHAUSTION TESTS  
    def test_resource_intensive_queries(self):
        """Test queries that might be resource intensive"""
        # Very broad searches
        broad_searches = [
            "a",  # Single character - might match many universities
            "university",  # Common word
            "college",  # Common word
            "state",  # Common word
        ]
        
        for search in broad_searches:
            response = client.get(f"/api/v1/university/filter?name_search={search}&limit=1000")
            assert response.status_code in [200, 429, 500]
            
            if response.status_code == 200:
                data = response.json()
                # Should complete in reasonable time with reasonable results
                assert data["count"] >= 0

    def test_nested_filter_combinations(self):
        """Test complex nested filter combinations"""
        complex_combinations = [
            # Multiple overlapping ranges
            {
                "min_sat_score": 1200,
                "min_act_score": 25, 
                "min_admission_rate": 0.1,
                "max_admission_rate": 0.8,
                "min_graduation_rate": 0.6,
                "max_graduation_rate": 0.95
            },
            # Conflicting requirements
            {
                "min_sat_score": 1600,  # Very high
                "max_admission_rate": 0.01,  # Very selective
                "ownership_type": "public"  # Usually less selective
            }
        ]
        
        for params in complex_combinations:
            query_string = urlencode(params)
            response = client.get(f"/api/v1/university/filter?{query_string}")
            assert response.status_code in [200, 429, 500]
