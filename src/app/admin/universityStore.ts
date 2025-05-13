import { create } from 'zustand'
import { devtools, persist } from 'zustand/middleware'

export interface University {
  id: string
  name: string
  completed: boolean 
}

interface UniversityStore {
  universities: University[]
  addUniversity: (university: University) => void
  removeUniversity: (id: string) => void
  toggleUniversityStatus: (id: string) => void
}

export const useUniversityStore = create<UniversityStore>()(
  devtools(
    persist(
      (set) => ({
        universities: [],

        addUniversity: (university) =>
          set((state) => ({
            universities: [university, ...state.universities],
          })),

        removeUniversity: (id) =>
          set((state) => ({
            universities: state.universities.filter((uni) => uni.id !== id),
          })),

        toggleUniversityStatus: (id) =>
          set((state) => ({
            universities: state.universities.map((uni) =>
              uni.id === id
                ? { ...uni, completed: !uni.completed }
                : uni
            ),
          })),
      }),
      {
        name: 'university-storage', 
      }
    )
  )
)
