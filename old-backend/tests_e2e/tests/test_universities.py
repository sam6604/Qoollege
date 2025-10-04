"""
Universities/Colleges exploration and search test suite.
"""
import pytest
from playwright.sync_api import Page, expect
from pages.universities_page import UniversitiesPage
from utils.auth_helper import AuthHelper

@pytest.mark.regression
class TestUniversitiesExploration:
    """Test suite for universities exploration and search functionality."""
    
    @pytest.mark.smoke
    def test_view_universities_list(self, authenticated_page: Page):
        """Test viewing the list of universities."""
        # Arrange
        unis_page = UniversitiesPage(authenticated_page)
        
        # Act
        unis_page.navigate()
        
        # Assert
        unis_page.verify_on_universities_page()
        assert unis_page.get_university_count() > 0
        
        # Verify essential elements are visible
        expect(unis_page.search_input).to_be_visible()
        expect(unis_page.filters_button).to_be_visible()
        expect(unis_page.pagination).to_be_visible()
    
    @pytest.mark.smoke
    def test_search_university_by_name(self, authenticated_page: Page):
        """Test searching for a university by name."""
        # Arrange
        unis_page = UniversitiesPage(authenticated_page)
        search_query = "Harvard"
        
        # Act
        unis_page.navigate()
        unis_page.search_universities(search_query)
        
        # Assert
        unis_page.verify_search_results(search_query)
        # Verify results are filtered
        count = unis_page.get_university_count()
        assert count >= 1, f"Expected at least 1 result for '{search_query}'"
    
    def test_filter_by_sat_score(self, authenticated_page: Page):
        """Test filtering universities by SAT score range."""
        # Arrange
        unis_page = UniversitiesPage(authenticated_page)
        min_sat = 1200
        max_sat = 1400
        
        # Act
        unis_page.navigate()
        initial_count = unis_page.get_university_count()
        unis_page.apply_sat_filter(min_sat, max_sat)
        
        # Assert
        filtered_count = unis_page.get_university_count()
        # Filtered results should be different (usually less)
        assert filtered_count <= initial_count
        unis_page.verify_filter_applied("SAT")
    
    def test_filter_by_act_score(self, authenticated_page: Page):
        """Test filtering universities by ACT score range."""
        # Arrange
        unis_page = UniversitiesPage(authenticated_page)
        min_act = 25
        max_act = 30
        
        # Act
        unis_page.navigate()
        initial_count = unis_page.get_university_count()
        unis_page.apply_act_filter(min_act, max_act)
        
        # Assert
        filtered_count = unis_page.get_university_count()
        assert filtered_count <= initial_count
        unis_page.verify_filter_applied("ACT")
    
    def test_filter_by_admission_rate(self, authenticated_page: Page):
        """Test filtering universities by admission rate."""
        # Arrange
        unis_page = UniversitiesPage(authenticated_page)
        min_rate = 20
        max_rate = 50
        
        # Act
        unis_page.navigate()
        initial_count = unis_page.get_university_count()
        unis_page.apply_admission_rate_filter(min_rate, max_rate)
        
        # Assert
        filtered_count = unis_page.get_university_count()
        assert filtered_count <= initial_count
        unis_page.verify_filter_applied("Admission")
    
    def test_pagination_navigation(self, authenticated_page: Page):
        """Test pagination navigation through university list."""
        # Arrange
        unis_page = UniversitiesPage(authenticated_page)
        
        # Act
        unis_page.navigate()
        
        # Get initial page universities
        page1_first_uni = unis_page.get_university_info(0)
        
        # Navigate to next page
        unis_page.go_to_next_page()
        
        # Get second page universities
        page2_first_uni = unis_page.get_university_info(0)
        
        # Assert - Universities should be different
        assert page1_first_uni["name"] != page2_first_uni["name"]
        
        # Navigate back
        unis_page.go_to_previous_page()
        
        # Verify we're back on first page
        current_first_uni = unis_page.get_university_info(0)
        assert current_first_uni["name"] == page1_first_uni["name"]
    
    def test_view_university_details(self, authenticated_page: Page):
        """Test viewing detailed information of a university."""
        # Arrange
        unis_page = UniversitiesPage(authenticated_page)
        
        # Act
        unis_page.navigate()
        
        # Get first university name
        first_uni = unis_page.get_university_info(0)
        uni_name = first_uni["name"]
        
        # Click on the university
        unis_page.click_university_card(uni_name)
        
        # Assert - Should navigate to university detail page
        assert "/universities/" in authenticated_page.url
        expect(authenticated_page.locator(f'h1:has-text("{uni_name}")')).to_be_visible()
    
    @pytest.mark.smoke
    def test_compare_universities(self, authenticated_page: Page):
        """Test comparing multiple universities."""
        # Arrange
        unis_page = UniversitiesPage(authenticated_page)
        
        # Act
        unis_page.navigate()
        
        # Get names of first 2 universities
        uni1 = unis_page.get_university_info(0)["name"]
        uni2 = unis_page.get_university_info(1)["name"]
        
        # Select universities for comparison
        unis_page.select_multiple_for_comparison([uni1, uni2])
        
        # Click compare button
        unis_page.click_compare_selected()
        
        # Assert - Comparison modal/view should open
        unis_page.verify_comparison_modal_open()
        
        # Both university names should be visible in comparison
        expect(authenticated_page.locator(f'text="{uni1}"')).to_be_visible()
        expect(authenticated_page.locator(f'text="{uni2}"')).to_be_visible()
    
    def test_search_with_no_results(self, authenticated_page: Page):
        """Test searching with a query that returns no results."""
        # Arrange
        unis_page = UniversitiesPage(authenticated_page)
        search_query = "XYZ123UniversityThatDoesNotExist"
        
        # Act
        unis_page.navigate()
        unis_page.search_universities(search_query)
        
        # Assert
        # Should show no results or empty state
        count = unis_page.get_university_count()
        assert count == 0 or authenticated_page.locator('text=/No results|No universities found/i').is_visible()
    
    def test_clear_search_and_filters(self, authenticated_page: Page):
        """Test clearing search and filter criteria."""
        # Arrange
        unis_page = UniversitiesPage(authenticated_page)
        
        # Act
        unis_page.navigate()
        initial_count = unis_page.get_university_count()
        
        # Apply search
        unis_page.search_universities("MIT")
        filtered_count = unis_page.get_university_count()
        assert filtered_count < initial_count
        
        # Clear search
        unis_page.search_input.clear()
        unis_page.search_input.press("Enter")
        unis_page.wait_for_page_load()
        
        # Assert - Should show all universities again
        final_count = unis_page.get_university_count()
        assert final_count == initial_count
    
    def test_university_card_information_display(self, authenticated_page: Page):
        """Test that university cards display all required information."""
        # Arrange
        unis_page = UniversitiesPage(authenticated_page)
        
        # Act
        unis_page.navigate()
        uni_info = unis_page.get_university_info(0)
        
        # Assert - All key information should be present
        assert uni_info["name"] is not None and uni_info["name"] != ""
        assert uni_info["location"] is not None and uni_info["location"] != ""
        assert uni_info["type"] is not None and uni_info["type"] != ""
        
        # At least some stats should be present
        stats_present = any([
            uni_info["acceptance_rate"] and uni_info["acceptance_rate"] != "-",
            uni_info["graduation_rate"] and uni_info["graduation_rate"] != "-",
            uni_info["sat_range"] and uni_info["sat_range"] != "-",
            uni_info["act_range"] and uni_info["act_range"] != "-"
        ])
        assert stats_present, "University card should display at least some statistics"
    
    @pytest.mark.slow
    def test_load_more_universities_on_scroll(self, authenticated_page: Page):
        """Test loading more universities on scroll (if infinite scroll is implemented)."""
        # Arrange
        unis_page = UniversitiesPage(authenticated_page)
        
        # Act
        unis_page.navigate()
        initial_count = unis_page.get_university_count()
        
        # Scroll to bottom
        authenticated_page.evaluate("window.scrollTo(0, document.body.scrollHeight)")
        authenticated_page.wait_for_timeout(2000)  # Wait for potential lazy loading
        
        # Assert
        final_count = unis_page.get_university_count()
        # If infinite scroll is implemented, more items should load
        # If pagination is used, count should remain the same
        assert final_count >= initial_count
    
    def test_filter_combination(self, authenticated_page: Page):
        """Test applying multiple filters simultaneously."""
        # Arrange
        unis_page = UniversitiesPage(authenticated_page)
        
        # Act
        unis_page.navigate()
        initial_count = unis_page.get_university_count()
        
        # Apply multiple filters
        unis_page.open_filters()
        
        # Apply SAT filter
        sat_section = authenticated_page.locator('button:has-text("SAT Score Range")')
        if sat_section.get_attribute("aria-expanded") == "false":
            sat_section.click()
        
        # Apply admission rate filter
        admission_section = authenticated_page.locator('button:has-text("Admission Rate")')
        if admission_section.get_attribute("aria-expanded") == "false":
            admission_section.click()
        
        # Click apply filters
        unis_page.filters_button.click()
        unis_page.wait_for_page_load()
        
        # Assert
        filtered_count = unis_page.get_university_count()
        assert filtered_count <= initial_count
        
        # Verify both filters are applied
        unis_page.verify_filter_applied("SAT")
        unis_page.verify_filter_applied("Admission")