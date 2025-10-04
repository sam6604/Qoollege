"""
Universities page object for college exploration tests.
"""
from typing import List, Dict, Optional
from playwright.sync_api import Page, Locator, expect
from pages.base_page import BasePage

class UniversitiesPage(BasePage):
    """Page object for the universities/colleges page."""
    
    def __init__(self, page: Page):
        super().__init__(page)
        self.path = "/universities"
    
    # Locators
    @property
    def search_input(self) -> Locator:
        """Search colleges input field."""
        return self.page.locator('input[placeholder*="Search colleges" i]')
    
    @property
    def filters_button(self) -> Locator:
        """Filters toggle button."""
        return self.page.locator('button:has-text("Filters"), button:has-text("Apply Filters")')
    
    @property
    def filters_panel(self) -> Locator:
        """Filters panel/sidebar."""
        return self.page.locator('aside:has-text("Filters"), div:has(h3:has-text("Filters"))')
    
    @property
    def university_cards(self) -> Locator:
        """All university card elements."""
        return self.page.locator('div[class*="university-card"], div:has(h3):has(button:has-text("Add to Compare"))')
    
    @property
    def pagination(self) -> Locator:
        """Pagination controls."""
        return self.page.locator('nav[aria-label="pagination"]')
    
    @property
    def next_page_button(self) -> Locator:
        """Next page button in pagination."""
        return self.page.locator('a:has-text("Next"), button:has-text("Next")')
    
    @property
    def previous_page_button(self) -> Locator:
        """Previous page button in pagination."""
        return self.page.locator('a:has-text("Previous"), button:has-text("Previous")')
    
    @property
    def compare_checkboxes(self) -> Locator:
        """Compare checkboxes for universities."""
        return self.page.locator('checkbox:has-text("Add to Compare"), input[type="checkbox"]')
    
    @property
    def compare_button(self) -> Locator:
        """Compare selected universities button."""
        return self.page.locator('button:has-text("Compare")')
    
    # Filter locators
    @property
    def sat_min_slider(self) -> Locator:
        """SAT minimum score slider."""
        return self.page.locator('slider[aria-label*="Minimum SAT" i]').first
    
    @property
    def sat_max_slider(self) -> Locator:
        """SAT maximum score slider."""
        return self.page.locator('slider[aria-label*="Maximum SAT" i]').first
    
    @property
    def act_min_slider(self) -> Locator:
        """ACT minimum score slider."""
        return self.page.locator('slider[aria-label*="Minimum ACT" i]').first
    
    @property
    def act_max_slider(self) -> Locator:
        """ACT maximum score slider."""
        return self.page.locator('slider[aria-label*="Maximum ACT" i]').first
    
    @property
    def admission_rate_min_slider(self) -> Locator:
        """Admission rate minimum slider."""
        return self.page.locator('slider[aria-label*="Minimum Rate" i]').first
    
    @property
    def admission_rate_max_slider(self) -> Locator:
        """Admission rate maximum slider."""
        return self.page.locator('slider[aria-label*="Maximum Rate" i]').first
    
    # Actions
    def navigate(self) -> None:
        """Navigate to the universities page."""
        self.navigate_to(self.path)
    
    def search_universities(self, query: str) -> None:
        """Search for universities by name."""
        self.search_input.fill(query)
        self.page.keyboard.press("Enter")
        self.wait_for_page_load()
    
    def open_filters(self) -> None:
        """Open the filters panel."""
        if not self.filters_panel.is_visible():
            self.filters_button.click()
            self.filters_panel.wait_for(state="visible")
    
    def close_filters(self) -> None:
        """Close the filters panel."""
        if self.filters_panel.is_visible():
            self.page.keyboard.press("Escape")
            # Or click outside the panel
    
    def apply_sat_filter(self, min_score: int, max_score: int) -> None:
        """Apply SAT score range filter."""
        self.open_filters()
        # Expand SAT section if collapsed
        sat_section = self.page.locator('button:has-text("SAT Score Range")')
        if sat_section.get_attribute("aria-expanded") == "false":
            sat_section.click()
        
        # Set slider values (implementation depends on slider component)
        # This is a simplified version - actual implementation may vary
        self.sat_min_slider.fill(str(min_score))
        self.sat_max_slider.fill(str(max_score))
        self.filters_button.click()
        self.wait_for_page_load()
    
    def apply_act_filter(self, min_score: int, max_score: int) -> None:
        """Apply ACT score range filter."""
        self.open_filters()
        # Expand ACT section if collapsed
        act_section = self.page.locator('button:has-text("ACT Score Range")')
        if act_section.get_attribute("aria-expanded") == "false":
            act_section.click()
        
        self.act_min_slider.fill(str(min_score))
        self.act_max_slider.fill(str(max_score))
        self.filters_button.click()
        self.wait_for_page_load()
    
    def apply_admission_rate_filter(self, min_rate: int, max_rate: int) -> None:
        """Apply admission rate filter."""
        self.open_filters()
        # Expand Admission Rate section if collapsed
        admission_section = self.page.locator('button:has-text("Admission Rate")')
        if admission_section.get_attribute("aria-expanded") == "false":
            admission_section.click()
        
        self.admission_rate_min_slider.fill(str(min_rate))
        self.admission_rate_max_slider.fill(str(max_rate))
        self.filters_button.click()
        self.wait_for_page_load()
    
    def get_university_count(self) -> int:
        """Get the number of universities displayed."""
        return self.university_cards.count()
    
    def get_university_info(self, index: int = 0) -> Dict[str, str]:
        """
        Get information about a specific university card.
        
        Args:
            index: Index of the university card (0-based)
            
        Returns:
            Dictionary with university information
        """
        card = self.university_cards.nth(index)
        
        info = {
            "name": card.locator("h3").text_content(),
            "location": card.locator('p:has-text(",")').text_content(),
            "type": card.locator('generic:has-text("public"), generic:has-text("private"), generic:has-text("proprietary")').text_content(),
            "acceptance_rate": self._extract_stat(card, "Acceptance Rate"),
            "graduation_rate": self._extract_stat(card, "Graduation Rate"),
            "sat_range": self._extract_stat(card, "SAT Range"),
            "act_range": self._extract_stat(card, "ACT Range"),
        }
        
        return info
    
    def _extract_stat(self, card: Locator, stat_name: str) -> str:
        """Extract a specific statistic from a university card."""
        stat_section = card.locator(f'generic:has(p:has-text("{stat_name}"))')
        if stat_section.count() > 0:
            return stat_section.locator("p").nth(1).text_content()
        return ""
    
    def select_university_for_comparison(self, university_name: str) -> None:
        """Select a university for comparison by name."""
        card = self.page.locator(f'div:has(h3:has-text("{university_name}"))')
        checkbox = card.locator('checkbox:has-text("Add to Compare"), input[type="checkbox"]')
        checkbox.check()
    
    def select_multiple_for_comparison(self, university_names: List[str]) -> None:
        """Select multiple universities for comparison."""
        for name in university_names:
            self.select_university_for_comparison(name)
    
    def click_compare_selected(self) -> None:
        """Click the compare button to compare selected universities."""
        self.compare_button.click()
        # Wait for comparison modal or page
        self.page.wait_for_selector('dialog, [role="dialog"], div[class*="modal"]')
    
    def click_university_card(self, university_name: str) -> None:
        """Click on a university card to view details."""
        card = self.page.locator(f'div:has(h3:has-text("{university_name}"))')
        card.click()
        self.wait_for_page_load()
    
    def go_to_next_page(self) -> None:
        """Navigate to the next page of results."""
        self.next_page_button.click()
        self.wait_for_page_load()
    
    def go_to_previous_page(self) -> None:
        """Navigate to the previous page of results."""
        self.previous_page_button.click()
        self.wait_for_page_load()
    
    def go_to_page(self, page_number: int) -> None:
        """Navigate to a specific page number."""
        page_link = self.pagination.locator(f'a:has-text("{page_number}")')
        page_link.click()
        self.wait_for_page_load()
    
    # Validations
    def verify_on_universities_page(self) -> None:
        """Verify that we are on the universities page."""
        expect(self.page).to_have_url(f"{self.base_url}{self.path}")
        expect(self.search_input).to_be_visible()
        expect(self.university_cards.first).to_be_visible()
    
    def verify_search_results(self, expected_query: str) -> None:
        """Verify search results contain the expected query."""
        # Check that at least one result contains the search query
        results = self.university_cards
        expect(results).to_have_count_greater_than(0)
        
        # Verify at least one result matches the query
        first_result = results.first.locator("h3").text_content()
        assert expected_query.lower() in first_result.lower(), \
            f"Expected '{expected_query}' in results, but got '{first_result}'"
    
    def verify_filter_applied(self, filter_type: str) -> None:
        """Verify that a filter has been applied."""
        # Check for active filter indicators
        active_filter = self.page.locator(f'span:has-text("{filter_type}"), div[class*="active"]:has-text("{filter_type}")')
        expect(active_filter).to_be_visible()
    
    def verify_comparison_modal_open(self) -> None:
        """Verify that the comparison modal is open."""
        modal = self.page.locator('dialog[open], [role="dialog"], div[class*="modal"]:has-text("Compare")')
        expect(modal).to_be_visible()