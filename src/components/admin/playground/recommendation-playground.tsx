"use client";

import { useState, useCallback, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { CheckCircle, XCircle, AlertTriangle, Loader2, Search, X } from "lucide-react";
import toast from "react-hot-toast";

import type {
  UniversityData,
  PlaygroundDatasetFilter,
  PlaygroundResponse,
  PlaygroundAcademicProfile,
  PlaygroundStudentPreferences
} from "@/types/playground";

interface Theme {
  category: string;
  theme: string;
  common_titles: string[];
  description: string;
  cip_codes: string[];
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

interface RecommendationResult extends UniversityData {
  academic_score: number;
  overall_score: number;
  classification: 'Match' | 'Safety' | 'Target' | 'Reach';
  requirements_met: {
    gpa: boolean;
    sat: boolean;
    act: boolean;
  };
}

const SCORING_WEIGHTS = {
  gpa_requirement: 25,
  test_scores: 20,
  major_match: 20,
  course_rigor: 10,
  location_match: 10,
  campus_size: 5,
  campus_setting: 5,
  school_type: 5
};

const CLASSIFICATION_THRESHOLDS = {
  SAFETY_MIN: 80,
  TARGET_MIN: 60,
  MATCH_MIN: 90
};

const US_STATES = [
  "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "FL", "GA",
  "HI", "ID", "IL", "IN", "IA", "KS", "KY", "LA", "ME", "MD",
  "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ",
  "NM", "NY", "NC", "ND", "OH", "OK", "OR", "PA", "RI", "SC",
  "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY"
];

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
  { value: "WY", label: "Wyoming" }
];

const CAMPUS_SETTINGS = [
  { value: "urban", label: "Urban" },
  { value: "suburban", label: "Suburban" },
  { value: "rural", label: "Rural" }
];

const SCHOOL_SIZES = [
  { value: "small", label: "Small (< 2,000 students)" },
  { value: "medium", label: "Medium (2,000 - 15,000 students)" },
  { value: "large", label: "Large (> 15,000 students)" }
];

const SCHOOL_TYPES = [
  { value: "public", label: "Public" },
  { value: "private", label: "Private" }
];

const STUDENT_PRESETS = [
  {
    name: "High Achiever",
    profile: { gpa: 4.0, sat_composite: 1500, act_composite: 34 },
    description: "Top-tier student targeting elite universities"
  },
  {
    name: "Strong Student",
    profile: { gpa: 3.7, sat_composite: 1350, act_composite: 30 },
    description: "Above-average student with good test scores"
  },
  {
    name: "Average Student",
    profile: { gpa: 3.2, sat_composite: 1100, act_composite: 24 },
    description: "Typical student seeking balanced options"
  },
  {
    name: "Developing Student",
    profile: { gpa: 2.8, sat_composite: 950, act_composite: 20 },
    description: "Student focused on growth and opportunity"
  }
];

const STATE_FILTER_PRESETS = [
  { name: "Florida Universities", type: "state" as const, value: "FL" },
  { name: "California Universities", type: "state" as const, value: "CA" },
  { name: "Texas Universities", type: "state" as const, value: "TX" },
  { name: "New York Universities", type: "state" as const, value: "NY" }
];

export default function RecommendationPlayground() {
  // Dataset Filter State
  const [filterType, setFilterType] = useState<"state" | "group" | "wildcard">("state");
  const [filterValue, setFilterValue] = useState<string>("FL");
  const [maxUniversities, setMaxUniversities] = useState<number>(50);

  // Student Profile State
  const [studentProfile, setStudentProfile] = useState<StudentProfile>({
    gpa: 3.5,
    sat_composite: 1200,
    act_composite: 26
  });

  // Data State
  const [universities, setUniversities] = useState<UniversityData[]>([]);
  const [recommendations, setRecommendations] = useState<RecommendationResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [universityGroups, setUniversityGroups] = useState<{value: string, label: string}[]>([]);
  const [themes, setThemes] = useState<Theme[]>([]);
  const [selectedMajors, setSelectedMajors] = useState<string[]>([]);
  const [interests, setInterests] = useState<Interest[]>([]);
  const [selectedInterests, setSelectedInterests] = useState<string[]>([]);

  // Institutional & Personal Preferences State
  const [selectedStates, setSelectedStates] = useState<string[]>([]);
  const [campusSetting, setCampusSetting] = useState<string>("");
  const [schoolSize, setSchoolSize] = useState<string>("");
  const [schoolType, setSchoolType] = useState<string>("");

  // Compute dynamic filter presets
  const filterPresets = useMemo(() => {
    const groupPresets = universityGroups.slice(0, 4).map(group => ({
      name: group.label,
      type: "group" as const,
      value: group.value
    }));

    return [...STATE_FILTER_PRESETS, ...groupPresets];
  }, [universityGroups]);

  // Calculate recommendations from raw university data
  const calculateRecommendations = useCallback((
    universityData: UniversityData[],
    profile: StudentProfile
  ): RecommendationResult[] => {
    return universityData.map(university => {
      // Check requirements
      const gpaRequirement = university.min_gpa || university.gpa_25th || 0;
      const satRequirement = university.min_sat || university.sat_25th || 0;
      const actRequirement = university.min_act || university.act_25th || 0;

      const requirements_met = {
        gpa: profile.gpa >= gpaRequirement,
        sat: profile.sat_composite >= satRequirement,
        act: profile.act_composite >= actRequirement
      };

      // Calculate academic score
      let academic_score = 0;
      if (requirements_met.gpa) academic_score += SCORING_WEIGHTS.gpa_requirement;
      if (requirements_met.sat || requirements_met.act) academic_score += SCORING_WEIGHTS.test_scores;

      // For now, assume other matches are neutral (could be enhanced)
      const overall_score = academic_score;

      // Determine classification based on score and requirements
      let classification: RecommendationResult['classification'];
      if (overall_score >= CLASSIFICATION_THRESHOLDS.MATCH_MIN && requirements_met.gpa && (requirements_met.sat || requirements_met.act)) {
        classification = 'Match';
      } else if (overall_score >= CLASSIFICATION_THRESHOLDS.SAFETY_MIN) {
        classification = 'Safety';
      } else if (overall_score >= CLASSIFICATION_THRESHOLDS.TARGET_MIN) {
        classification = 'Target';
      } else {
        classification = 'Reach';
      }

      return {
        ...university,
        academic_score,
        overall_score,
        classification,
        requirements_met
      };
    }).sort((a, b) => b.overall_score - a.overall_score);
  }, []);

  // Load university data from backend
  const loadUniversityData = useCallback(async () => {
    setLoading(true);
    try {
      const filter: PlaygroundDatasetFilter = {
        type: filterType,
        value: filterValue
      };

      const requestData = {
        academic_profile: studentProfile as PlaygroundAcademicProfile,
        preferences: {
          majors: [],
          preferred_states: [],
          school_size_preferences: [],
          athletics_interests: [],
          extracurricular_interests: []
        } as PlaygroundStudentPreferences,
        dataset_filter: filter,
        max_universities: maxUniversities
      };

      const response = await fetch('/api/playground/analyze', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestData),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const result = await response.json();

      if (result.data) {
        const data: PlaygroundResponse = result.data;
        setUniversities(data.universities);
        const newRecommendations = calculateRecommendations(data.universities, studentProfile);
        setRecommendations(newRecommendations);

        toast.success(`Loaded ${data.universities.length} universities`);
      } else {
        throw new Error(result.error || 'Unknown error');
      }
    } catch (error) {
      console.error('Error loading university data:', error);
      toast.error('Failed to load university data');
      setUniversities([]);
      setRecommendations([]);
    } finally {
      setLoading(false);
    }
  }, [filterType, filterValue, maxUniversities, studentProfile, calculateRecommendations]);

  // Recalculate recommendations when student profile changes
  useEffect(() => {
    if (universities.length > 0) {
      const newRecommendations = calculateRecommendations(universities, studentProfile);
      setRecommendations(newRecommendations);
    }
  }, [studentProfile, universities, calculateRecommendations]);

  // Preset handlers
  const applyStudentPreset = (preset: typeof STUDENT_PRESETS[0]) => {
    setStudentProfile(preset.profile);
    toast.success(`Applied ${preset.name} profile`);
  };

  const applyFilterPreset = (preset: { name: string; type: "state" | "group"; value: string }) => {
    setFilterType(preset.type);
    setFilterValue(preset.value);
    toast.success(`Applied ${preset.name} filter`);
  };

  // Load university groups from API
  const loadUniversityGroups = useCallback(async () => {
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/university/university-groups`);
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      const groups = await response.json();

      // Transform the groups data to match the expected format
      const formattedGroups = groups.map((group: string) => ({
        value: group.toLowerCase().replace(/\s+/g, '_'),
        label: group
      }));

      setUniversityGroups(formattedGroups);
    } catch (error) {
      console.error('Error loading university groups:', error);
      // Fallback to basic groups if API fails
      setUniversityGroups([
        { value: "ivy_league", label: "Ivy League" },
        { value: "r1", label: "R1 - Research Universities" },
        { value: "liberal_arts", label: "Liberal Arts Colleges" },
        { value: "hbcu", label: "HBCU" }
      ]);
    }
  }, []);

  const loadThemes = useCallback(async () => {
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/themes/new`);
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      const themesData = await response.json();
      setThemes(themesData);
    } catch (error) {
      console.error('Error loading themes:', error);
      // Fallback themes if API fails
      setThemes([
        { category: "Engineering", theme: "Computer Science", common_titles: ["Computer Science"], description: "Computing and software development", cip_codes: ["11.0701"] },
        { category: "Business", theme: "Business Administration", common_titles: ["Business Administration"], description: "General business management", cip_codes: ["52.0201"] },
        { category: "Health", theme: "Pre-Medicine", common_titles: ["Pre-Medicine"], description: "Pre-professional medical track", cip_codes: ["51.1201"] }
      ]);
    }
  }, []);

  const loadInterests = useCallback(async () => {
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/interests/`);
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      const interestsData = await response.json();
      setInterests(interestsData);
    } catch (error) {
      console.error('Error loading interests:', error);
      // Fallback interests if API fails
      setInterests([
        { id: "1", name: "Debate and Public Speaking" },
        { id: "2", name: "Student Government" },
        { id: "3", name: "Community Service" },
        { id: "4", name: "Music and Arts" },
        { id: "5", name: "Sports and Athletics" }
      ]);
    }
  }, []);

  // Load groups, themes, and interests on component mount
  useEffect(() => {
    loadUniversityGroups();
    loadThemes();
    loadInterests();
  }, [loadUniversityGroups, loadThemes, loadInterests]);

  // Filter recommendations based on search
  const filteredRecommendations = useMemo(() => {
    if (!searchTerm) return recommendations;

    return recommendations.filter(rec =>
      rec.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      rec.state?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      rec.city?.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [recommendations, searchTerm]);

  const getClassificationColor = (classification: string) => {
    switch (classification) {
      case 'Match': return 'bg-green-100 text-green-800';
      case 'Safety': return 'bg-blue-100 text-blue-800';
      case 'Target': return 'bg-yellow-100 text-yellow-800';
      case 'Reach': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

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
                <Select value={filterType} onValueChange={(value: "state" | "group" | "wildcard") => setFilterType(value)}>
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
                      {US_STATES.map(state => (
                        <SelectItem key={state} value={state}>{state}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : filterType === "group" ? (
                  <Select value={filterValue} onValueChange={setFilterValue}>
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {universityGroups.map(group => (
                        <SelectItem key={group.value} value={group.value}>{group.label}</SelectItem>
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
                <Label className="text-xs">Max Universities</Label>
                <Input
                  type="number"
                  value={maxUniversities}
                  onChange={(e) => setMaxUniversities(parseInt(e.target.value) || 50)}
                  min={1}
                  max={500}
                  className="h-8 text-xs"
                />
              </div>

              <Button onClick={loadUniversityData} disabled={loading} className="h-8 text-xs px-4">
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
            <div className="w-48">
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
            <div className="w-full">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {/* Section 1: Academic Profile */}
                <div className="space-y-3">
                  <Label className="text-xs font-medium">1. Academic Profile</Label>
                  <div className="border rounded-lg p-3">
                    <div className="grid grid-cols-3 gap-3 mb-3">
                      <div>
                        <Label className="text-xs">GPA</Label>
                        <Input
                          type="number"
                          value={studentProfile.gpa}
                          onChange={(e) => setStudentProfile(prev => ({
                            ...prev,
                            gpa: parseFloat(e.target.value) || 0
                          }))}
                          min={0}
                          max={4.0}
                          step={0.1}
                          className="h-6 text-xs font-semibold"
                        />
                      </div>
                      <div>
                        <Label className="text-xs">SAT</Label>
                        <Input
                          type="number"
                          value={studentProfile.sat_composite}
                          onChange={(e) => setStudentProfile(prev => ({
                            ...prev,
                            sat_composite: parseInt(e.target.value) || 0
                          }))}
                          min={400}
                          max={1600}
                          className="h-6 text-xs font-semibold"
                        />
                      </div>
                      <div>
                        <Label className="text-xs">ACT</Label>
                        <Input
                          type="number"
                          value={studentProfile.act_composite}
                          onChange={(e) => setStudentProfile(prev => ({
                            ...prev,
                            act_composite: parseInt(e.target.value) || 0
                          }))}
                          min={1}
                          max={36}
                          className="h-6 text-xs font-semibold"
                        />
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div>
                        <Label className="text-xs">Preferred Majors (Multi-select)</Label>
                        <Select onValueChange={(value) => {
                          if (!selectedMajors.includes(value)) {
                            setSelectedMajors([...selectedMajors, value]);
                          }
                        }}>
                          <SelectTrigger className="h-7 text-xs">
                            <SelectValue placeholder="Select majors" />
                          </SelectTrigger>
                          <SelectContent>
                            {themes.map((theme, index) => (
                              <SelectItem key={index} value={theme.theme}>
                                {theme.theme} {theme.cip_codes && theme.cip_codes.length > 0 && `(${theme.cip_codes[0]})`}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        {selectedMajors.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-2">
                            {selectedMajors.map((major, index) => (
                              <Badge key={index} variant="secondary" className="text-xs">
                                {major}
                                <X
                                  className="h-3 w-3 ml-1 cursor-pointer"
                                  onClick={() => setSelectedMajors(selectedMajors.filter(m => m !== major))}
                                />
                              </Badge>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center space-x-2">
                        <input
                          type="checkbox"
                          id="isRigor"
                          className="h-3 w-3"
                        />
                        <Label htmlFor="isRigor" className="text-xs">Is Rigor</Label>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Section 2: Institutional & Personal Preferences */}
                <div className="space-y-3">
                  <Label className="text-xs font-medium">2. Institutional & Personal Preferences</Label>
                  <div className="border rounded-lg p-3">
                    <div className="space-y-3">
                      {/* States Multi-select */}
                      <div>
                        <Label className="text-xs">States (Multi-select)</Label>
                        <Select onValueChange={(value) => {
                          if (!selectedStates.includes(value)) {
                            setSelectedStates([...selectedStates, value]);
                          }
                        }}>
                          <SelectTrigger className="h-7 text-xs">
                            <SelectValue placeholder="Select states" />
                          </SelectTrigger>
                          <SelectContent>
                            {US_STATES_FULL.map((state) => (
                              <SelectItem key={state.value} value={state.value}>
                                {state.label} ({state.value})
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        {selectedStates.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-2">
                            {selectedStates.map((state, index) => {
                              const stateLabel = US_STATES_FULL.find(s => s.value === state)?.label || state;
                              return (
                                <Badge key={index} variant="secondary" className="text-xs">
                                  {stateLabel}
                                  <X
                                    className="h-3 w-3 ml-1 cursor-pointer"
                                    onClick={() => setSelectedStates(selectedStates.filter(s => s !== state))}
                                  />
                                </Badge>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* Campus Setting */}
                      <div>
                        <Label className="text-xs">Campus Setting</Label>
                        <Select value={campusSetting} onValueChange={setCampusSetting}>
                          <SelectTrigger className="h-7 text-xs">
                            <SelectValue placeholder="Select campus setting" />
                          </SelectTrigger>
                          <SelectContent>
                            {CAMPUS_SETTINGS.map((setting) => (
                              <SelectItem key={setting.value} value={setting.value}>
                                {setting.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      {/* School Size */}
                      <div>
                        <Label className="text-xs">School Size</Label>
                        <Select value={schoolSize} onValueChange={setSchoolSize}>
                          <SelectTrigger className="h-7 text-xs">
                            <SelectValue placeholder="Select school size" />
                          </SelectTrigger>
                          <SelectContent>
                            {SCHOOL_SIZES.map((size) => (
                              <SelectItem key={size.value} value={size.value}>
                                {size.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      {/* School Type */}
                      <div>
                        <Label className="text-xs">School Type</Label>
                        <Select value={schoolType} onValueChange={setSchoolType}>
                          <SelectTrigger className="h-7 text-xs">
                            <SelectValue placeholder="Select school type" />
                          </SelectTrigger>
                          <SelectContent>
                            {SCHOOL_TYPES.map((type) => (
                              <SelectItem key={type.value} value={type.value}>
                                {type.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </div>
                </div>
                
                {/* Section 3: Non Academic Interests */}
                <div className="space-y-3">
                  <Label className="text-xs font-medium">3. Non Academic Interests</Label>
                  <div className="border rounded-lg p-3">
                    <div>
                      <Label className="text-xs">Interests (Multi-select)</Label>
                      <Select onValueChange={(value) => {
                        if (!selectedInterests.includes(value)) {
                          setSelectedInterests([...selectedInterests, value]);
                        }
                      }}>
                        <SelectTrigger className="h-7 text-xs">
                          <SelectValue placeholder="Select interests" />
                        </SelectTrigger>
                        <SelectContent>
                          {interests.map((interest) => (
                            <SelectItem key={interest.id} value={interest.name}>
                              {interest.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {selectedInterests.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-2">
                          {selectedInterests.map((interest, index) => (
                            <Badge key={index} variant="secondary" className="text-xs">
                              {interest}
                              <X
                                className="h-3 w-3 ml-1 cursor-pointer"
                                onClick={() => setSelectedInterests(selectedInterests.filter(i => i !== interest))}
                              />
                            </Badge>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>


                {/* Section 4: Athletic Preference */}
                <div className="space-y-3">
                  <Label className="text-xs font-medium">4. Athletic Preference</Label>
                  <div className="space-y-2">
                    <div>
                      <Label className="text-xs">Sport</Label>
                      <Input
                        placeholder="e.g., Basketball"
                        className="h-7 text-xs"
                      />
                    </div>
                    {recommendations.length > 0 && (
                      <div className="text-xs text-gray-600 mt-3">
                        <div className="font-medium mb-1">Summary</div>
                        <div>Total: {recommendations.length}</div>
                        <div>Match: {recommendations.filter(r => r.classification === 'Match').length} • Safety: {recommendations.filter(r => r.classification === 'Safety').length}</div>
                        <div>Target: {recommendations.filter(r => r.classification === 'Target').length} • Reach: {recommendations.filter(r => r.classification === 'Reach').length}</div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Search and Results */}
      {recommendations.length > 0 && (
        <Card>
          <CardHeader className="pb-2 pt-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">
                {filteredRecommendations.length} Universities
              </CardTitle>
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
          </CardHeader>
          <CardContent className="p-0">
            {/* Compact Table Header */}
            <div className="grid grid-cols-12 gap-2 p-2 bg-gray-50 border-b text-xs font-medium text-gray-700">
              <div className="col-span-3">University</div>
              <div className="col-span-2">Requirements</div>
              <div className="col-span-3">Programs</div>
              <div className="col-span-2">Stats</div>
              <div className="col-span-2">Score</div>
            </div>

            {/* Compact University Rows */}
            <div className="divide-y">
              {filteredRecommendations.map((university) => (
                  <div
                    key={university.id}
                    className="grid grid-cols-12 gap-2 p-2 hover:bg-gray-50 text-sm"
                  >
                    {/* Column 1: University Name and Status */}
                    <div className="col-span-3">
                      <div className="font-medium text-sm truncate">{university.name}</div>
                      <Badge
                        variant={university.status === 'active' ? 'default' : 'secondary'}
                        className="text-xs px-1 mb-1"
                      >
                        {university.status || 'N/A'}
                      </Badge>
                      <div className="text-xs text-gray-500">{university.city}, {university.state}</div>
                      {university.classification && (
                        <Badge className={`text-xs ${getClassificationColor(university.classification)}`}>
                          {university.classification}
                        </Badge>
                      )}
                    </div>

                    {/* Column 2: Academic Requirements */}
                    <div className="col-span-2 text-xs space-y-0.5 text-gray-600">
                      <div>Min GPA: {university.min_gpa?.toFixed(1) || "N/A"}</div>
                      <div>Min SAT: {university.min_sat || "N/A"}</div>
                      <div>Min ACT: {university.min_act || "N/A"}</div>
                      <div>Test Optional: {university.sat_optional ? "Yes" : "No"}</div>
                      <div>Rigor: {university.is_rigor ? "Yes" : "No"}</div>
                    </div>

                    {/* Column 3: Scrollable Programs List */}
                    <div className="col-span-3">
                      <div className="max-h-20 overflow-y-auto text-xs text-gray-600 space-y-0.5 pr-1">
                        {university.programs && university.programs.length > 0 ? (
                          university.programs.map((program, index) => (
                            <div key={program.id || index} className="truncate">
                              • {program.title} {program.cip_code && `(${program.cip_code})`}
                            </div>
                          ))
                        ) : (
                          <div className="text-gray-400">No programs</div>
                        )}
                      </div>
                    </div>

                    {/* Stats - Compact */}
                    <div className="col-span-2 text-xs space-y-0.5">
                      {university.admission_rate && (
                        <div>Adm Rate: {(university.admission_rate).toFixed(0)}%</div>
                      )}
                      <div>Enrollment: {Math.round(university.enrollment / 1000)}K</div>
                      <div>Athletics: {university.athletics?.length || 0}</div>
                    </div>

                    {/* Score - Compact */}
                    <div className="col-span-2 text-xs">
                      <div className="font-medium text-blue-600">{university.overall_score}</div>
                      <div className="text-gray-500 text-xs">{university.academic_score}</div>
                    </div>
                  </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {!loading && recommendations.length === 0 && universities.length === 0 && (
        <Card>
          <CardContent className="text-center py-8">
            <div className="text-gray-500">
              Configure your dataset filters and click "Load University Data" to get started.
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}