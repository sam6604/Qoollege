export interface University {
  id: string
  name: string
  location: string
  description: string
  logo: string
  matchPercentage: number
  isLiked?: boolean
  isCompared?: boolean
  slug: string
  // New fields based on filters
  degreeTypes: string[]
  graduationRate: number
  testScores: {
    act: number
    sat: number
  }
  admissionRate: number
  studentSize: number
  annualCost: number
  schoolType: "Public" | "Private" | "Non-Profit" | "Private for Profit"
  religiousAffiliation?: string
}



