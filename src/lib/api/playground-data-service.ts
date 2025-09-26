import { fetchWithAuth } from "@/lib/api";

export interface Theme {
  category: string;
  theme: string;
  common_titles: string[];
  description: string;
  cip_codes: string[];
}

export interface State {
  value: string;
  label: string;
}

export interface UniversityGroup {
  value: string;
  label: string;
  description?: string;
}

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL;

// Helper functions for university groups
function formatGroupLabel(group: string): string {
  const labelMap: Record<string, string> = {
    "R1": "R1 - Research Universities (Very High)",
    "R2": "R2 - Research Universities (High)",
    "R3": "R3 - Doctoral Universities",
    "M1": "M1 - Master's Colleges (Larger)",
    "M2": "M2 - Master's Colleges (Medium)",
    "M3": "M3 - Master's Colleges (Smaller)",
    "liberal_arts": "Liberal Arts Colleges",
    "hbcu": "Historically Black Colleges",
    "ivy_league": "Ivy League Schools",
    "community": "Community Colleges",
    "technical": "Technical Colleges",
    "private": "Private Universities",
    "public": "Public Universities"
  };

  return labelMap[group] || group;
}

function getGroupDescription(group: string): string {
  const descriptionMap: Record<string, string> = {
    "R1": "Very high research activity doctoral universities",
    "R2": "High research activity doctoral universities",
    "R3": "Moderate research activity doctoral universities",
    "M1": "Master's colleges and universities with larger programs",
    "M2": "Master's colleges and universities with medium programs",
    "M3": "Master's colleges and universities with smaller programs",
    "liberal_arts": "Liberal arts colleges focused on undergraduate education",
    "hbcu": "Historically Black Colleges and Universities",
    "ivy_league": "Prestigious Ivy League institutions",
    "community": "Community colleges offering associate degrees",
    "technical": "Technical and vocational colleges",
    "private": "Private universities and colleges",
    "public": "Public universities and colleges"
  };

  return descriptionMap[group] || "";
}

function getFallbackUniversityGroups(): UniversityGroup[] {
  return [
    {
      value: "R1",
      label: "R1 - Research Universities (Very High)",
      description: "Very high research activity doctoral universities"
    },
    {
      value: "R2",
      label: "R2 - Research Universities (High)",
      description: "High research activity doctoral universities"
    },
    {
      value: "R3",
      label: "R3 - Doctoral Universities",
      description: "Moderate research activity doctoral universities"
    },
    {
      value: "M1",
      label: "M1 - Master's Colleges (Larger)",
      description: "Master's colleges and universities with larger programs"
    },
    {
      value: "M2",
      label: "M2 - Master's Colleges (Medium)",
      description: "Master's colleges and universities with medium programs"
    },
    {
      value: "M3",
      label: "M3 - Master's Colleges (Smaller)",
      description: "Master's colleges and universities with smaller programs"
    },
    {
      value: "liberal_arts",
      label: "Liberal Arts Colleges",
      description: "Liberal arts colleges"
    },
    {
      value: "hbcu",
      label: "Historically Black Colleges",
      description: "Historically Black Colleges and Universities"
    },
    {
      value: "ivy_league",
      label: "Ivy League Schools",
      description: "Ivy League institutions"
    }
  ];
}

