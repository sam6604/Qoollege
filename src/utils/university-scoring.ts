import type { UniversityData } from "@/types/playground";

// Scoring Weight Constants
export const SCORING_WEIGHTS = {
  ACADEMIC: 40,
  INSTITUTIONAL: 20,
  ACTIVITIES: 40,

  // Academic sub-weights (within 40%)
  GPA: 50,
  TEST: 20,
  MAJOR: 20,
  RIGOR: 10,

  // Institutional sub-weights (within 20%)
  STATE: 50,
  CAMPUS: 10,
  TYPE: 10,
  SIZE: 30,

  // Activities sub-weights (within 40%)
  ATHLETICS: 50,
  EXTRACURRICULAR: 50,
} as const;

export interface ProfileConfiguration {
  // Academic Profile
  gpa: number;
  sat_composite: number;
  act_composite: number;

  // Institutional & Personal Preferences
  selectedStates: string[];
  campusSetting: string;
  schoolSize: string;
  schoolType: string;

  // Interests and Activities
  selectedInterests: string[];
  selectedSports: string[];

  // Major preferences
  selectedMajors: string[];
  selectedMajorCipPrefixes: string[];
}

// Helper function to convert school size number to readable category
export const getSchoolSizeCategory = (schoolSize: number | null | undefined): string => {
  if (schoolSize !== null && schoolSize !== undefined) {
    if (schoolSize < 2000) return "Small";
    if (schoolSize <= 15000) return "Medium";
    return "Large";
  }
  return "N/A";
};

// Calculate individual match criteria
export const calculateMatches = (university: UniversityData, profileConfig: ProfileConfiguration) => {
  // Academic Requirements Matching
  const isTestOptional = university.sat_optional;

  const gpaMatch = isTestOptional || (university.min_gpa ? profileConfig.gpa >= university.min_gpa : true);
  const satMatch = isTestOptional || (university.min_sat ? profileConfig.sat_composite >= university.min_sat : true);
  const actMatch = isTestOptional || (university.min_act ? profileConfig.act_composite >= university.min_act : true);

  // Major Match (check if university has any programs with matching CIP code prefixes)
  const majorMatch = profileConfig.selectedMajorCipPrefixes.length > 0 &&
    university.programs?.some(program =>
      profileConfig.selectedMajorCipPrefixes.some(selectedPrefix =>
        program.cip_code && String(program.cip_code).startsWith(selectedPrefix + '.')
      )
    ) || false;

  const rigorMatch = university.is_rigor;

  // Institutional Preferences Matching
  const stateMatch = !profileConfig.selectedStates.length ||
    profileConfig.selectedStates.includes(university.state || '');

  const campusMatch = !profileConfig.campusSetting ||
    profileConfig.campusSetting === 'Any' ||
    profileConfig.campusSetting === 'none' ||
    university.campus_setting?.toLowerCase() === profileConfig.campusSetting.toLowerCase();

  const typeMatch = !profileConfig.schoolType ||
    profileConfig.schoolType === 'Any' ||
    profileConfig.schoolType === 'none' ||
    university.ownership?.toLowerCase() === profileConfig.schoolType.toLowerCase();

  const sizeMatch = !profileConfig.schoolSize ||
    profileConfig.schoolSize === 'Any' ||
    profileConfig.schoolSize === 'none' ||
    getSchoolSizeCategory(university.school_size).toLowerCase() === profileConfig.schoolSize.toLowerCase();

  // Sports & Extracurricular Matching
  const athleteMatch = profileConfig.selectedSports.length === 0
    ? (!university.athletics || university.athletics.length === 0)
    : university.athletics?.some(sport =>
        profileConfig.selectedSports.some(selectedSport =>
          sport.title.toLowerCase().includes(selectedSport.toLowerCase())
        )
      ) || false;

  const extracurricularMatch = profileConfig.selectedInterests.length === 0
    ? (!university.extracurriculars || university.extracurriculars.length === 0)
    : university.extracurriculars?.some(activity =>
        profileConfig.selectedInterests.some(selectedInterest =>
          activity.title.toLowerCase().includes(selectedInterest.toLowerCase())
        )
      ) || false;

  return {
    gpaMatch,
    satMatch,
    actMatch,
    majorMatch,
    rigorMatch,
    stateMatch,
    campusMatch,
    typeMatch,
    sizeMatch,
    athleteMatch,
    extracurricularMatch,
    isTestOptional
  };
};

