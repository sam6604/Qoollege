export type ProgramUpdateInput = {
  id?: string;
  title: string;
  cip_code?: number | null;
  level?: number | null;
  duration?: string | null;
  credits?: number | null;
  pricing_type?: string | null;
  flat_fee_in_state?: number | null;
  flat_fee_out_of_state?: number | null;
};

export type AthleticUpdateInput = {
  id?: string;
  title: string;
  gender?: string | null;
  division?: string | null;
};

export type ExtracurricularUpdateInput = {
  id?: string;
  title: string;
};

export type UniversityUpdatePayload = {
  name?: string;
  website?: string | null;
  contact_phone?: string | null;
  contact_email?: string | null;
  logo_url?: string | null;
  banner_image_url?: string | null;
  city?: string | null;
  state?: string | null;
  region?: string | null;
  division?: string | null;
  address?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  ownership?: string | null;
  common_app_url?: string | null;
  institution_url?: string | null;
  admission_rate?: number | null;
  graduation_rate?: number | null;
  early_action_deadline?: string | null;
  regular_deadline?: string | null;
  transfer_deadline?: string | null;
  sat_optional?: boolean | null;
  sat_min?: number | null;
  sat_avg?: number | null;
  sat_perc25?: number | null;
  sat_perc50?: number | null;
  sat_perc75?: number | null;
  act_min?: number | null;
  act_avg?: number | null;
  act_perc25?: number | null;
  act_perc50?: number | null;
  act_perc75?: number | null;
  cgpa_min?: number | null;
  cgpa_avg?: number | null;
  cgpa_perc25?: number | null;
  cgpa_perc50?: number | null;
  cgpa_perc75?: number | null;
  campus_setting?: string | null;
  school_size?: number | null;
  university_group?: string | null;
  is_rigor?: boolean | null;
  programs: ProgramUpdateInput[];
  athletics?: AthleticUpdateInput[];
  extracurriculars?: ExtracurricularUpdateInput[];
  internal_tags?: string[];
  public_tags?: string[];
};

// Transformed DTO returned to clients from universities actions
export type UniversityDTO = {
  id: string;
  slug: string;
  version?: string | null;
  unid: string;
  s_card_id?: number | null;
  name: string;
  status: string | null;
  university_group: string | null;
  campus_setting: string | null;
  school_size: number | null;
  is_rigor: boolean | null;
  website: string | null;
  contact: {
    phone: string | null;
    email: string | null;
  };
  media: {
    logo_url: string | null;
    banner_image_url: string | null;
  };
  location: {
    city: string | null;
    state: string | null;
    region: string | null;
    division: string | null;
    address: string | null;
    latitude: number | null;
    longitude: number | null;
  };
  academics: {
    ownership: string | null;
    application_methods: {
      common_app_url: string | null;
      institution_url: string | null;
    };
    deadline: {
      early_action: string | null;
      regular: string | null;
      transfer: string | null;
    };
    admission_rate: number | null;
    graduation_rate: number | null;
    cost_per_credit: {
      in_state: number | null;
      out_of_state: number | null;
    };
  };
  admissions: {
    optional: boolean | null;
    SAT: {
      min: number | null;
      avg: number | null;
      perc25: number | null;
      perc50: number | null;
      perc75: number | null;
    };
    ACT: {
      min: number | null;
      avg: number | null;
      perc25: number | null;
      perc50: number | null;
      perc75: number | null;
    };
    CGPA: {
      min: number | null;
      avg: number | null;
      perc25: number | null;
      perc50: number | null;
      perc75: number | null;
    };
  };
  programs: Array<ProgramUpdateInput & { id: string }>;
  athletics: Array<AthleticUpdateInput & { id: string }>;
  extracurriculars: Array<ExtracurricularUpdateInput & { id: string }>;
  public_tags: string[] | null;
  internal_tags: string[] | null;
};

export type StateWithCounts = {
  state: string | null;
  abb: string | null;
  published?: number;
  ready?: number;
};
