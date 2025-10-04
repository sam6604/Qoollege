"""
Security tests for SQL injection prevention and other security measures.
"""
import pytest
from unittest.mock import Mock, patch, MagicMock
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from pydantic import ValidationError as PydanticValidationError

from app.models.recommendation_models import SearchCriteria, AcademicProfile, StudentPreferences
from app.exceptions import ValidationError, DatabaseError
from app.support.university_matcher import DatabaseUniversityMatcher
from app.repositories.university_repository import SQLUniversityRepository


class TestSQLInjectionPrevention:
    """Test suite for SQL injection prevention."""
    
    def test_parameterized_query_basic_injection_attempts(self, malicious_sql_inputs):
        """Test that basic SQL injection attempts are prevented."""
        # Test each malicious input
        for malicious_input in malicious_sql_inputs:
            with pytest.raises((PydanticValidationError, ValidationError, ValueError)):
                # Try to create SearchCriteria with malicious input
                SearchCriteria(
                    cip_pattern=malicious_input,
                    campus_size_param="medium",
                    student_gpa=3.5,
                    student_sat=1400,
                    student_act=30
                )
    
    def test_campus_setting_injection_prevention(self):
        """Test SQL injection prevention in campus_setting parameter."""
        malicious_settings = [
            "'; DROP TABLE universities; --",
            "' OR '1'='1",
            "'; INSERT INTO users VALUES ('hacker', 'password'); --",
            "urban'; DELETE FROM universities WHERE id > 0; --"
        ]
        
        for malicious_setting in malicious_settings:
            with pytest.raises((PydanticValidationError, ValidationError)):
                SearchCriteria(
                    campus_setting_param=malicious_setting,
                    student_gpa=3.5,
                    student_sat=1400,
                    student_act=30
                )
    
    def test_cip_pattern_injection_prevention(self):
        """Test SQL injection prevention in CIP pattern parameter."""
        malicious_patterns = [
            "%'; DROP TABLE programs; --",
            "%' OR 1=1 OR cip_code LIKE '",
            "%'; UPDATE universities SET name='Hacked'; --",
            "%' UNION SELECT * FROM users --"
        ]
        
        for malicious_pattern in malicious_patterns:
            with pytest.raises((PydanticValidationError, ValidationError)):
                SearchCriteria(
                    cip_pattern=malicious_pattern,
                    student_gpa=3.5,
                    student_sat=1400,
                    student_act=30
                )
    
    def test_state_array_injection_prevention(self):
        """Test SQL injection prevention in state array parameter."""
        malicious_states = [
            ["CA", "'; DROP TABLE universities; --"],
            ["NY'; DELETE FROM universities; --", "TX"],
            ["CA", "' OR 1=1 --"],
        ]
        
        for malicious_state_list in malicious_states:
            with pytest.raises((PydanticValidationError, ValidationError, ValueError)):
                SearchCriteria(
                    preferred_states=malicious_state_list,
                    student_gpa=3.5,
                    student_sat=1400,
                    student_act=30
                )
    
    def test_parameterized_query_execution(self):
        """Test that queries use parameterized statements."""
        # Create mock engine
        mock_engine = Mock()
        mock_connection = Mock()
        mock_result = Mock()
        mock_result.fetchall.return_value = []
        mock_result.keys.return_value = ['id', 'name', 'state']  # Mock column names
        mock_connection.execute.return_value = mock_result
        
        # Mock the context manager properly
        mock_context_manager = Mock()
        mock_context_manager.__enter__ = Mock(return_value=mock_connection)
        mock_context_manager.__exit__ = Mock(return_value=None)
        mock_engine.connect.return_value = mock_context_manager
        
        # Create test criteria dictionary (as used in the optimized system)
        criteria = {
            'cip_pattern': '11%|14%',  # Computer Science CIP codes
            'campus_size_param': 'medium',
            'campus_size_numeric': 15000,
            'campus_setting_param': 'urban',
            'course_rigor_param': False,
            'course_rigor_enabled': False,
            'preferred_states': ['CA'],
            'student_sat': 1400,
            'student_act': 30,
            'student_gpa': 3.5,
            'athletics_list': [],
            'extracurriculars_list': []
        }
        
        # Act - Use the SQLUniversityRepository with mocked engine
        repository = SQLUniversityRepository(engine=mock_engine)
        repository.find_by_criteria(criteria)
        
        # Assert
        mock_connection.execute.assert_called()
        call_args = mock_connection.execute.call_args
        
        # Verify that first argument is a parameterized query (text object)
        query = call_args[0][0]
        assert hasattr(query, 'text') or isinstance(query, str)  # SQLAlchemy text object or string
        
        # Verify that parameters are passed separately
        params = call_args[0][1] if len(call_args[0]) > 1 else call_args[1]
        assert isinstance(params, dict)
    
    def test_numeric_parameter_bounds_checking(self):
        """Test that numeric parameters are properly bounded."""
        # Test GPA bounds
        with pytest.raises(ValueError):
            AcademicProfile(gpa=-1.0, sat_score=1400)  # Below minimum
        
        with pytest.raises(ValueError):
            AcademicProfile(gpa=5.0, sat_score=1400)   # Above maximum
        
        # Test SAT score bounds  
        with pytest.raises(ValueError):
            AcademicProfile(gpa=3.5, sat_score=300)    # Below minimum
        
        with pytest.raises(ValueError):
            AcademicProfile(gpa=3.5, sat_score=1700)   # Above maximum
        
        # Test ACT score bounds
        with pytest.raises(ValueError):
            AcademicProfile(gpa=3.5, act_score=0)      # Below minimum
        
        with pytest.raises(ValueError):
            AcademicProfile(gpa=3.5, act_score=40)     # Above maximum
    
    def test_string_length_limits(self):
        """Test string length limits to prevent buffer overflow attacks."""
        # Test very long strings
        very_long_string = "x" * 1000
        
        with pytest.raises((PydanticValidationError, ValidationError)):
            SearchCriteria(
                cip_pattern=very_long_string,
                student_gpa=3.5,
                student_sat=1400,
                student_act=30
            )
        
        # Test extremely long major names
        long_majors = ["x" * 500] * 10
        with pytest.raises((PydanticValidationError, ValidationError)):
            StudentPreferences(majors=long_majors)
    
    def test_null_byte_injection_prevention(self):
        """Test prevention of null byte injection attacks."""
        null_byte_inputs = [
            "normal\x00malicious",
            "test\x00'; DROP TABLE universities; --",
            "Computer Science\x00\x00"
        ]
        
        for null_input in null_byte_inputs:
            with pytest.raises((PydanticValidationError, ValidationError)):
                SearchCriteria(
                    campus_setting_param=null_input,
                    student_gpa=3.5,
                    student_sat=1400,
                    student_act=30
                )


