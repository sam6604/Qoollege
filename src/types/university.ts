// University Types for Filter Results
export interface UniversityFilterResult {
  id: string;
  name: string;
  website: string;
  type: string;
  location: {
    city: string;
    state: string;
  };
  admission_rate: number;
  graduation_rate: number;
  sat_scores: {
    min: number;
    max: number;
    average: number;
    "25th": number;
    "50th": number;
    "75th": number;
  };
  act_scores: {
    min: number;
    max: number;
    average: number;
    "25th": number;
    "50th": number;
    "75th": number;
  };
  in_state_tuition: number;
  logo_url: string;
  isLiked?: boolean;
  isCompared?: boolean;
}

// API Response Type for Filtered Universities
export interface UniversityApiResponse {
  count: number;
  results: UniversityFilterResult[];
  page: number;
  total_pages: number;
}

// Detailed University Type
export interface University {
  version: string;
  un_id: string;
  s_card_id: number;
  name: string;
  description: string;
  website: string;
  contact: {
    phone: string;
    email: string;
  };
  media: {
    logo_url: string;
    banner_image_url: string;
  };
  location: {
    latitude: number;
    longitude: number;
    address: string;
    city: string;
    state: string;
    region: string;
    division: string;
  };
  academics: {
    ownership: string;
    tuition: {
      in_state: number;
      out_of_state: number;
    };
    application_methods: {
      common_url: string;
      ins_url: string;
    };
    deadlines: {
      early_action: string;
      regular: string;
      transfer: string;
    };
    admission_rate: number;
    graduation_rate: number;
  };
  admissions: {
    optional: boolean;
    SAT: {
      min: number;
      max: number;
      average: number;
      "25th": number;
      "50th": number;
      "75th": number;
    };
    ACT: {
      min: number;
      max: number;
      average: number;
      "25th": number;
      "50th": number;
      "75th": number;
    };
    CGPA: {
      min: number;
      max: number;
      average: number;
      "25th": number;
      "50th": number;
      "75th": number;
    };
    weighted_CGPA: {
      min: number;
      max: number;
      average: number;
      "25th": number;
      "50th": number;
      "75th": number;
    };
  };
  programs: Array<{
    title: string;
    designation: string;
    duration: number;
    credits: number;
    cost_per_credit: {
      in_state: number;
      out_of_state: number;
    };
  }>;
  athletics: Array<{
    title: string;
    gender: string;
    division: string;
    div_num: number;
  }>;
  extracurriculars: Array<{
    title: string;
    type: string;
  }>;
}

// Filter Parameters Type
export interface UniversityFilterParams {
  name_search?: string;
  min_act_score?: number;
  max_act_score?: number;
  min_admission_rate?: number;
  max_admission_rate?: number;
  min_sat_score?: number;
  max_sat_score?: number;
  min_student_population?: number;
  max_student_population?: number;
  min_graduation_rate?: number;
  max_graduation_rate?: number;
  min_annual_cost?: number;
  max_annual_cost?: number;
  type_of_school?: string;
  skip?: number;
  limit?: number;
}
