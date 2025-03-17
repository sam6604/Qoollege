export interface GeographyPreferences {
  state: string;
  urbanRural: string;
  localAmenities: string[];
  campusSize: string;
}

export interface AcademicPreferences {
  major: string[] | null;
}

export interface FinancialPreferences {
  budget: number;
  scholarships: boolean;
}

export interface CampusFacilitiesPreferences {
  dormFacilities: boolean;
  cafeteria: boolean;
  library: boolean;
  commuteServices: boolean;
  labfacilities: string[];
}

export interface DemographicPreferences {
  genderParticipation: string;
}

export interface ProfessionalSport {
  div: string;
  sport: string;
}

export interface AthleticPreferences {
  professional: ProfessionalSport[];
  general: string[];
}

export interface PreferencesState {
  geography: GeographyPreferences;
  academics: AcademicPreferences;
  financialData: FinancialPreferences;
  campusFacilities: CampusFacilitiesPreferences;
  demographic: DemographicPreferences;
  athletics: AthleticPreferences;
}

export interface PreferencesData {
  geography?: GeographyPreferences;
  academics?: AcademicPreferences;
  financialData?: FinancialPreferences;
  campusFacilities?: CampusFacilitiesPreferences;
  demographic?: DemographicPreferences;
  Demographic?: DemographicPreferences;
  athletics?: AthleticPreferences;
}

export interface GeographyPreferences {
  state: string;
  urbanRural: string;
  localAmenities: string[];
  campusSize: string;
}

export interface AcademicPreferences {
  major: string[] | null;
}

export interface FinancialPreferences {
  budget: number;
  scholarships: boolean;
}

export interface CampusFacilitiesPreferences {
  dormFacilities: boolean;
  cafeteria: boolean;
  library: boolean;
  commuteServices: boolean;
  labfacilities: string[];
}

export interface DemographicPreferences {
  genderParticipation: string;
}

export interface ProfessionalSport {
  div: string;
  sport: string;
}

export interface AthleticPreferences {
  professional: ProfessionalSport[];
  general: string[];
}

export interface PreferencesState {
  geography: GeographyPreferences;
  academics: AcademicPreferences;
  financialData: FinancialPreferences;
  campusFacilities: CampusFacilitiesPreferences;
  demographic: DemographicPreferences;
  athletics: AthleticPreferences;
}

export interface PreferencesData {
  geography?: GeographyPreferences;
  academics?: AcademicPreferences;
  financialData?: FinancialPreferences;
  campusFacilities?: CampusFacilitiesPreferences;
  demographic?: DemographicPreferences;
  Demographic?: DemographicPreferences;
  athletics?: AthleticPreferences;
}
