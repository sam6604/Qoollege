export interface University {
  uuid: string;
  universityName: string;
  location: {
    latitude: number;
    longitude: number;
    urbanRural: string;
    localAmenities: string[];
    address: string;
    studentPopulation: number;
  };
  admissions: {
    satRange: string;
    actRange: string;
    avgGPA: number;
    acceptanceRate: number;
    acceptanceRateByMajor: Record<string, number>;
    majorOfferings: string[];
    applicantion_link: string;
    departmentRankings: Record<string, string>;
    testOptional: boolean;
  };
  academicData: {
    graduationRate: number;
    typeOfSchool: string;
  };
  financialData: {
    inStateTuition: number;
    outOfStateTuition: number;
    avgFinancialAid: number;
    costOfLiving: {
      onCampus: number;
      offCampus: number;
    };
    notableScholarships: string[];
  };
  extracurricularAthletics: {
    ncaaDivision: string;
    sportsClubPrograms: string[];
  };
  careerOutcomes: {
    jobPlacementRate: number;
    internshipOpportunities: string;
  };
  diversityCulture: {
    demographics: {
      race: Record<string, number>;
      gender: Record<string, number>;
      internationalPercentage: number;
    };
    specialDesignations: string[];
  };
  dynamicData: {
    recentAdmissionChanges: string;
    updatedPrograms: string;
  };
  universityMedia: {
    logo: string;
    dashboardPhoto: string;
  };
  contactInformation: {
    phone: string;
    email: string;
    address: string;
  };
  officialWebsite: string;
  description: string[];
  isCompared?: boolean;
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
