import { create } from "zustand";
import { persist } from "zustand/middleware";

interface AuthState {
  backendToken: string | null;
  setBackendToken: (token: string | null) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      backendToken: null,
      setBackendToken: (token) => set({ backendToken: token }),
    }),
    {
      name: "auth-storage",
    }
  )
);
