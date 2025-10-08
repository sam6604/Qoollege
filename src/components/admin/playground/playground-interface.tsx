"use client";

import { useState, useRef } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Loader2, AlertCircle } from "lucide-react";

import PlaygroundForm, { type PlaygroundFormRef } from "./playground-form";
import UniversityResults from "./university-results";
import { playgroundAnalyze } from "@/lib/api/playground";
import { Button } from "@/components/ui/button";

import type {
  PlaygroundRequest,
  PlaygroundResponse,
  PlaygroundError
} from "@/types/playground";

// Preset configurations for quick testing
const PRESET_CONFIGURATIONS = [
  {
    id: "high-achiever",
    title: "High Achiever",
    description: "Top student profile with excellent academics",
    icon: "🎓",
    config: {
      academic_profile: {
        gpa: 3.9,
        sat_composite: 1520,
        act_composite: 34,
        class_rank_percentile: 95
      },
      preferences: {
        majors: ["Computer Science", "Engineering"],
        preferred_states: ["CA", "MA", "NY"],
        school_size_preferences: ["Large"],
        athletics_interests: [],
        extracurricular_interests: ["Honor Society", "Academic Research", "Student Government"]
      },
      dataset_filter: {
        type: "group" as const,
        value: "R1"
      },
      max_universities: 25
    }
  },
  {
    id: "average-student",
    title: "Average Student",
    description: "Typical student profile with moderate scores",
    icon: "📚",
    config: {
      academic_profile: {
        gpa: 3.3,
        sat_composite: 1150,
        act_composite: 24,
        class_rank_percentile: 60
      },
      preferences: {
        majors: ["Business", "Psychology"],
        preferred_states: ["FL", "TX", "NC"],
        school_size_preferences: ["Medium"],
        athletics_interests: ["Basketball"],
        extracurricular_interests: ["Community Service", "Drama/Theater"]
      },
      dataset_filter: {
        type: "state" as const,
        value: "FL"
      },
      max_universities: 50
    }
  },
  {
    id: "liberal-arts",
    title: "Liberal Arts Focus",
    description: "Student interested in liberal arts colleges",
    icon: "🎨",
    config: {
      academic_profile: {
        gpa: 3.6,
        sat_composite: 1320,
        act_composite: 28,
        class_rank_percentile: 75
      },
      preferences: {
        majors: ["English", "History", "Philosophy"],
        preferred_states: ["VT", "MA", "CT"],
        school_size_preferences: ["Small"],
        athletics_interests: ["Tennis"],
        extracurricular_interests: ["Literary Magazine", "Debate Club", "Drama/Theater"]
      },
      dataset_filter: {
        type: "group" as const,
        value: "liberal_arts"
      },
      max_universities: 30
    }
  },
  {
    id: "florida-student",
    title: "Florida Student",
    description: "Student focused on Florida universities",
    icon: "🏖️",
    config: {
      academic_profile: {
        gpa: 3.5,
        sat_composite: 1250,
        act_composite: 27,
        class_rank_percentile: 70
      },
      preferences: {
        majors: ["Business", "Engineering", "Medicine"],
        preferred_states: ["FL"],
        school_size_preferences: ["Large", "Medium"],
        athletics_interests: ["Football", "Basketball"],
        extracurricular_interests: ["Student Government", "Community Service"]
      },
      dataset_filter: {
        type: "state" as const,
        value: "FL"
      },
      max_universities: 50
    }
  },
  {
    id: "stem-explorer",
    title: "STEM Explorer",
    description: "Science and technology focused student",
    icon: "🔬",
    config: {
      academic_profile: {
        gpa: 3.7,
        sat_composite: 1420,
        act_composite: 31,
        class_rank_percentile: 80
      },
      preferences: {
        majors: ["Biology", "Chemistry", "Mathematics"],
        preferred_states: ["CA", "MA", "WA"],
        school_size_preferences: ["Large"],
        athletics_interests: ["Swimming"],
        extracurricular_interests: ["Science Olympiad", "Robotics", "Math Club"]
      },
      dataset_filter: {
        type: "group" as const,
        value: "R1"
      },
      max_universities: 40
    }
  }
];

export default function PlaygroundInterface() {
  const [results, setResults] = useState<PlaygroundResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const formRef = useRef<PlaygroundFormRef>(null);

  const handleAnalyze = async (request: PlaygroundRequest) => {
    try {
      setLoading(true);
      setError(null);
      setResults(null);

      const response = await playgroundAnalyze(request);
      console.log('Playground API Response:', response);
      if (response?.universities?.length > 0) {
        console.log('First university data:', response.universities[0]);
      }
      setResults(response);
    } catch (err) {
      console.error("Playground analysis error:", err);

      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("An unexpected error occurred during analysis");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setResults(null);
    setError(null);
  };

  const handlePresetSelect = (config: any) => {
    if (formRef.current) {
      formRef.current.handlePresetSelect(config);
    }
  };

  return (
    <div className="space-y-2">
      {/* Error Display */}
      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Main Layout - Left: Presets, Right: Configuration */}
      <div className="grid grid-cols-12 gap-1 mb-2">
        {/* Presets - Left Column */}
        <div className="col-span-2">
          <Card className="h-fit">
            <CardHeader className="pb-1 px-2">
              <CardTitle className="text-xs">Presets</CardTitle>
            </CardHeader>
            <CardContent className="pt-0 px-2 pb-2">
              <div className="space-y-0.5">
                {PRESET_CONFIGURATIONS.map((preset) => (
                  <Button
                    key={preset.id}
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="w-full justify-start text-xs h-6 hover:bg-blue-50 px-1"
                    onClick={() => handlePresetSelect(preset.config)}
                    disabled={loading}
                  >
                    {preset.title}
                  </Button>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Analysis Configuration - Right Side */}
        <div className="col-span-10">
          <Card>
            <CardContent className="pt-2 px-3 pb-2">
              <PlaygroundForm
                ref={formRef}
                onAnalyze={handleAnalyze}
                onReset={handleReset}
                loading={loading}
              />
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Results - Full Width and Ultra Compact */}
      <Card>
        <CardHeader className="pb-1 px-3">
          <CardTitle className="text-xs">Analysis Results</CardTitle>
        </CardHeader>
        <CardContent className="pt-0 px-3 pb-2">
              {loading && (
                <div className="flex items-center justify-center py-3">
                  <div className="flex items-center space-x-1">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    <span className="text-xs">Analyzing universities...</span>
                  </div>
                </div>
              )}

              {!loading && !results && (
                <div className="flex items-center justify-center py-3 text-gray-500">
                  <div className="text-center">
                    <div className="text-2xl mb-1">🎯</div>
                    <h3 className="text-xs font-medium mb-0.5">Ready for Analysis</h3>
                    <p className="text-xs">
                      Configure and click "Analyze"
                    </p>
                  </div>
                </div>
              )}

              {!loading && results && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs text-gray-600">
                      {results.summary.total_universities} universities found
                    </span>
                    <span className="text-xs text-gray-500">
                      {results.processing_time_seconds.toFixed(2)}s
                    </span>
                  </div>
                  <UniversityResults universities={results.universities} />
                </div>
              )}
        </CardContent>
      </Card>
    </div>
  );
}