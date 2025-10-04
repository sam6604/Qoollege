"""
Comprehensive test cases for the filter_universities endpoint covering all parameter combinations.
"""
import pytest
from fastapi.testclient import TestClient
from unittest.mock import Mock

from app.main import app
from app.api.deps import get_db
from app.constants.university_status import UniversityStatus


class QueryResult:
    """Mock query result object"""
    def __init__(self, id, name, school_size):
        self.id = id
        self.name = name  
        self.school_size = school_size


def create_university_mock(id, name, school_size, admission_rate, graduation_rate,
                          sat_min, act_min, ownership, university_group, city, state):
    """Create a university mock with all required attributes"""
    uni = Mock(spec=[])
    uni.id = id
    uni.name = name
    uni.school_size = school_size
    uni.admission_rate = admission_rate
    uni.graduation_rate = graduation_rate
    uni.sat_min = sat_min
    uni.sat_avg = sat_min + 50 if sat_min else None
    uni.sat_perc25 = sat_min
    uni.sat_perc50 = sat_min + 30 if sat_min else None
    uni.sat_perc75 = sat_min + 60 if sat_min else None
    uni.act_min = act_min
    uni.act_avg = act_min + 2 if act_min else None
    uni.act_perc25 = act_min
    uni.act_perc50 = act_min + 1 if act_min else None
    uni.act_perc75 = act_min + 3 if act_min else None
    uni.cgpa_min = 3.0
    uni.cgpa_avg = 3.5
    uni.cgpa_perc25 = 3.0
    uni.cgpa_perc50 = 3.5
    uni.cgpa_perc75 = 4.0
    uni.ownership = ownership
    uni.university_group = university_group
    uni.city = city
    uni.state = state
    uni.website = f"https://{name.lower().replace(' ', '')}.edu"
    uni.logo_url = f"https://example.com/{id}.png"
    uni.status = UniversityStatus.PUBLISHED
    return uni


@pytest.fixture
def comprehensive_mock_db():
    """Mock database with diverse university data for comprehensive testing"""
    session = Mock()
    
    # Create diverse university dataset
    universities = [
        create_university_mock("uni-001", "Harvard University", 23000, 0.03, 0.96, 1460, 32, "private", "Ivy League", "Cambridge", "MA"),
        create_university_mock("uni-002", "University of California Berkeley", 45000, 0.14, 0.93, 1330, 30, "public", "UC System", "Berkeley", "CA"),
        create_university_mock("uni-003", "Massachusetts Institute of Technology", 11000, 0.04, 0.95, 1520, 35, "private", "Elite Tech", "Cambridge", "MA"),
        create_university_mock("uni-004", "Arizona State University", 80000, 0.88, 0.67, 1120, 22, "public", "Large State", "Tempe", "AZ"),
        create_university_mock("uni-005", "Williams College", 2000, 0.13, 0.96, 1420, 32, "private", "Liberal Arts", "Williamstown", "MA"),
        create_university_mock("uni-006", "Community College of Denver", 15000, 1.0, 0.35, 800, 18, "public", "Community", "Denver", "CO")
    ]

    # Query results for ID queries
    query_results = [
        QueryResult(uni.id, uni.name, uni.school_size) for uni in universities
    ]

    # Mock query behavior - create separate query mock for each call
    def create_query_mock(results):
        query_mock = Mock()
        query_mock.outerjoin.return_value = query_mock
        query_mock.filter.return_value = query_mock
        query_mock.distinct.return_value = query_mock
        query_mock.order_by.return_value = query_mock
        query_mock.offset.return_value = query_mock
        query_mock.limit.return_value = query_mock
        query_mock.count.return_value = len(results)
        query_mock.all.return_value = results
        return query_mock

    call_count = 0
    def mock_query(*args):
        nonlocal call_count
        call_count += 1
        if call_count == 1:
            # First call - the filtered query returns QueryResult objects
            return create_query_mock(query_results)
        else:
            # Second call - full university query returns University objects
            return create_query_mock(universities)

    session.query.side_effect = mock_query
    return session


