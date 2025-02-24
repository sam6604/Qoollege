import { useQuery } from "@tanstack/react-query"
import { universities } from "@/data/universities"
import type { University } from "@/types/university"

interface UseUniversitiesProps {
  search?: string
  degreeTypes?: string[]
  gradRate?: {
    min: number
    max: number
  }
  testScores?: {
    act: { min: number; max: number }
    sat: { min: number; max: number }
  }
}

export function useUniversities({
  search,
  degreeTypes,
  gradRate,
  testScores,
}: UseUniversitiesProps = {}) {
  return useQuery<University[]>({
    queryKey: ["universities", search, degreeTypes, gradRate, testScores],
    queryFn: async () => {
      // Simulate API delay
      await new Promise((resolve) => setTimeout(resolve, 500))

      let filteredUniversities = [...universities]

      // Search filter
      if (search) {
        filteredUniversities = filteredUniversities.filter(
          (uni) =>
            uni.universityName.toLowerCase().includes(search.toLowerCase()) ||
            uni.location.urbanRural.toLowerCase().includes(search.toLowerCase())
        )
      }

      // Degree type filter
      if (degreeTypes && degreeTypes.length > 0) {
        filteredUniversities = filteredUniversities.filter((uni) =>
          uni.degreeTypes.some((degree) => degreeTypes.includes(degree))
        )
      }

      // Graduation rate filter
      if (gradRate) {
        filteredUniversities = filteredUniversities.filter(
          (uni) =>
            uni.admissions.acceptanceRate >= gradRate.min &&
            uni.admissions.acceptanceRate <= gradRate.max
        )
      }

      // Test scores filter
      if (testScores) {
        filteredUniversities = filteredUniversities.filter(
          (uni) =>
            uni.admissions.avgGPA >= testScores.act.min &&
            uni.admissions.avgGPA <= testScores.act.max && //uni.testScores.act
            uni.admissions.avgGPA >= testScores.sat.min && //uni.testScores.sat
            uni.admissions.avgGPA <= testScores.sat.max  //uni.testScores.sat
        )
      }

      return filteredUniversities
    },
    staleTime: 60000, // 1 minute
  })
}
