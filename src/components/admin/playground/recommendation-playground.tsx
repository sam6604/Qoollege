"use client";

import { useState, useCallback, useEffect, useMemo, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import {
  CheckCircle,
  XCircle,
  AlertTriangle,
  Loader2,
  Search,
  X,
  HelpCircle,
} from "lucide-react";
import toast from "react-hot-toast";
import { getFilteredUniversities } from "@/lib/actions/admin/playground";
import type { PlaygroundDatasetFilter } from "@/lib/actions/admin/playground";

import type { UniversityData } from "@/types/playground";
import { UniversityResultItem } from "./university-result-item";
import { getClassificationColor } from "@/utils/university-scoring";
import { RECOMMENDATION_DEFAULTS, DATASET_LIMITS, LABELS, TEST_SCORE_BOUNDS, WEIGHTS } from "@/constants/recommendation";
import AcademicProfileSection from "./sections/AcademicProfileSection";
import InstitutionalPreferencesSection from "./sections/InstitutionalPreferencesSection";
import ActivitiesSportsSection from "./sections/ActivitiesSportsSection";
import { useRecommendationScoring } from "./hooks/useRecommendationScoring";

// Legacy classification thresholds for playground (V1 system)
// Note: Main recommendation engine now uses V2 Lite with acceptance rate-based classification
const CLASSIFICATION_THRESHOLDS = {
  // expressed as 0..1
  match: 1.0,         // 100%
  safetyMin: 0.8,     // 80% (to <100%)
  targetMin: 0.5,     // 50% (to <80%)
  reachMax: 0.5,      // <50%
};

// Legacy classification badge labels for playground
const CLASSIFICATION_BADGE_LABELS = {
  match: () => `Match (${Math.round(CLASSIFICATION_THRESHOLDS.match * 100)}%)`,
  safety: () => `Safety (${Math.round(CLASSIFICATION_THRESHOLDS.safetyMin * 100)}-99%)`,
  target: () => `Target (${Math.round(CLASSIFICATION_THRESHOLDS.targetMin * 100)}-79%)`,
  reach: () => `Reach (<${Math.round(CLASSIFICATION_THRESHOLDS.reachMax * 100)}%)`,
};
interface Theme {
  category: string;
  theme: string;
  common_titles: string[];
  description: string;
  cip_codes: (string | number)[];
}

interface Interest {
  id: string;
  name: string;
}

interface StudentProfile {
  gpa: number;
  sat_composite: number;
  act_composite: number;
}

interface PlaygroundInitialData {
  interests: Interest[];
  universityGroups: { value: string; label: string }[];
  sports: { value: string; label: string }[];
  themes: Theme[];
}

interface RecommendationPlaygroundProps {
  initialData: PlaygroundInitialData;
}

const US_STATES_FULL = [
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
  { value: "WY", label: "Wyoming" },
];

const CAMPUS_SETTINGS = [
  { value: "urban", label: "Urban" },
  { value: "suburban", label: "Suburban" },
  { value: "rural", label: "Rural" },
];

const SCHOOL_SIZES = [
  { value: "small", label: "Small (< 2,000 students)" },
  { value: "medium", label: "Medium (2,000 - 15,000 students)" },
  { value: "large", label: "Large (> 15,000 students)" },
];

const SCHOOL_TYPES = [
  { value: "public", label: "Public" },
  { value: "private", label: "Private" },
  { value: "private-non-profit", label: "Private Non-Profit" },
  { value: "for-profit", label: "For-Profit" },
  { value: "proprietary", label: "Proprietary" },
];

// Function to get matching themes based on keywords
const getMatchingThemes = (keywords: string[], themes: Theme[]): string[] => {
  return keywords
    .map((keyword) => {
      // Try to find exact match first
      const exactMatch = themes.find(
        (theme) => theme.theme.toLowerCase() === keyword.toLowerCase()
      );
      if (exactMatch) return exactMatch.theme;

      // Try to find partial match
      const partialMatch = themes.find(
        (theme) =>
          theme.theme.toLowerCase().includes(keyword.toLowerCase()) ||
          keyword.toLowerCase().includes(theme.theme.toLowerCase())
      );
      if (partialMatch) return partialMatch.theme;

      return null;
    })
    .filter(Boolean) as string[];
};

const STUDENT_PRESETS = [
  {
    name: "Elite Ivy Candidate",
    profile: { gpa: 4.0, sat_composite: 1580, act_composite: 35 },
    preferences: {
      majorKeywords: [
        "Computer Science",
        "Business Administration",
        "Computer",
        "Business",
      ],
      states: ["CA", "NY", "MA", "CT"],
      campusSetting: "urban",
      schoolSize: "large",
      schoolType: "private",
      interests: ["Student Government", "Academic Research"],
      sports: ["tennis", "swimming"],
    },
    description: "Top-tier student targeting Ivy League and elite universities",
  },
  {
    name: "STEM High Achiever",
    profile: { gpa: 3.9, sat_composite: 1520, act_composite: 34 },
    preferences: {
      majorKeywords: [
        "Engineering",
        "Computer Science",
        "Mathematics",
        "Computer",
        "Math",
      ],
      states: ["CA", "TX", "WA", "IL"],
      campusSetting: "suburban",
      schoolSize: "large",
      schoolType: "public",
      interests: ["Robotics", "Science Olympiad", "Math Club"],
      sports: ["track_and_field", "soccer"],
    },
    description:
      "High-achieving STEM-focused student seeking research universities",
  },
  {
    name: "Liberal Arts Scholar",
    profile: { gpa: 3.8, sat_composite: 1450, act_composite: 32 },
    preferences: {
      majorKeywords: [
        "English",
        "History",
        "Philosophy",
        "Literature",
        "Liberal Arts",
      ],
      states: ["NY", "MA", "VT", "ME", "CT"],
      campusSetting: "rural",
      schoolSize: "small",
      schoolType: "private",
      interests: [
        "Debate and Public Speaking",
        "Literary Magazine",
        "Model UN",
      ],
      sports: ["lacrosse", "cross_country"],
    },
    description:
      "Humanities-focused student preferring small liberal arts colleges",
  },
  {
    name: "Pre-Med Aspirant",
    profile: { gpa: 3.85, sat_composite: 1480, act_composite: 33 },
    preferences: {
      majorKeywords: [
        "Biology",
        "Chemistry",
        "Pre-Medicine",
        "Medical",
        "Health",
      ],
      states: ["FL", "NC", "GA", "TX", "CA"],
      campusSetting: "urban",
      schoolSize: "large",
      schoolType: "public",
      interests: ["Volunteer Work", "Community Service", "Academic Research"],
      sports: ["volleyball", "tennis"],
    },
    description:
      "Future doctor seeking strong pre-med programs with research opportunities",
  },
  {
    name: "Business Leader",
    profile: { gpa: 3.7, sat_composite: 1380, act_composite: 31 },
    preferences: {
      majorKeywords: [
        "Business Administration",
        "Economics",
        "Marketing",
        "Business",
        "Management",
      ],
      states: ["NY", "PA", "IL", "CA", "TX"],
      campusSetting: "urban",
      schoolSize: "large",
      schoolType: "private",
      interests: ["Student Government", "Business Club", "Entrepreneurship"],
      sports: ["basketball", "golf"],
    },
    description:
      "Future business professional targeting urban business schools",
  },
  {
    name: "D1 Athlete Scholar",
    profile: { gpa: 3.6, sat_composite: 1320, act_composite: 29 },
    preferences: {
      majorKeywords: [
        "Sports Management",
        "Kinesiology",
        "Communications",
        "Sports",
        "Athletic",
      ],
      states: ["FL", "TX", "CA", "NC", "AL"],
      campusSetting: "suburban",
      schoolSize: "large",
      schoolType: "public",
      interests: ["Student Athlete Council", "Community Service"],
      sports: ["football", "basketball", "track_and_field", "swimming"],
    },
    description:
      "Student-athlete seeking Division I programs with strong athletics",
  },
  {
    name: "Creative Arts Student",
    profile: { gpa: 3.5, sat_composite: 1250, act_composite: 28 },
    preferences: {
      majorKeywords: [
        "Fine Arts",
        "Theater",
        "Music",
        "Graphic Design",
        "Art",
        "Design",
      ],
      states: ["NY", "CA", "IL", "PA"],
      campusSetting: "urban",
      schoolSize: "medium",
      schoolType: "private",
      interests: ["Drama/Theater", "Music and Arts", "Photography"],
      sports: ["dance", "yoga"],
    },
    description:
      "Creative student seeking strong arts programs in cultural centers",
  },
  {
    name: "Average Well-Rounded",
    profile: { gpa: 3.2, sat_composite: 1150, act_composite: 25 },
    preferences: {
      majorKeywords: [
        "Psychology",
        "Communications",
        "Business",
        "General Studies",
      ],
      states: ["FL", "NC", "VA", "GA", "TN"],
      campusSetting: "suburban",
      schoolSize: "medium",
      schoolType: "public",
      interests: ["Community Service", "Student Government"],
      sports: ["soccer", "volleyball"],
    },
    description:
      "Well-rounded student seeking balanced academic and social opportunities",
  },
  {
    name: "Community College Transfer",
    profile: { gpa: 3.0, sat_composite: 1050, act_composite: 22 },
    preferences: {
      majorKeywords: [
        "General Studies",
        "Business",
        "Criminal Justice",
        "Liberal Arts",
      ],
      states: ["FL", "TX", "CA", "AZ", "NV"],
      campusSetting: "suburban",
      schoolSize: "medium",
      schoolType: "public",
      interests: ["Community Service", "Work-Study Programs"],
      sports: ["intramural"],
    },
    description:
      "Transfer student seeking affordable, accessible higher education",
  },
];

const STATE_FILTER_PRESETS = [
  { name: "Florida Universities", type: "state" as const, value: "FL" },
  { name: "California Universities", type: "state" as const, value: "CA" },
  { name: "Texas Universities", type: "state" as const, value: "TX" },
  { name: "New York Universities", type: "state" as const, value: "NY" },
];

export default function RecommendationPlayground({
  initialData,
}: RecommendationPlaygroundProps) {
  // Dataset Filter State
  const [filterType, setFilterType] = useState<"state" | "group" | "wildcard">(
    "state"
  );
  const [filterValue, setFilterValue] = useState<string>("FL");
  const [maxUniversities, setMaxUniversities] = useState<number>(50);

  // Student Profile State
  const [studentProfile, setStudentProfile] = useState<StudentProfile>({
    gpa: RECOMMENDATION_DEFAULTS.profile.gpa,
    sat_composite: RECOMMENDATION_DEFAULTS.profile.satComposite,
    act_composite: RECOMMENDATION_DEFAULTS.profile.actComposite,
  });

  // Data State
  const [universities, setUniversities] = useState<UniversityData[]>([]);
  const [recommendations, setRecommendations] = useState<UniversityData[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [showOnlyPublished, setShowOnlyPublished] = useState(false);

  // Initialize data from server-provided initial data
  const [universityGroups] = useState(initialData.universityGroups);
  const [themes] = useState(initialData.themes);
  const [interests] = useState(initialData.interests);
  const [sports] = useState(initialData.sports);

  const [selectedMajors, setSelectedMajors] = useState<string[]>([]);
  const [showExplanationDialog, setShowExplanationDialog] =
    useState<boolean>(false);
  // removed local state dropdown handling; moved into InstitutionalPreferencesSection
  const [selectedInterests, setSelectedInterests] = useState<string[]>([]);
  const [selectedSports, setSelectedSports] = useState<string[]>([]);

  // Institutional & Personal Preferences State
  const [selectedStates, setSelectedStates] = useState<string[]>([]);
  const [campusSetting, setCampusSetting] = useState<string>("");
  const [schoolSize, setSchoolSize] = useState<string>("");
  const [schoolType, setSchoolType] = useState<string>("");

  // Compute dynamic filter presets
  const filterPresets = useMemo(() => {
    const groupPresets = universityGroups.slice(0, DATASET_LIMITS.presetGroupCap).map((group) => ({
      name: group.label,
      type: "group" as const,
      value: group.value,
    }));

    return [...STATE_FILTER_PRESETS, ...groupPresets];
  }, [universityGroups]);

  // Load university data using server action
  const loadUniversityData = useCallback(async () => {
    setLoading(true);
    try {
      const filter: PlaygroundDatasetFilter = {
        type: filterType,
        value: filterValue,
      };

      const result = await getFilteredUniversities(filter, maxUniversities);

      if (!result.success || !result.data) {
        throw new Error(
          "error" in result ? result.error : "Failed to load universities"
        );
      }

      const universities = result.data.universities as any[];
      setUniversities(universities);
      // Since we calculate scoring in real-time in components, just store raw data
      setRecommendations(universities);

      toast.success(`Loaded ${universities.length} universities`);
    } catch (error) {
      console.error("Error loading university data:", error);
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to load university data"
      );
      setUniversities([]);
      setRecommendations([]);
    } finally {
      setLoading(false);
    }
  }, [filterType, filterValue, maxUniversities]);

  // Update recommendations when student profile changes (just copy university data since scoring is done in components)
  useEffect(() => {
    if (universities.length > 0) {
      setRecommendations(universities);
    }
  }, [studentProfile, universities]);

  // Preset handlers
  const applyStudentPreset = (preset: (typeof STUDENT_PRESETS)[0]) => {
    // Apply academic profile
    setStudentProfile(preset.profile);

    // Apply preferences if they exist
    if (preset.preferences) {
      // Apply majors using keyword matching
      if (preset.preferences.majorKeywords) {
        const matchingMajors = getMatchingThemes(
          preset.preferences.majorKeywords,
          themes
        );
        setSelectedMajors(matchingMajors);
      }

      // Apply states
      if (preset.preferences.states) {
        setSelectedStates(preset.preferences.states);
      }

      // Apply campus setting
      if (preset.preferences.campusSetting) {
        setCampusSetting(preset.preferences.campusSetting);
      }

      // Apply school size
      if (preset.preferences.schoolSize) {
        setSchoolSize(preset.preferences.schoolSize);
      }

      // Apply school type
      if (preset.preferences.schoolType) {
        setSchoolType(preset.preferences.schoolType);
      }

      // Apply interests
      if (preset.preferences.interests) {
        setSelectedInterests(preset.preferences.interests);
      }

      // Apply sports (convert to lowercase values to match API format)
      if (preset.preferences.sports) {
        setSelectedSports(
          preset.preferences.sports.map((sport) => sport.toLowerCase())
        );
      }
    }

    toast.success(`Applied ${preset.name} preset with all preferences`);
  };

  const applyFilterPreset = (preset: {
    name: string;
    type: "state" | "group";
    value: string;
  }) => {
    setFilterType(preset.type);
    setFilterValue(preset.value);
    toast.success(`Applied ${preset.name} filter`);
  };

  // Data is now provided via props from server component - no need to fetch on mount

  // Handle clicks outside of dropdowns
  // state dropdown outside-click handling is encapsulated within the section component

  const { profileConfig, filteredRecommendations, getCustomClassification, matchCriteriaCounts } =
    useRecommendationScoring({
      recommendations,
      searchTerm,
      showOnlyPublished,
      studentProfile,
      selectedStates,
      campusSetting,
      schoolSize,
      schoolType,
      selectedInterests,
      selectedSports,
      selectedMajors,
      themes,
    });

  // Helper function to calculate custom classification based on our scoring system
  // classification now comes from hook

  // Calculate match criteria breakdown using our custom classification
  // counts now from hook

  const getRequirementIcon = (met: boolean) => {
    return met ? (
      <CheckCircle className="h-4 w-4 text-green-500" />
    ) : (
      <XCircle className="h-4 w-4 text-red-500" />
    );
  };

  return (
    <div className="mt-1 p-0 space-y-2">
      {/* Dataset Configuration Row */}
      <Card>
        <CardContent className="p-4">
          <div className="flex gap-6 items-start">
            {/* Filter Controls - Horizontal Row */}
            <div className="flex gap-3 items-end flex-1">
              <div className="min-w-28">
                <Label className="text-xs">Filter Type</Label>
                <Select
                  value={filterType}
                  onValueChange={(value: "state" | "group" | "wildcard") =>
                    setFilterType(value)
                  }
                >
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="state">By State</SelectItem>
                    <SelectItem value="group">By University Group</SelectItem>
                    <SelectItem value="wildcard">Text Search</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="min-w-32">
                <Label className="text-xs">Filter Value</Label>
                {filterType === "state" ? (
                  <Select value={filterValue} onValueChange={setFilterValue}>
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {US_STATES_FULL.map((state) => (
                        <SelectItem key={state.value} value={state.value}>
                          {state.label} ({state.value})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : filterType === "group" ? (
                  <Select value={filterValue} onValueChange={setFilterValue}>
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {universityGroups.map((group) => (
                        <SelectItem key={group.value} value={group.value}>
                          {group.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <Input
                    value={filterValue}
                    onChange={(e) => setFilterValue(e.target.value)}
                    placeholder="Enter search text..."
                    className="h-8 text-xs"
                  />
                )}
              </div>

              <div className="min-w-20">
                <div className="flex flex-col gap-1">
                  <Label className="text-xs">University Count</Label>
                  <span className="text-xs text-muted-foreground">{LABELS.datasetRange()}</span>
                </div>
                <Input
                  type="number"
                  value={maxUniversities}
                  onChange={(e) =>
                    setMaxUniversities(parseInt(e.target.value) || RECOMMENDATION_DEFAULTS.maxUniversitiesFallback)
                  }
                  min={DATASET_LIMITS.minUniversities}
                  max={DATASET_LIMITS.maxUniversities}
                  className="h-8 text-xs"
                />
              </div>

              <Button
                onClick={loadUniversityData}
                disabled={loading}
                className="h-8 text-xs px-4"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                    Loading...
                  </>
                ) : (
                  "Load Data"
                )}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Student Profile Row */}
      <Card>
        <CardContent className="p-4">
          <div className="flex gap-6 items-start">
            {/* Quick Profiles - Vertical List */}
            <div className="w-100">
              <Label className="text-xs">Quick Profiles</Label>
              <div className="flex flex-col gap-1 mt-1">
                {STUDENT_PRESETS.map((preset) => (
                  <Button
                    key={preset.name}
                    variant="outline"
                    size="sm"
                    onClick={() => applyStudentPreset(preset)}
                    className="text-xs px-2 py-1 h-6 justify-start"
                    title={preset.description}
                  >
                    {preset.name}
                  </Button>
                ))}
              </div>
            </div>

            {/* Profile Sections */}
            <div className="w-full sticky top-0 z-10 bg-white pb-4">
              <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-3 gap-4">
                {/* Section 1: Academic Profile */}
                <AcademicProfileSection
                  labels={{
                    sectionTitle: LABELS.sections.academic(),
                    gpa: LABELS.academic.gpa(),
                    tests: LABELS.academic.tests(),
                    majors: LABELS.academic.majors(),
                  }}
                  testBounds={TEST_SCORE_BOUNDS}
                  studentProfile={studentProfile}
                  onChangeStudentProfile={(profile) => setStudentProfile(profile)}
                  themes={themes}
                  selectedMajors={selectedMajors}
                  onChangeSelectedMajors={(majors) => setSelectedMajors(majors)}
                />

                {/* Section 2: Institutional & Personal Preferences */}
                <InstitutionalPreferencesSection
                  labels={{
                    sectionTitle: LABELS.sections.institutional(),
                    states: LABELS.institutional.states(),
                    campusSetting: LABELS.institutional.campusSetting(),
                    schoolSize: LABELS.institutional.schoolSize(),
                    schoolType: LABELS.institutional.schoolType(),
                  }}
                  statesDirectory={US_STATES_FULL}
                  campusSettings={CAMPUS_SETTINGS}
                  schoolSizes={SCHOOL_SIZES}
                  schoolTypes={SCHOOL_TYPES}
                  selectedStates={selectedStates}
                  onChangeSelectedStates={(states) => setSelectedStates(states)}
                  campusSetting={campusSetting}
                  onChangeCampusSetting={(v) => setCampusSetting(v)}
                  schoolSize={schoolSize}
                  onChangeSchoolSize={(v) => setSchoolSize(v)}
                  schoolType={schoolType}
                  onChangeSchoolType={(v) => setSchoolType(v)}
                  stateSuggestionCap={DATASET_LIMITS.stateSuggestionCap}
                />

                {/* Section 3: Extracurricular Activities & Sports */}
                <ActivitiesSportsSection
                  labels={{
                    sectionTitle: LABELS.sections.activities(),
                    extracurriculars: LABELS.activities.extracurriculars(),
                    sports: LABELS.activities.sports(),
                  }}
                  interests={interests}
                  sports={sports}
                  selectedInterests={selectedInterests}
                  onChangeSelectedInterests={(v) => setSelectedInterests(v)}
                  selectedSports={selectedSports}
                  onChangeSelectedSports={(v) => setSelectedSports(v)}
                />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Search and Results */}
      <Card>
        <CardHeader className="pb-2 pt-3">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <CardTitle className="text-base">
                  {filteredRecommendations.length} Universities
                </CardTitle>
                <div className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    id="published-only"
                    checked={showOnlyPublished}
                    onChange={(e) => setShowOnlyPublished(e.target.checked)}
                    className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 focus:ring-2"
                  />
                  <label
                    htmlFor="published-only"
                    className="text-xs text-gray-700"
                  >
                    Show only published
                  </label>
                </div>
              </div>
              <div className="relative w-48">
                <Search className="absolute left-2 top-2 h-3 w-3 text-gray-400" />
                <Input
                  placeholder="Search..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-7 h-8 text-xs"
                />
              </div>
            </div>

            {/* Match Criteria Breakdown - Always show help button */}
            <div className="flex items-center gap-4 text-xs">
              <div className="flex items-center gap-2">
                <span className="text-gray-600 font-medium">
                  Match Criteria:
                </span>
                <button
                  onClick={() => setShowExplanationDialog(true)}
                  className="p-1 hover:bg-gray-100 rounded-full transition-colors"
                  title="How does the recommendation engine work?"
                >
                  <HelpCircle className="h-4 w-4 text-gray-500" />
                </button>
              </div>

              {/* Only show counts when we have data */}
              {filteredRecommendations.length > 0 && (
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1">
                    <Badge className="bg-green-100 text-green-800 text-xs px-2 py-1">
                      {CLASSIFICATION_BADGE_LABELS.match()}
                    </Badge>
                    <span className="text-gray-600">
                      {matchCriteriaCounts.Match}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Badge className="bg-blue-100 text-blue-800 text-xs px-2 py-1">
                      {CLASSIFICATION_BADGE_LABELS.safety()}
                    </Badge>
                    <span className="text-gray-600">
                      {matchCriteriaCounts.Safety}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Badge className="bg-yellow-100 text-yellow-800 text-xs px-2 py-1">
                      {CLASSIFICATION_BADGE_LABELS.target()}
                    </Badge>
                    <span className="text-gray-600">
                      {matchCriteriaCounts.Target}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Badge className="bg-red-100 text-red-800 text-xs px-2 py-1">
                      {CLASSIFICATION_BADGE_LABELS.reach()}
                    </Badge>
                    <span className="text-gray-600">
                      {matchCriteriaCounts.Reach}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </CardHeader>

        {/* Show university list when we have data, otherwise show message */}
        {recommendations.length > 0 ? (
          <CardContent className="p-0">
            {/* Compact University Rows */}
            <div className="divide-y">
              {filteredRecommendations.map((university) => {
                return (
                  <UniversityResultItem
                    key={university.id}
                    university={university}
                    profileConfig={profileConfig}
                    onAddSport={(sportTitle) => {
                      // Find matching sport by title or add directly
                      const matchingSport = sports.find(
                        (sport) =>
                          sport.label.toLowerCase() === sportTitle.toLowerCase()
                      );

                      if (
                        matchingSport &&
                        !selectedSports.includes(matchingSport.value)
                      ) {
                        const newSports = [
                          ...selectedSports,
                          matchingSport.value,
                        ];
                        const sortedSports = newSports.sort((a, b) => {
                          const sportA =
                            sports.find((s) => s.value === a)?.label || a;
                          const sportB =
                            sports.find((s) => s.value === b)?.label || b;
                          return sportA.localeCompare(sportB);
                        });
                        setSelectedSports(sortedSports);
                      } else if (!matchingSport) {
                        // Fallback: add sport title directly (create a lowercase value)
                        const sportValue = sportTitle
                          .toLowerCase()
                          .replace(/\s+/g, "_");
                        if (!selectedSports.includes(sportValue)) {
                          const newSports = [...selectedSports, sportValue];
                          const sortedSports = newSports.sort((a, b) => {
                            const sportA =
                              sports.find((s) => s.value === a)?.label || a;
                            const sportB =
                              sports.find((s) => s.value === b)?.label || b;
                            return sportA.localeCompare(sportB);
                          });
                          setSelectedSports(sortedSports);
                        }
                      }
                    }}
                    onAddInterest={(activityTitle) => {
                      if (!selectedInterests.includes(activityTitle)) {
                        setSelectedInterests(
                          [...selectedInterests, activityTitle].sort((a, b) =>
                            a.localeCompare(b)
                          )
                        );
                      }
                    }}
                  />
                );
              })}
            </div>
          </CardContent>
        ) : (
          <CardContent className="text-center py-8">
            <div className="text-gray-500">
              {loading
                ? "Loading universities..."
                : 'Configure your dataset filters and click "Load University Data" to get started.'}
            </div>
          </CardContent>
        )}
      </Card>

      {/* How It Works Dialog */}
      {showExplanationDialog && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b p-4 flex items-center justify-between">
              <h2 className="text-xl font-bold text-gray-900">
                How the Recommendation Engine Works
              </h2>
              <button
                onClick={() => setShowExplanationDialog(false)}
                className="p-2 hover:bg-gray-100 rounded-full transition-colors"
              >
                <X className="h-5 w-5 text-gray-500" />
              </button>
            </div>

            <div className="p-6 space-y-8">
              {/* Overview */}
              <section className="space-y-4">
                <h3 className="text-lg font-semibold text-gray-900 border-b pb-2">
                  🎯 Overview
                </h3>
                <p className="text-gray-700">
                  Our recommendation engine uses a sophisticated 3-part weighted
                  scoring system to match you with universities. Each university
                  receives a score from 0-100% based on how well it aligns with
                  your preferences.
                </p>
                <div className="grid grid-cols-3 gap-4 mt-4">
                  <div className="bg-blue-50 p-4 rounded-lg text-center">
                    <div className="text-2xl font-bold text-blue-600">{Math.round(WEIGHTS.sections.academic * 100)}%</div>
                    <div className="text-sm text-blue-800">
                      Academic Profile
                    </div>
                  </div>
                  <div className="bg-green-50 p-4 rounded-lg text-center">
                    <div className="text-2xl font-bold text-green-600">{Math.round(WEIGHTS.sections.institutional * 100)}%</div>
                    <div className="text-sm text-green-800">
                      Institutional & Personal Preferences
                    </div>
                  </div>
                  <div className="bg-purple-50 p-4 rounded-lg text-center">
                    <div className="text-2xl font-bold text-purple-600">
                      {Math.round(WEIGHTS.sections.activities * 100)}%
                    </div>
                    <div className="text-sm text-purple-800">
                      Activities & Sports
                    </div>
                  </div>
                </div>
              </section>

              {/* Academic Scoring */}
              <section className="space-y-4">
                <h3 className="text-lg font-semibold text-gray-900 border-b pb-2">
                  📚 Academic Profile Scoring ({Math.round(WEIGHTS.sections.academic * 100)}%)
                </h3>
                <div className="space-y-3">
                  <div className="bg-gray-50 p-4 rounded-lg">
                    <h4 className="font-medium text-gray-900 mb-2">
                      1. GPA Requirements ({Math.round(WEIGHTS.academic.gpa * 100)}% of academic score)
                    </h4>
                    <p className="text-sm text-gray-700">
                      Your GPA is compared against the university's minimum GPA
                      or 25th percentile GPA requirement. You get full points if
                      you meet or exceed the requirement, zero points otherwise.
                    </p>
                  </div>

                  <div className="bg-gray-50 p-4 rounded-lg">
                    <h4 className="font-medium text-gray-900 mb-2">
                      2. Test Scores ({Math.round(WEIGHTS.academic.tests * 100)}% of academic score)
                    </h4>
                    <p className="text-sm text-gray-700">
                      Your SAT or ACT scores are compared against university
                      requirements. You need to meet either SAT OR ACT
                      requirements (not both) to get full points. The system
                      uses minimum requirements or 25th percentile scores.
                    </p>
                  </div>

                  <div className="bg-gray-50 p-4 rounded-lg">
                    <h4 className="font-medium text-gray-900 mb-2">
                      3. Major Matching ({Math.round(WEIGHTS.academic.majors * 100)}% of academic score)
                    </h4>
                    <p className="text-sm text-gray-700">
                      Uses sophisticated CIP (Classification of Instructional
                      Programs) code matching. If you select "Computer Science"
                      as a major, the system finds all university programs with
                      CIP codes starting with "11" (Computer/Information
                      Sciences).
                      <strong>
                        {" "}
                        Empty major selection = no match (0 points).
                      </strong>
                    </p>
                  </div>

                  <div className="bg-gray-50 p-4 rounded-lg">
                    <h4 className="font-medium text-gray-900 mb-2">
                      4. Course Rigor ({Math.round(WEIGHTS.academic.courseRigor * 100)}% of academic score)
                    </h4>
                    <p className="text-sm text-gray-700">
                      If you indicate that you've taken rigorous courses (AP, IB, 
                      Honors), the system matches this with universities that value 
                      or require course rigor. This demonstrates academic challenge 
                      and readiness for college-level work.
                    </p>
                  </div>
                </div>
              </section>

              {/* Institutional Scoring */}
              <section className="space-y-4">
                <h3 className="text-lg font-semibold text-gray-900 border-b pb-2">
                  🏫 Institutional & Personal Preferences ({Math.round(WEIGHTS.sections.institutional * 100)}%)
                </h3>
                <div className="space-y-3">
                  <div className="bg-gray-50 p-4 rounded-lg">
                    <h4 className="font-medium text-gray-900 mb-2">
                      Geographic & Setting Preferences
                    </h4>
                    <ul className="text-sm text-gray-700 space-y-1 ml-4 list-disc">
                      <li>
                        <strong>States ({Math.round(WEIGHTS.institutional.states * 100)}%):</strong> Empty selection = matches
                        all states. Selected states must match exactly.
                      </li>
                      <li>
                        <strong>Campus Setting ({Math.round(WEIGHTS.institutional.campusSetting * 100)}%):</strong> Empty selection =
                        matches all. Options: Urban, Suburban, Rural.
                      </li>
                      <li>
                        <strong>School Size ({Math.round(WEIGHTS.institutional.schoolSize * 100)}%):</strong> Empty selection =
                        matches all. Calculated from enrollment numbers.
                      </li>
                      <li>
                        <strong>School Type ({Math.round(WEIGHTS.institutional.schoolType * 100)}%):</strong> Empty selection =
                        matches all. Options: Public, Private, etc.
                      </li>
                    </ul>
                  </div>
                </div>
              </section>

              {/* Activities Scoring */}
              <section className="space-y-4">
                <h3 className="text-lg font-semibold text-gray-900 border-b pb-2">
                  🎭 Activities & Sports ({Math.round(WEIGHTS.sections.activities * 100)}%)
                </h3>
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-gray-50 p-4 rounded-lg">
                    <h4 className="font-medium text-gray-900 mb-2">
                      {LABELS.activities.extracurriculars()}
                    </h4>
                    <p className="text-sm text-gray-700">
                      <strong>Empty selection = no match (0 points).</strong>{" "}
                      Selected activities must be offered by the university.
                      Uses exact name matching with the university's
                      extracurricular offerings.
                    </p>
                  </div>

                  <div className="bg-gray-50 p-4 rounded-lg">
                    <h4 className="font-medium text-gray-900 mb-2">
                      {LABELS.activities.sports()}
                    </h4>
                    <p className="text-sm text-gray-700">
                      <strong>Empty selection = no match (0 points).</strong>{" "}
                      Selected sports must be offered by the university. Uses
                      exact matching against the university's athletic programs.
                    </p>
                  </div>
                </div>
              </section>

              {/* Classification System */}
              <section className="space-y-4">
                <h3 className="text-lg font-semibold text-gray-900 border-b pb-2">
                  🎯 Classification System
                </h3>
                <p className="text-gray-700 mb-4">
                  Based on your total matching percentage, universities are
                  classified into four categories:
                </p>
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-green-50 border border-green-200 p-4 rounded-lg">
                    <div className="flex items-center gap-2 mb-2">
                      <Badge className="bg-green-100 text-green-800">
                        Match
                      </Badge>
                      <span className="font-semibold">{`${Math.round(CLASSIFICATION_THRESHOLDS.match * 100)}%`}</span>
                    </div>
                    <p className="text-sm text-gray-700">
                      Perfect alignment with all your preferences and
                      requirements.
                    </p>
                  </div>

                  <div className="bg-blue-50 border border-blue-200 p-4 rounded-lg">
                    <div className="flex items-center gap-2 mb-2">
                      <Badge className="bg-blue-100 text-blue-800">
                        Safety
                      </Badge>
                      <span className="font-semibold">{`${Math.round(CLASSIFICATION_THRESHOLDS.safetyMin * 100)}-99%`}</span>
                    </div>
                    <p className="text-sm text-gray-700">
                      Strong match with high likelihood of admission and
                      satisfaction.
                    </p>
                  </div>

                  <div className="bg-yellow-50 border border-yellow-200 p-4 rounded-lg">
                    <div className="flex items-center gap-2 mb-2">
                      <Badge className="bg-yellow-100 text-yellow-800">
                        Target
                      </Badge>
                      <span className="font-semibold">{`${Math.round(CLASSIFICATION_THRESHOLDS.targetMin * 100)}-79%`}</span>
                    </div>
                    <p className="text-sm text-gray-700">
                      Moderate match with some misalignment in preferences.
                    </p>
                  </div>

                  <div className="bg-red-50 border border-red-200 p-4 rounded-lg">
                    <div className="flex items-center gap-2 mb-2">
                      <Badge className="bg-red-100 text-red-800">Reach</Badge>
                      <span className="font-semibold">{`<${Math.round(CLASSIFICATION_THRESHOLDS.reachMax * 100)}%`}</span>
                    </div>
                    <p className="text-sm text-gray-700">
                      Significant misalignment or challenging admission
                      requirements.
                    </p>
                  </div>
                </div>
              </section>

              {/* Key Behaviors */}
              <section className="space-y-4">
                <h3 className="text-lg font-semibold text-gray-900 border-b pb-2">
                  ⚠️ Important Behaviors
                </h3>
                <div className="bg-amber-50 border border-amber-200 p-4 rounded-lg">
                  <h4 className="font-medium text-amber-800 mb-2">
                    Empty Selections:
                  </h4>
                  <ul className="text-sm text-amber-700 space-y-1 ml-4 list-disc">
                    <li>
                      <strong>Majors, Activities, Sports:</strong> Empty = 0
                      points (no match)
                    </li>
                    <li>
                      <strong>
                        States, Campus Settings, School Size/Type:
                      </strong>{" "}
                      Empty = matches all (full points)
                    </li>
                  </ul>
                </div>

                <div className="bg-blue-50 border border-blue-200 p-4 rounded-lg">
                  <h4 className="font-medium text-blue-800 mb-2">
                    Smart Matching:
                  </h4>
                  <ul className="text-sm text-blue-700 space-y-1 ml-4 list-disc">
                    <li>
                      CIP code prefix matching groups related academic programs
                      intelligently
                    </li>
                    <li>
                      Test scores are OR-based (meet either SAT OR ACT
                      requirements)
                    </li>
                    <li>
                      All matching is case-insensitive for user-friendliness
                    </li>
                  </ul>
                </div>
              </section>

              {/* Tips */}
              <section className="space-y-4">
                <h3 className="text-lg font-semibold text-gray-900 border-b pb-2">
                  💡 Pro Tips
                </h3>
                <div className="grid grid-cols-1 gap-3">
                  <div className="bg-green-50 p-3 rounded border-l-4 border-green-400">
                    <p className="text-sm text-green-800">
                      <strong>For More Matches:</strong> Leave institutional
                      preferences (states, campus settings) empty to cast a
                      wider net.
                    </p>
                  </div>
                  <div className="bg-blue-50 p-3 rounded border-l-4 border-blue-400">
                    <p className="text-sm text-blue-800">
                      <strong>For Quality Matches:</strong> Be specific about
                      majors, activities, and sports that matter most to you.
                    </p>
                  </div>
                  <div className="bg-purple-50 p-3 rounded border-l-4 border-purple-400">
                    <p className="text-sm text-purple-800">
                      <strong>Academic vs. Fit:</strong> Academic profile ({WEIGHTS.sections.academic * 100}%)
                      focuses on admissions likelihood, while activities ({WEIGHTS.sections.activities * 100}%)
                      focus on campus life fit.
                    </p>
                  </div>
                </div>
              </section>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