export const playgroundDataService = {
  /**
   * Fetch all available majors/themes from the API
   */
  async getThemes(): Promise<Theme[]> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/themes/new`);

      if (!response.ok) {
        throw new Error("Failed to fetch themes");
      }

      const themes = await response.json();
      return themes || [];
    } catch (error) {
      console.error("Error fetching themes:", error);
      throw new Error("Unable to load majors. Please try again.");
    }
  },

  /**
   * Get US states list - using hardcoded data since there's no API
   */
  async getStates(): Promise<State[]> {
    // Return US states with full names
    return [
      { value: "AL", label: "Alabama" },
      { value: "AK", label: "Alaska" },
      { value: "AZ", label: "Arizona" },
      { value: "AR", label: "Arkansas" },
      { value: "CA", label: "California" },
      { value: "CO", label: "Colorado" },
      { value: "CT", label: "Connecticut" },
      { value: "DE", label: "Delaware" },
      { value: "FL", label: "Florida" },
      { value: "GA", label: "Georgia" },
      { value: "HI", label: "Hawaii" },
      { value: "ID", label: "Idaho" },
      { value: "IL", label: "Illinois" },
      { value: "IN", label: "Indiana" },
      { value: "IA", label: "Iowa" },
      { value: "KS", label: "Kansas" },
      { value: "KY", label: "Kentucky" },
      { value: "LA", label: "Louisiana" },
      { value: "ME", label: "Maine" },
      { value: "MD", label: "Maryland" },
      { value: "MA", label: "Massachusetts" },
      { value: "MI", label: "Michigan" },
      { value: "MN", label: "Minnesota" },
      { value: "MS", label: "Mississippi" },
      { value: "MO", label: "Missouri" },
      { value: "MT", label: "Montana" },
      { value: "NE", label: "Nebraska" },
      { value: "NV", label: "Nevada" },
      { value: "NH", label: "New Hampshire" },
      { value: "NJ", label: "New Jersey" },
      { value: "NM", label: "New Mexico" },
      { value: "NY", label: "New York" },
      { value: "NC", label: "North Carolina" },
      { value: "ND", label: "North Dakota" },
      { value: "OH", label: "Ohio" },
      { value: "OK", label: "Oklahoma" },
      { value: "OR", label: "Oregon" },
      { value: "PA", label: "Pennsylvania" },
      { value: "RI", label: "Rhode Island" },
      { value: "SC", label: "South Carolina" },
      { value: "SD", label: "South Dakota" },
      { value: "TN", label: "Tennessee" },
      { value: "TX", label: "Texas" },
      { value: "UT", label: "Utah" },
      { value: "VT", label: "Vermont" },
      { value: "VA", label: "Virginia" },
      { value: "WA", label: "Washington" },
      { value: "WV", label: "West Virginia" },
      { value: "WI", label: "Wisconsin" },
      { value: "WY", label: "Wyoming" }
    ];
  },

  /**
   * Get university groups from the database
   */
  async getUniversityGroups(): Promise<UniversityGroup[]> {
    try {
      const response = await fetchWithAuth(`${API_BASE_URL}/api/v1/university/university-groups`);

      if (!response.ok) {
        console.warn("University groups API failed, using fallback data");
        return getFallbackUniversityGroups();
      }

      const groups: string[] = await response.json();

      // Convert simple strings to UniversityGroup objects with labels
      return groups.map(group => ({
        value: group,
        label: formatGroupLabel(group),
        description: getGroupDescription(group)
      }));
    } catch (error) {
      console.error("Error fetching university groups:", error);
      return getFallbackUniversityGroups();
    }
  },

  /**
   * Get athletics programs - using hardcoded data for now
   */
  async getAthleticsPrograms(): Promise<string[]> {
    // Could be extended to fetch from API if needed
    return [
      "Basketball",
      "Football",
      "Soccer",
      "Tennis",
      "Swimming",
      "Track and Field",
      "Baseball",
      "Volleyball",
      "Golf",
      "Cross Country",
      "Wrestling",
      "Lacrosse",
      "Hockey",
      "Softball",
      "Water Polo"
    ];
  },

  /**
   * Get school size categories - using standard definitions
   */
  async getSchoolSizes(): Promise<string[]> {
    return [
      "Small", // < 5,000 students
      "Medium", // 5,000 - 15,000 students
      "Large" // > 15,000 students
    ];
  },

  /**
   * Get extracurricular activities - common categories
   */
  async getExtracurricularActivities(): Promise<string[]> {
    return [
      "Student Government",
      "Honor Society",
      "Debate Club",
      "Model UN",
      "Drama/Theater",
      "Music Band/Orchestra",
      "Choir",
      "Art Club",
      "Photography",
      "Science Olympiad",
      "Math Club",
      "Robotics",
      "Computer Science Club",
      "Environmental Club",
      "Community Service",
      "Volunteer Work",
      "Academic Tutoring",
      "Language Club",
      "Cultural Organizations",
      "Religious Organizations",
      "Greek Life",
      "Journalism/Newspaper",
      "Yearbook",
      "Literary Magazine",
      "Academic Research",
      "Internships"
    ];
  }
};