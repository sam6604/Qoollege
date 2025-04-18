"use client"

import { useCallback } from "react"
import UniversityForm from "./university-form"
import { University } from "@/types/admin-universtiy"

export default function UniversityFormWrapper({
  university,
}: {
  university: University
}) {
  const handleUniversityChange = useCallback((updated: University) => {
    console.log("Updated university data in parent wrapper:", updated)
  }, [])

  return (
    <UniversityForm
      universityData={university}
      onUniversityChange={handleUniversityChange}
    />
  )
}
