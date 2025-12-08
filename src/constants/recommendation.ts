import { env } from "@/env";


// replace with your own local tunnel url in development mode.
// npx localtunnel --port 3000

// export const RECOMMENDATION_ENGINE_URL = process.env.NODE_ENV === "development" ?
//  "https://vast-actors-peel.loca.lt" + `/api/recommendations/generate` 
//  : `${env.NEXT_PUBLIC_PORTAL_URL}/api/recommendations/generate`;

// export const RECOMMENDATION_ENGINE_URL = `https://tuyet-inviable-dayton.ngrok-free.dev/api/recommendations/generate`;
export const RECOMMENDATION_ENGINE_URL = `https://tuyet-inviable-dayton.ngrok-free.dev/api/recommendations/generate`;
export const RECOMMENDATION_DEFAULTS = {
    profile: {
      gpa: 3.5,
      satComposite: 1200,
      actComposite: 26,
    },
    maxUniversitiesFallback: 50,
  };
  
  export const DATASET_LIMITS = {
    minUniversities: 5,
    maxUniversities: 200,
    presetGroupCap: 4,
    stateSuggestionCap: 10,
  };
  
  export const TEST_SCORE_BOUNDS = {
    sat: { min: 400, max: 1600 },
    act: { min: 1, max: 36 },
  };
  
  export const WEIGHTS = {
    // Top-level sections (must sum to 1)
    sections: {
      academic: 0.4,
      institutional: 0.2,
      activities: 0.4,
    },
    academic: {
      gpa: 0.5,
      tests: 0.2,
      majors: 0.2,
      courseRigor: 0.1,
    },
    institutional: {
      states: 0.5,
      campusSetting: 0.1,
      schoolSize: 0.3,
      schoolType: 0.1,
    },
    activities: {
      extracurriculars: 0.5,
      sports: 0.5,
    },
  } as const;
  
  // V2 Lite: Acceptance Rate Tiers for Classification
  export const ACCEPTANCE_RATE_TIERS = {
    HYPER_COMPETITIVE: 0.10,    // < 10% = Elite reach
    HIGHLY_SELECTIVE: 0.25,     // < 25% = Reach
    MODERATELY_SELECTIVE: 0.50, // < 50% = Target
    HIGHER_ACCEPTANCE: 0.75,    // < 75% = Target/Safe (depends on fit)
    // > 75% = Safe
  } as const;
  
  // V2 Lite: Fit Score Thresholds for Classification Refinement
  export const FIT_SCORE_THRESHOLDS = {
    EXCELLENT_FIT: 80,          // High fit = better classification
    GOOD_FIT: 60,               // Minimum fit to recommend
  } as const;
  
  export const LABELS = {
    // Constructed text for UI; avoids drifting from numeric values
    sections: {
      academic: (pct = WEIGHTS.sections.academic) => `1. Academic Profile (${Math.round(pct * 100)}%)`,
      institutional: (pct = WEIGHTS.sections.institutional) => `2. Institutional & Personal Preferences (${Math.round(pct * 100)}%)`,
      activities: (pct = WEIGHTS.sections.activities) => `3. Extracurricular Activities & Sports (${Math.round(pct * 100)}%)`,
    },
    academic: {
      gpa: (pct = WEIGHTS.academic.gpa) => `GPA (${Math.round(pct * 100)}%)`,
      tests: (pct = WEIGHTS.academic.tests) => `SAT/ACT Combined (${Math.round(pct * 100)}%)`,
      majors: (pct = WEIGHTS.academic.majors) => `Preferred Majors (${Math.round(pct * 100)}%)`,
      courseRigor: (pct = WEIGHTS.academic.courseRigor) => `Course Rigor (${Math.round(pct * 100)}%)`,
    },
    institutional: {
      states: (pct = WEIGHTS.institutional.states) => `States (${Math.round(pct * 100)}%)`,
      campusSetting: (pct = WEIGHTS.institutional.campusSetting) => `Campus Setting (${Math.round(pct * 100)}%)`,
      schoolSize: (pct = WEIGHTS.institutional.schoolSize) => `School Size (${Math.round(pct * 100)}%)`,
      schoolType: (pct = WEIGHTS.institutional.schoolType) => `School Type (${Math.round(pct * 100)}%)`,
    },
    activities: {
      extracurriculars: (pct = WEIGHTS.activities.extracurriculars) => `Extracurricular Activities (${Math.round(pct * 100)}%)`,
      sports: (pct = WEIGHTS.activities.sports) => `Sports (${Math.round(pct * 100)}%)`,
    },
    datasetRange: (min = DATASET_LIMITS.minUniversities, max = DATASET_LIMITS.maxUniversities) =>
      `(Allowed range: ${min}-${max})`,
  };