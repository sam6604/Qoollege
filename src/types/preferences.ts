export interface GeographyPreferences {
  state: string[];
  urbanRural: string;
  localAmenities: string[];
  campusSize: string;
  campusSetting: string;
  schoolSize: string;
  schoolType: string;
}

export interface AcademicPreferences {
  major: string[] | null;
}

export interface FinancialPreferences {
  budget: number | null;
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

export interface CollegiateSport {
  gender: string;
  div: number[];
  sport: string;
}

export interface AthleticsPreferences {
  collegiate: CollegiateSport[];
}

export interface PreferencesState {
  geography: GeographyPreferences;
  academics: AcademicPreferences;
  financialData: FinancialPreferences;
  campusFacilities: CampusFacilitiesPreferences;
  demographic: DemographicPreferences;
  athletics: AthleticPreferences;
  is_rigor: boolean;
}

export interface PreferencesData {
  geography?: GeographyPreferences;
  academics?: AcademicPreferences;
  financialData?: FinancialPreferences;
  campusFacilities?: CampusFacilitiesPreferences;
  demographic?: DemographicPreferences;
  Demographic?: DemographicPreferences;
  athletics?: AthleticPreferences;
  is_rigor?: boolean;
}

export interface GeographyPreferences {
  state: string[];
  urbanRural: string;
  localAmenities: string[];
  campusSize: string;
  campusSetting: string;
  schoolSize: string;
  schoolType: string;
}

export interface AcademicPreferences {
  major: string[] | null;
}

export interface FinancialPreferences {
  budget: number | null;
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

export interface AthleticPreferences {
  collegiate: CollegiateSport[];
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
