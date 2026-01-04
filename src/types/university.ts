// University Types for Filter Results
export interface UniversityFilterResult {
  id: string;
  slug?: string;
  name: string;
  website: string;
  type: string;
  location: {
    city: string;
    state: string;
  };
  admission_rate: number | null;
  graduation_rate: number | null;
  sat_min: number | null;
  sat_avg: number | null;
  sat_perc25: number | null;
  sat_perc50: number | null;
  sat_perc75: number | null;
  act_min: number | null;
  act_avg: number | null;
  act_perc25: number | null;
  act_perc50: number | null;
  act_perc75: number | null;
  cgpa_min: number | null;
  cgpa_avg: number | null;
  cgpa_perc25: number | null;
  cgpa_perc50: number | null;
  cgpa_perc75: number | null;
  in_state_tuition: number;
  school_size?: number;
  logo_url: string;
  isLiked?: boolean;
  isCompared?: boolean;
  isSaved?: boolean;
}

// API Response Type for Filtered Universities
export interface UniversityApiResponse {
  count: number;
  total_count: number;
  results: UniversityFilterResult[];
  page: number;
  total_pages: number;
  hasStrictFilters?: boolean;
}

// Detailed University Type
export interface University {
  version: string;
  id: string;
  s_card_id: number;
  name: string;
  description: string;
  website: string;
  campus_setting: string | null;
  school_size: string | null;
  university_group: string | null;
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
    application_methods: {
      common_app_url: string;
      institution_url: string;
    };
    deadline: {
      early_action: string;
      regular: string;
      transfer: string;
    };
    admission_rate: number;
    graduation_rate: number;
    cost_per_credit: {
      in_state: number | null;
      out_of_state: number | null;
    };
  };
  admissions: {
    optional: boolean;
    SAT: {
      min: number;
      max: number;
      avg: number;
      perc25: number | string;
      perc50: number | string;
      perc75: number | string;
    };
    ACT: {
      min: number;
      max: number;
      avg: number;
      perc25: number | string;
      perc50: number | string;
      perc75: number | string;
    };
    CGPA: {
      min: number;
      avg: number;
      perc25: number | string;
      perc50: number | string;
      perc75: number | string;
    };
  };
  programs: Array<{
    id: string;
    title: string;
    cip_code: number;
    level: number;
    duration: string | null;
    credits: number | null;
    pricing_type: "CREDIT_BASED" | "FLAT_FEE" | "UNKNOWN";
    flat_fee_in_state: number | null;
    flat_fee_out_of_state: number | null;
    cost_per_credit?: {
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
  min_cgpa_score?: number;
  max_cgpa_score?: number;
  ownership_type?: string;
  state?: string;
  university_group?: string;
  course_search?: string;
  skip?: number;
  limit?: number;
  saved_only?: boolean;
  userId?: string;
}