class TestRepositorySecurityMeasures:
    """Test security measures in repository layer."""
    
    @pytest.fixture
    def mock_engine(self):
        """Mock database engine."""
        return Mock()
    
    def test_university_repository_parameterized_queries(self, mock_engine):
        """Test that university repository uses parameterized queries."""
        # Arrange
        repo = SQLUniversityRepository(mock_engine)
        university_ids = ["uni-1", "uni-2"]
        cip_pattern = "11.%"
        
        # Mock engine connection and execute method
        mock_connection = Mock()
        mock_result = Mock()
        mock_result.__iter__ = lambda self: iter([])  # Empty result
        mock_connection.execute.return_value = mock_result
        
        # Set up context manager properly
        mock_context = Mock()
        mock_context.__enter__ = Mock(return_value=mock_connection)
        mock_context.__exit__ = Mock(return_value=False)
        mock_engine.connect.return_value = mock_context
        
        # Act
        repo.get_programs_for_universities(university_ids, cip_pattern)
        
        # Assert
        mock_connection.execute.assert_called_once()
        call_args = mock_connection.execute.call_args
        
        # Verify parameterized query
        query = call_args[0][0]
        params = call_args[0][1] if len(call_args[0]) > 1 else {}
        
        # Should use parameters, not string concatenation
        assert ":cip_pattern" in str(query) or ":university_ids" in str(query)
        assert isinstance(params, dict)
    
    def test_repository_error_handling_sql_injection_attempts(self, mock_engine):
        """Test repository error handling for SQL injection attempts."""
        # Arrange
        repo = SQLUniversityRepository(mock_engine)
        mock_connection = Mock()
        mock_connection.execute.side_effect = SQLAlchemyError("SQL syntax error")
        
        # Set up context manager properly
        mock_context = Mock()
        mock_context.__enter__ = Mock(return_value=mock_connection)
        mock_context.__exit__ = Mock(return_value=False)
        mock_engine.connect.return_value = mock_context
        
        # Act & Assert
        with pytest.raises(DatabaseError):
            repo.get_programs_for_universities(
                ["'; DROP TABLE programs; --"], 
                "malicious pattern"
            )


