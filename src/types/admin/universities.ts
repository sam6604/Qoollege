export type ProgramUpdateInput = {
  id?: string;
  title: string;
  cip_code?: string | null;
  level?: number | null;
  duration?: number | null;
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
};


