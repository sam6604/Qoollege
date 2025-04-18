// Basic contact information
export interface ContactInfo {
  phone: string
  email: string
}

// Media links
export interface MediaLinks {
  logo_url: string | null
  banner_image_url: string | null
}

// Location information
export interface LocationInfo {
  city: string
  state: string
  region: string
  division: string
  address: string
  latitude: number
  longitude: number
}

// Application methods
export interface ApplicationMethods {
  common_app_url: string
  institution_url: string
}

// Application deadlines
export interface ApplicationDeadlines {
  early_action: string | null
  regular: string | null
  transfer: string | null
}

// Academic information
export interface AcademicInfo {
  ownership: string
  tuition: {
    in_state: number
    out_of_state: number
  }
  application_methods: ApplicationMethods
  deadline: ApplicationDeadlines
  admission_rate: number | null
  graduation_rate: number | null
}

// Test score ranges
export interface TestScores {
  min: number | null
  max: number | null
  avg: number | null
  perc25: number | null
  perc50: number | null
  perc75: number | null
}

// Admissions information
export interface AdmissionsInfo {
  optional: boolean
  SAT: TestScores
  ACT: TestScores
  CGPA: TestScores
  weighted_CGPA: TestScores
}

// Program cost per credit
export interface CostPerCredit {
  in_state: number | null
  out_of_state: number | null
}

// Academic program
export interface Program {
  id: number
  title: string
  designation: string
  level: number
  duration: string | null
  credits: number | null
  cost_per_credit: CostPerCredit
  field: string
}

// Athletic program
export interface Athletic {
  id: number
  title: string
  gender: string
  division: string
  div_num: number
}

// Extracurricular activity
export interface Extracurricular {
  id: number
  title: string
  type: string
}

// Complete college information
export interface College {
  id: number
  version: string
  unid: string
  s_card_id: number
  name: string
  description: string
  website: string
  contact: ContactInfo
  media: MediaLinks
  location: LocationInfo
  academics: AcademicInfo
  admissions: AdmissionsInfo
  programs: Program[]
  athletics: Athletic[]
  extracurriculars: Extracurricular[]
}

// Collection of colleges
export interface CollegeData {
  colleges: College[]
}

// Search filters for colleges
export interface CollegeFilters {
  name?: string
  state?: string
  region?: string
  ownership?: string
  tuitionMax?: number
  programField?: string
  athleticDivision?: string
  hasExtracurriculars?: boolean
}

// College comparison result
export interface CollegeComparison {
  colleges: College[]
  similarities: string[]
  differences: {
    category: string
    details: {
      [collegeId: number]: any
    }
  }[]
}