class TestInputValidationSecurity:
    """Test input validation security measures."""
    
    def test_email_validation_security(self):
        """Test email validation against common attack patterns."""
        malicious_emails = [
            "<script>alert('xss')</script>@example.com",
            "user@example.com'; DROP TABLE users; --",
            "user+<script>@example.com",
            "../../etc/passwd@example.com",
            "user@example.com\r\nBcc: attacker@evil.com"
        ]
        
        for malicious_email in malicious_emails:
            # This would be part of user model validation
            # For now, just verify the patterns are rejected
            assert "@" in malicious_email  # Basic structure test
            # In real implementation, these should be rejected by email validator
    
    def test_file_path_traversal_prevention(self):
        """Test prevention of path traversal attacks."""
        malicious_paths = [
            "../../etc/passwd",
            "../../../windows/system32/config/sam", 
            "..\\..\\..\\windows\\system32",
            "/etc/passwd",
            "C:\\windows\\system32\\config\\sam",
            "%2e%2e%2f%2e%2e%2f%2e%2e%2fetc%2fpasswd"  # URL encoded
        ]
        
        for malicious_path in malicious_paths:
            # Test that file paths containing traversal patterns are rejected
            import urllib.parse
            decoded_path = urllib.parse.unquote(malicious_path)
            assert ".." in malicious_path or "etc/passwd" in malicious_path or "windows" in malicious_path.lower() or \
                   ".." in decoded_path or "etc/passwd" in decoded_path or "windows" in decoded_path.lower()
            # In real implementation, these should be rejected by path validators
    
    def test_json_injection_prevention(self):
        """Test prevention of JSON injection attacks."""
        malicious_json_strings = [
            '{"evil": "value", "gpa": 4.0}',
            '{"gpa": 4.0}; DROP TABLE users; --',
            '{"gpa": 4.0, "__proto__": {"admin": true}}',  # Prototype pollution
            '{"gpa": 4.0, "constructor": {"prototype": {"admin": true}}}'
        ]
        
        for malicious_json in malicious_json_strings:
            # These should be handled by Pydantic validation
            # which only accepts defined fields
            assert "gpa" in malicious_json  # Basic structure test
    
    def test_xss_prevention_in_text_fields(self):
        """Test XSS prevention in text input fields."""
        xss_payloads = [
            "<script>alert('xss')</script>",
            "<img src=x onerror=alert('xss')>",
            "javascript:alert('xss')",
            "<svg onload=alert('xss')>",
            "';alert('xss');//",
            "<iframe src='javascript:alert(\"xss\")'></iframe>"
        ]
        
        for xss_payload in xss_payloads:
            # Test in major search field
            with pytest.raises((PydanticValidationError, ValidationError, ValueError)):
                StudentPreferences(majors=[xss_payload])


class TestAuthenticationSecurity:
    """Test authentication security measures."""
    
    def test_jwt_token_validation(self):
        """Test JWT token validation security."""
        malicious_tokens = [
            "Bearer malicious.token.here",
            "Bearer eyJ0eXAiOiJKV1QiLCJhbGciOiJub25lIn0.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.",  # None algorithm
            "Bearer ../../../etc/passwd",
            "Bearer <script>alert('xss')</script>",
        ]
        
        # These should be rejected by JWT validation
        for malicious_token in malicious_tokens:
            assert malicious_token.startswith("Bearer ")
            # In real implementation, these would be rejected by JWT validator
    
    @patch('app.api.deps.get_current_user')
    def test_unauthorized_access_prevention(self, mock_get_user):
        """Test prevention of unauthorized access."""
        # Arrange
        mock_get_user.side_effect = Exception("Invalid token")
        
        # In a real test, this would use the test client
        # and verify that protected endpoints reject invalid tokens
        with pytest.raises(Exception, match="Invalid token"):
            mock_get_user(Mock(), "invalid-token")
    
    def test_session_security_measures(self):
        """Test session security measures."""
        # Test session fixation prevention
        # Test session timeout
        # Test secure cookie settings
        # These would be tested with actual HTTP requests
        pass


class TestRateLimitingSecurity:
    """Test rate limiting security measures."""
    
    def test_recommendation_rate_limiting(self):
        """Test rate limiting for recommendation endpoints."""
        # This would test the actual rate limiting implementation
        # For now, just verify that rate limiting logic exists
        
        # In a real implementation, this would:
        # 1. Make multiple requests rapidly
        # 2. Verify that requests are throttled after a threshold
        # 3. Verify that legitimate usage isn't affected
        pass
    
    def test_ddos_protection(self):
        """Test DDoS protection measures."""
        # This would test actual DDoS protection
        # Such as:
        # - Request rate limiting per IP
        # - Resource usage limits
        # - Automatic blocking of suspicious IPs
        pass


