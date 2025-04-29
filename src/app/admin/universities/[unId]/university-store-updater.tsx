"use client"

import { useEffect } from "react"
import { useUniversityStore } from "../../universityStore"

interface UniversityStoreUpdaterProps {
  universityId: string
  universityName: string
  universityStatus: string
}

export default function UniversityStoreUpdater({
  universityId,
  universityName,
  universityStatus,
}: UniversityStoreUpdaterProps) {
  const { universities, addUniversity } = useUniversityStore()

  useEffect(() => {
    // Check if university status is approved and add to store if it is
    if (universityStatus && universityStatus.toLowerCase() === "approved") {
      // Check if university is already in the store to avoid duplicates
      const existingUniversity = universities.find((uni) => uni.id === universityId)

      if (!existingUniversity) {
        // Add university to store with completed set to true
        addUniversity({
          id: universityId,
          name: universityName || "Unknown University",
          completed: true,
        })
      }
    }
  }, [universityId, universityName, universityStatus, addUniversity, universities])

  // This component doesn't render anything
  return null
}
