export interface University {
  uuid: string;
  universityName: string;
  location: Location;
  logo: string;
  matchPercentage: number;
  isLiked?: boolean;
  isCompared?: boolean;
  slug: string;
  degreeTypes: string[];
  admissions: Admissions;
  academicData: AcademicData;
  financialData: FinancialData;
  schoolType: "Public" | "Private" | "Non-Profit" | "Private for Profit";
  religiousAffiliation?: string;
  extracurricularAthletics: ExtracurricularAthletics;
  careerOutcomes: CareerOutcomes;
  diversityCulture: DiversityCulture;
  dynamicData: DynamicData;
  universityMedia: UniversityMedia;
  contactInformation: ContactInformation;
  officialWebsite: string;
  description: string[];
  sources?: Sources;
}

export interface RecommendedUniversity {
  uuid: string;
  acceptance_rate: number;
  user_score: number;
  min_score: number;
  max_score: number;
  classification: string;
  zone: string;
  university: University;
  isLiked?: boolean;
  isCompared?: boolean;
}

export interface Location {
  latitude: number;
  longitude: number;
  urbanRural: string;
  localAmenities: string[];
  studentPopulation: number;
  address: string;
}

export interface Admissions {
  satRange: string;
  actRange: string;
  avgGPA: number;
  acceptanceRate: number;
  acceptanceRateByMajor: Record<string, number>;
  majorOfferings: string[];
  applicationLink: string;
  departmentRankings: Record<string, string>;
  testOptional: boolean;
}

export interface AcademicData {
  graduationRate: number;
  typeOfSchool: string;
}

export interface FinancialData {
  inStateTuition: number;
  outOfStateTuition: number;
  avgFinancialAid: number;
  costOfLiving: CostOfLiving;
  notableScholarships: string[];
}

export interface CostOfLiving {
  onCampus: number;
  offCampus: number;
}

export interface ExtracurricularAthletics {
  ncaaDivision: string;
  sportsClubPrograms: string[];
}

export interface CareerOutcomes {
  jobPlacementRate: number;
  internshipOpportunities: string;
}

export interface DiversityCulture {
  demographics: Demographics;
  specialDesignations: string[];
}

export interface Demographics {
  race: Record<string, number>;
  gender: Record<string, number>;
  internationalPercentage: number;
}

export interface DynamicData {
  recentAdmissionChanges: string;
  updatedPrograms: string;
}

export interface UniversityMedia {
  logo: string;
  dashboardPhoto: string;
}

export interface ContactInformation {
  phone: string;
  email: string;
  address: string;
}

export interface Sources {
  admissions: string[];
  financialData: string[];
  location: string[];
  extracurricularAthletics: string[];
  careerOutcomes: string[];
  diversityCulture: string[];
  dynamicData: string[];
}

export interface UniversityFilters {
  search: string;
  actRange: { min: number; max: number };
  admissionRate: { min: number; max: number };
  satRange: { min: number; max: number };
  studentPopulation: { min: number; max: number };
  graduationRate: { min: number; max: number };
  annualCost: { min: number; max: number };
  schoolTypes: string[];
}
