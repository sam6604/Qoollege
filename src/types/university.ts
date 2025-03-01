import { ExecFileSyncOptionsWithBufferEncoding } from "child_process";

export interface University {
  uuid: string; // Changed from `id`
  universityName: string; // Changed from `name`
  
  location: {
    latitude: number;
    longitude: number;
    urbanRural: string;
    localAmenities: string[];
    studentPopulation: number;
    address:string;
  };
  // Keeping this in case you need it
  logo: string;
  matchPercentage: number;
  isLiked?: boolean;
  isCompared?: boolean;
  slug: string;

  degreeTypes: string[]; //assuming this is added from majorOfferings

  admissions: {
    satRange: string; 
    actRange: string; 
    avgGPA: number; 
    acceptanceRate: number; 
    acceptanceRateByMajor: Record<string, number>; // assuming it's a mapping of major -> acceptance rate
    majorOfferings: string[]; 
    applicationLink: string; 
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

  schoolType: "Public" | "Private" | "Non-Profit" | "Private for Profit";
  
  religiousAffiliation?: string;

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
      race: {
        White: number;
        Asian: number;
        Hispanic: number;
        Black: number;
        Other: number;
      };
      gender: {
        male: number;
        female: number;
      };
      internationalPercentage: number;
    };
    specialDesignations: string[]; 
  };

  dynamicData: {
    recentAdmissionChanges: string; 
    updatedPrograms: string; 
  };

  universityMedia:{
    logo:string;
    dashboardPhoto: string;
  };

  contactInformation:{
    phone:string;
    email:string;
    address:string;
  };
  
  officialWebsite:string;
  description:string[];
  sources?: {
    admissions: string[];
    financialData: string[];
    location: string[];
    extracurricularAthletics: string[];
    careerOutcomes: string[];
    diversityCulture: string[];
    dynamicData: string[];
  };
}
