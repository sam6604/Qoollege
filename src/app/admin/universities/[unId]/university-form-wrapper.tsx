"use client"

import { useCallback } from "react"
import UniversityForm from "./university-form"
import { College } from "@/types/admin-universtiy"

export default function UniversityFormWrapper({
  initialCollege,
}: {
  initialCollege: College
}) {
  const handleCollegeChange = useCallback((updated: College) => {
    console.log("Updated college data in parent wrapper:", updated)
  }, [])

  return (
    <UniversityForm
      initialCollege={initialCollege}
      onCollegeChange={handleCollegeChange}
    />
  )
}