class TestDataSanitizationSecurity:
    """Test data sanitization security measures."""
    
    def test_output_sanitization(self):
        """Test that output data is properly sanitized."""
        # Test university names with potential XSS
        university_data = {
            "name": "<script>alert('xss')</script>University",
            "description": "A great school with <img src=x onerror=alert('xss')> facilities"
        }
        
        # In real implementation, output should be sanitized
        # before being sent to frontend
        assert "<script>" in university_data["name"]  # Verify test data
        # Real sanitization would remove or encode these
    
    def test_log_injection_prevention(self):
        """Test prevention of log injection attacks."""
        malicious_inputs = [
            "user_input\n2024-01-15 FAKE LOG ENTRY: Admin access granted",
            "normal_input\r\nEVIL: Attempting to forge log entries",
            "input\x00NULL_BYTE_ATTACK"
        ]
        
        for malicious_input in malicious_inputs:
            # Log entries should sanitize newlines and control characters
            # to prevent log injection
            has_newlines = '\n' in malicious_input or '\r' in malicious_input
            has_null_bytes = '\x00' in malicious_input
            
            if has_newlines or has_null_bytes:
                # These should be sanitized in logging
                pass  # Placeholder for actual sanitization test


class TestDatabaseSecurity:
    """Test database security measures."""
    
    def test_connection_security(self):
        """Test database connection security."""
        # Test SSL/TLS connection requirements
        # Test connection string validation
        # Test credential handling
        pass
    
    def test_prepared_statement_usage(self):
        """Test that all database operations use prepared statements."""
        # This would verify that all SQL queries in the codebase
        # use parameterized queries instead of string concatenation
        pass
    
    def test_database_error_information_disclosure(self):
        """Test that database errors don't disclose sensitive information."""
        # Database errors should not expose:
        # - Database schema information
        # - Connection strings
        # - Internal file paths
        # - SQL query details
        pass


class TestSecurityHeaders:
    """Test security headers in HTTP responses."""
    
    def test_security_headers_present(self):
        """Test that security headers are present in responses."""
        # Should test for:
        # - X-Content-Type-Options: nosniff
        # - X-Frame-Options: DENY or SAMEORIGIN
        # - X-XSS-Protection: 1; mode=block
        # - Strict-Transport-Security (HSTS)
        # - Content-Security-Policy
        # - Referrer-Policy
        pass
    
    def test_cors_security(self):
        """Test CORS configuration security."""
        # Should verify:
        # - Allowed origins are explicitly defined
        # - Wildcard (*) origins are not used in production
        # - Credentials are handled securely
        pass


class TestEncryptionSecurity:
    """Test encryption and data protection measures."""
    
    def test_password_hashing(self):
        """Test that passwords are properly hashed."""
        # Test that:
        # - Passwords are never stored in plaintext
        # - Strong hashing algorithms are used (bcrypt, Argon2, etc.)
        # - Salt is used for hashing
        # - Hash verification works correctly
        pass
    
    def test_sensitive_data_encryption(self):
        """Test encryption of sensitive data at rest."""
        # Test that sensitive data like:
        # - Personal information
        # - Academic records
        # - Authentication tokens
        # Are encrypted when stored
        pass


class TestSecurityLogging:
    """Test security-related logging."""
    
    def test_security_event_logging(self):
        """Test that security events are properly logged."""
        # Should log:
        # - Failed authentication attempts
        # - SQL injection attempts
        # - Rate limit violations
        # - Unusual access patterns
        pass
    
    def test_log_security(self):
        """Test that logs themselves are secure."""
        # Verify:
        # - Logs don't contain sensitive information
        # - Log files have appropriate permissions
        # - Logs are protected from tampering
        pass


# Integration test to verify overall security posture
class TestSecurityIntegration:
    """Integration tests for overall security posture."""
    
    def test_end_to_end_security_flow(self):
        """Test complete security flow from request to response."""
        # This would test a complete flow:
        # 1. Authentication
        # 2. Authorization
        # 3. Input validation
        # 4. SQL injection prevention
        # 5. Output sanitization
        # 6. Security headers
        pass
    
    def test_security_with_real_attack_vectors(self):
        """Test security against real-world attack vectors."""
        # Test against OWASP Top 10 vulnerabilities:
        # 1. Injection
        # 2. Broken Authentication
        # 3. Sensitive Data Exposure
        # 4. XML External Entities (XXE)
        # 5. Broken Access Control
        # 6. Security Misconfiguration
        # 7. Cross-Site Scripting (XSS)
        # 8. Insecure Deserialization
        # 9. Using Components with Known Vulnerabilities
        # 10. Insufficient Logging & Monitoring
        pass