// Calculate scores based on matches
export const calculateScores = (matches: ReturnType<typeof calculateMatches>) => {
  // Calculate Academic Score (40% total weight)
  let academicSubScore = 0;
  if (matches.gpaMatch) academicSubScore += SCORING_WEIGHTS.GPA;
  if (matches.satMatch || matches.actMatch) academicSubScore += SCORING_WEIGHTS.TEST;
  if (matches.majorMatch) academicSubScore += SCORING_WEIGHTS.MAJOR;
  if (matches.rigorMatch) academicSubScore += SCORING_WEIGHTS.RIGOR;
  const academicScore = (academicSubScore / 100) * SCORING_WEIGHTS.ACADEMIC;

  // Calculate Institutional Score (20% total weight)
  let institutionalSubScore = 0;
  if (matches.stateMatch) institutionalSubScore += SCORING_WEIGHTS.STATE;
  if (matches.campusMatch) institutionalSubScore += SCORING_WEIGHTS.CAMPUS;
  if (matches.typeMatch) institutionalSubScore += SCORING_WEIGHTS.TYPE;
  if (matches.sizeMatch) institutionalSubScore += SCORING_WEIGHTS.SIZE;
  const institutionalScore = (institutionalSubScore / 100) * SCORING_WEIGHTS.INSTITUTIONAL;

  // Calculate Sports & Extracurricular Score (40% total weight)
  let sportsExtracurricularSubScore = 0;
  if (matches.athleteMatch) sportsExtracurricularSubScore += SCORING_WEIGHTS.ATHLETICS;
  if (matches.extracurricularMatch) sportsExtracurricularSubScore += SCORING_WEIGHTS.EXTRACURRICULAR;
  const sportsExtracurricularScore = (sportsExtracurricularSubScore / 100) * SCORING_WEIGHTS.ACTIVITIES;

  // Overall Match Percentage
  const overallMatchPercentage = Math.round(academicScore + institutionalScore + sportsExtracurricularScore);

  return {
    academicScore,
    institutionalScore,
    sportsExtracurricularScore,
    overallMatchPercentage
  };
};

// Get classification based on percentage
export const getClassification = (percentage: number): 'Match' | 'Safety' | 'Target' | 'Reach' => {
  if (percentage === 100) {
    return 'Match';
  } else if (percentage >= 80) {
    return 'Safety';
  } else if (percentage >= 50) {
    return 'Target';
  } else {
    return 'Reach';
  }
};

// Main scoring function that combines everything
export const calculateUniversityScore = (university: UniversityData, profileConfig: ProfileConfiguration) => {
  const matches = calculateMatches(university, profileConfig);
  const scores = calculateScores(matches);
  const classification = getClassification(scores.overallMatchPercentage);

  return {
    ...matches,
    ...scores,
    classification
  };
};

// Helper functions for individual matching checks
export const isProgramMatching = (program: any, selectedMajorCipPrefixes: string[]): boolean => {
  if (!program.cip_code || selectedMajorCipPrefixes.length === 0) {
    return false;
  }
  return selectedMajorCipPrefixes.some(selectedPrefix =>
    String(program.cip_code).startsWith(selectedPrefix + '.')
  );
};

export const isSportMatching = (sport: any, selectedSports: string[]): boolean => {
  if (!sport.title || selectedSports.length === 0) {
    return false;
  }
  return selectedSports.some(selectedSport =>
    sport.title.toLowerCase().includes(selectedSport.toLowerCase())
  );
};

export const isActivityMatching = (activity: any, selectedInterests: string[]): boolean => {
  if (!activity.title || selectedInterests.length === 0) {
    return false;
  }
  return selectedInterests.some(selectedInterest =>
    activity.title.toLowerCase().includes(selectedInterest.toLowerCase())
  );
};

// Helper for classification colors
export const getClassificationColor = (classification?: string) => {
  switch (classification) {
    case 'Match': return 'bg-green-100 text-green-800';
    case 'Safety': return 'bg-blue-100 text-blue-800';
    case 'Target': return 'bg-yellow-100 text-yellow-800';
    case 'Reach': return 'bg-red-100 text-red-800';
    default: return 'bg-gray-100 text-gray-800';
  }
};