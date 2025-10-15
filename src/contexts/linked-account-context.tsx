"use client";

import React, { createContext, useContext, useState, useEffect } from "react";

interface LinkedAccountContextType {
  selectedStudentId: string | null;
  setSelectedStudentId: (id: string | null) => void;
}

const LinkedAccountContext = createContext<
  LinkedAccountContextType | undefined
>(undefined);

export function LinkedAccountProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [selectedStudentId, setSelectedStudentIdState] = useState<
    string | null
  >(null);

  // Load selected student from localStorage on mount
  useEffect(() => {
    const stored = localStorage.getItem("selectedStudentId");
    if (stored) {
      setSelectedStudentIdState(stored);
    }
  }, []);

  // Persist to localStorage when changed
  const setSelectedStudentId = (id: string | null) => {
    setSelectedStudentIdState(id);
    if (id) {
      localStorage.setItem("selectedStudentId", id);
    } else {
      localStorage.removeItem("selectedStudentId");
    }
  };

  return (
    <LinkedAccountContext.Provider
      value={{
        selectedStudentId,
        setSelectedStudentId,
      }}
    >
      {children}
    </LinkedAccountContext.Provider>
  );
}

export function useLinkedAccount() {
  const context = useContext(LinkedAccountContext);
  if (context === undefined) {
    throw new Error(
      "useLinkedAccount must be used within a LinkedAccountProvider"
    );
  }
  return context;
}