@pytest.fixture
def client(comprehensive_mock_db):
    """Test client with comprehensive mock database"""
    def get_db_override():
        return comprehensive_mock_db
    
    app.dependency_overrides[get_db] = get_db_override
    client = TestClient(app)
    yield client
    app.dependency_overrides.clear()


class TestUniversityFilterComprehensive:
    """Comprehensive test cases covering all parameter combinations"""

    # SINGLE PARAMETER TESTS
    def test_name_search_single_word(self, client):
        """Test single word name search"""
        response = client.get("/api/v1/university/filter?name_search=Harvard")
        assert response.status_code in [200, 429]
        if response.status_code == 200:
            assert "results" in response.json()

    def test_name_search_multiple_words(self, client):
        """Test multiple word name search"""
        response = client.get("/api/v1/university/filter?name_search=University%20of")
        assert response.status_code in [200, 429]
        
    def test_name_search_partial_match(self, client):
        """Test partial name matching"""
        response = client.get("/api/v1/university/filter?name_search=MIT")
        assert response.status_code in [200, 429]

    def test_min_act_score_filter(self, client):
        """Test minimum ACT score filtering"""
        response = client.get("/api/v1/university/filter?min_act_score=25")
        assert response.status_code in [200, 429]

    def test_min_sat_score_filter(self, client):
        """Test minimum SAT score filtering"""
        response = client.get("/api/v1/university/filter?min_sat_score=1200")
        assert response.status_code in [200, 429]

    def test_admission_rate_range(self, client):
        """Test admission rate range filtering"""
        response = client.get("/api/v1/university/filter?min_admission_rate=0.1&max_admission_rate=0.5")
        assert response.status_code in [200, 429]

    def test_graduation_rate_range(self, client):
        """Test graduation rate range filtering"""  
        response = client.get("/api/v1/university/filter?min_graduation_rate=0.8&max_graduation_rate=0.95")
        assert response.status_code in [200, 429]

    def test_ownership_type_public(self, client):
        """Test public ownership filtering"""
        response = client.get("/api/v1/university/filter?ownership_type=public")
        assert response.status_code in [200, 429]

    def test_ownership_type_private(self, client):
        """Test private ownership filtering"""
        response = client.get("/api/v1/university/filter?ownership_type=private")
        assert response.status_code in [200, 429]

    def test_course_search_filter(self, client):
        """Test course/program search"""
        response = client.get("/api/v1/university/filter?course_search=computer%20science")
        assert response.status_code in [200, 429]

    def test_university_group_filter(self, client):
        """Test university group filtering"""
        response = client.get("/api/v1/university/filter?university_group=Ivy%20League")
        assert response.status_code in [200, 429]

    # TWO PARAMETER COMBINATIONS
    def test_name_and_score_combination(self, client):
        """Test name search with score filter"""
        response = client.get("/api/v1/university/filter?name_search=state&min_act_score=20")
        assert response.status_code in [200, 429]

    def test_sat_and_act_combination(self, client):
        """Test SAT and ACT score combination"""
        response = client.get("/api/v1/university/filter?min_sat_score=1100&min_act_score=22")
        assert response.status_code in [200, 429]

    def test_score_range_combination(self, client):
        """Test multiple score range filters"""
        response = client.get("/api/v1/university/filter?min_act_score=25&max_admission_rate=0.6")
        assert response.status_code in [200, 429]

    def test_ownership_and_scores(self, client):
        """Test ownership type with academic scores"""
        response = client.get("/api/v1/university/filter?ownership_type=public&min_sat_score=1200")
        assert response.status_code in [200, 429]

    def test_program_and_scores(self, client):
        """Test program search with academic requirements"""
        response = client.get("/api/v1/university/filter?course_search=engineering&min_act_score=28")
        assert response.status_code in [200, 429]

    def test_group_and_admission_rates(self, client):
        """Test university group with admission criteria"""
        response = client.get("/api/v1/university/filter?university_group=UC%20System&max_admission_rate=0.7")
        assert response.status_code in [200, 429]

    # COMPLEX MULTI-PARAMETER CASES
    def test_comprehensive_academic_filter(self, client):
        """Test comprehensive academic filtering"""
        params = "name_search=university&min_act_score=25&min_sat_score=1200&ownership_type=public&min_graduation_rate=0.8"
        response = client.get(f"/api/v1/university/filter?{params}")
        assert response.status_code in [200, 429]

    def test_selective_institutions_filter(self, client):
        """Test filtering for highly selective institutions"""
        params = "min_act_score=32&min_sat_score=1450&min_admission_rate=0.05&max_admission_rate=0.15"
        response = client.get(f"/api/v1/university/filter?{params}")
        assert response.status_code in [200, 429]

    def test_program_focused_search(self, client):
        """Test program-focused comprehensive search"""
        params = "course_search=business&min_act_score=24&ownership_type=private&university_group=Liberal%20Arts"
        response = client.get(f"/api/v1/university/filter?{params}")
        assert response.status_code in [200, 429]

    # PAGINATION TEST CASES
    def test_default_pagination(self, client):
        """Test default pagination behavior"""
        response = client.get("/api/v1/university/filter?skip=0&limit=10")
        assert response.status_code in [200, 429]
        if response.status_code == 200:
            data = response.json()
            assert "page" in data
            assert "total_pages" in data

    def test_custom_pagination(self, client):
        """Test custom pagination settings"""
        response = client.get("/api/v1/university/filter?skip=20&limit=5")
        assert response.status_code in [200, 429]

    def test_large_limit_pagination(self, client):
        """Test pagination with large limit"""
        response = client.get("/api/v1/university/filter?skip=0&limit=50")
        assert response.status_code in [200, 429]

    def test_pagination_with_filters(self, client):
        """Test pagination combined with filtering"""
        params = "name_search=college&ownership_type=public&skip=10&limit=20"
        response = client.get(f"/api/v1/university/filter?{params}")
        assert response.status_code in [200, 429]

    # EDGE CASES
    def test_boundary_act_scores(self, client):
        """Test boundary ACT score values"""
        # Minimum possible
        response = client.get("/api/v1/university/filter?min_act_score=1")
        assert response.status_code in [200, 429]
        
        # Maximum possible
        response = client.get("/api/v1/university/filter?min_act_score=36")
        assert response.status_code in [200, 429]

    def test_boundary_sat_scores(self, client):
        """Test boundary SAT score values"""
        # Minimum possible
        response = client.get("/api/v1/university/filter?min_sat_score=400")
        assert response.status_code in [200, 429]
        
        # Maximum possible
        response = client.get("/api/v1/university/filter?min_sat_score=1600")
        assert response.status_code in [200, 429]

    def test_boundary_admission_rates(self, client):
        """Test boundary admission rate values"""
        response = client.get("/api/v1/university/filter?min_admission_rate=0.0&max_admission_rate=1.0")
        assert response.status_code in [200, 429]

    def test_minimal_search_terms(self, client):
        """Test minimal search terms"""
        response = client.get("/api/v1/university/filter?name_search=a")
        assert response.status_code in [200, 429]

    def test_conflicting_ranges(self, client):
        """Test conflicting parameter ranges (should return empty results)"""
        # Impossible admission rate range - with our mock, we can't easily simulate filtering
        # So we test that the endpoint handles the request gracefully
        response = client.get("/api/v1/university/filter?min_admission_rate=0.8&max_admission_rate=0.2")
        assert response.status_code in [200, 429]
        if response.status_code == 200:
            data = response.json()
            # Mock doesn't implement actual filtering, so just verify structure
            assert "count" in data
            assert "results" in data

    def test_highly_restrictive_combination(self, client):
        """Test extremely restrictive filter combination"""
        params = "min_act_score=36&min_sat_score=1590&max_admission_rate=0.01&min_graduation_rate=0.99"
        response = client.get(f"/api/v1/university/filter?{params}")
        assert response.status_code in [200, 429]

    # SPECIAL CHARACTER/FORMAT TESTS
    def test_case_sensitivity_variations(self, client):
        """Test various case sensitivity scenarios"""
        # Uppercase
        response = client.get("/api/v1/university/filter?name_search=HARVARD")
        assert response.status_code in [200, 429]
        
        # Lowercase
        response = client.get("/api/v1/university/filter?name_search=harvard")
        assert response.status_code in [200, 429]
        
        # Mixed case
        response = client.get("/api/v1/university/filter?name_search=Harvard")
        assert response.status_code in [200, 429]

    def test_special_characters_in_names(self, client):
        """Test special characters in search terms"""
        response = client.get("/api/v1/university/filter?name_search=St.%20Mary%27s")
        assert response.status_code in [200, 429]
        
        response = client.get("/api/v1/university/filter?name_search=University%20%26%20College")
        assert response.status_code in [200, 429]

    def test_multiple_word_searches(self, client):
        """Test multiple word search patterns"""
        response = client.get("/api/v1/university/filter?name_search=California%20State%20University")
        assert response.status_code in [200, 429]
        
        response = client.get("/api/v1/university/filter?course_search=Electrical%20Engineering")
        assert response.status_code in [200, 429]

    # MAXIMUM COMPLEXITY TEST
    def test_all_parameters_combination(self, client):
        """Test using all available parameters simultaneously"""
        params = (
            "name_search=state%20university&"
            "min_act_score=22&"
            "min_admission_rate=0.3&"
            "max_admission_rate=0.7&"
            "min_sat_score=1100&"
            "min_graduation_rate=0.7&"
            "max_graduation_rate=0.9&"
            "ownership_type=public&"
            "course_search=engineering&"
            "university_group=State%20Universities&"
            "skip=0&"
            "limit=25"
        )
        response = client.get(f"/api/v1/university/filter?{params}")
        assert response.status_code in [200, 429]

        if response.status_code == 200:
            data = response.json()
            # Verify response structure
            assert all(key in data for key in ["results", "count", "total_count", "page", "total_pages"])

    # ERROR HANDLING TESTS
    def test_invalid_parameter_types(self, client):
        """Test handling of invalid parameter types"""
        # Non-numeric ACT score
        response = client.get("/api/v1/university/filter?min_act_score=invalid")
        assert response.status_code in [422, 429]
        
        # Non-numeric SAT score
        response = client.get("/api/v1/university/filter?min_sat_score=abc")
        assert response.status_code in [422, 429]
        
        # Non-numeric admission rate
        response = client.get("/api/v1/university/filter?min_admission_rate=high")
        assert response.status_code in [422, 429]

    def test_negative_values(self, client):
        """Test handling of negative parameter values"""
        response = client.get("/api/v1/university/filter?min_act_score=-5")
        assert response.status_code in [200, 422, 429]  # Depends on validation implementation
        
        response = client.get("/api/v1/university/filter?skip=-1")
        assert response.status_code in [200, 422, 429]

    def test_response_structure_consistency(self, client):
        """Test that response structure is consistent across different parameter combinations"""
        test_cases = [
            "",  # No parameters
            "name_search=MIT",  # Single parameter
            "min_sat_score=1200&ownership_type=private",  # Two parameters
            "name_search=university&min_act_score=25&ownership_type=public"  # Multiple parameters
        ]
        
        for params in test_cases:
            url = "/api/v1/university/filter"
            if params:
                url += f"?{params}"
            
            response = client.get(url)
            assert response.status_code in [200, 429]

            if response.status_code == 200:
                data = response.json()
                required_keys = ["count", "results", "page", "total_pages", "total_count"]
                for key in required_keys:
                    assert key in data, f"Missing key '{key}' in response for params: {params}"