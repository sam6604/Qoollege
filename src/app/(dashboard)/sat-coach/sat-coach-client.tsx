"use client";

import { useEffect, useState } from "react";
import SATCoachQnASection from "@/components/sat-coach/sat-coach";
import SATUsersProgressDashboard from "@/components/sat-coach/sat-users-progress";
import { Brain, Loader2 } from "lucide-react";
import GradeLevelModal from "@/components/sat-coach/sat-class-popover";
import { useQuery } from "@tanstack/react-query";
import { fetchWithAuth } from "@/lib/api";
import type { Session } from "next-auth";

interface SATCoachClientProps {
  user: Session["user"];
}

export default function SATCoachClient({ user }: SATCoachClientProps) {
  const [selectedGradeLevel, setSelectedGradeLevel] = useState<string>("");

  const { data: userData, isLoading: isUserDataLoading } = useQuery({
    queryKey: ["userData"],
    queryFn: async () => {
      try {
        const response = await fetchWithAuth(
          `${process.env.NEXT_PUBLIC_API_URL}/api/v1/users/me`,
          {
            method: "GET",
          }
        );

        if (!response.ok) {
          throw new Error("Failed to fetch user data");
        }
        const data = await response.json();
        return data;
      } catch (error) {
        console.error("Error fetching user data:", error);
        return null;
      }
    },
  });

  const userGradeLevel = userData?.current_grade;

  useEffect(() => {
    if (!selectedGradeLevel && userGradeLevel) {
      if (userGradeLevel === 10) {
        setSelectedGradeLevel("Below 10th");
      } else if (userGradeLevel === 11) {
        setSelectedGradeLevel("11th");
      } else if (userGradeLevel === 12) {
        setSelectedGradeLevel("12th");
      }
    }
  }, [userGradeLevel, selectedGradeLevel]);

  if (isUserDataLoading) {
    return (
      <div className="flex justify-center items-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <span className="ml-2">Loading...</span>
      </div>
    );
  }

  const HandleGradeSelection = async (grade: string) => {
    setSelectedGradeLevel(grade);
  };

  if (!selectedGradeLevel) {
    return (
      <div className="min-h-[calc(100vh-5rem)] bg-slate-50 flex items-center justify-center">
        <div className="container mx-auto py-8 space-y-6">
          <div className="flex items-center gap-4">
            <GradeLevelModal
              onGradeSelect={HandleGradeSelection}
              showOnMount={true}
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-5rem)]">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 shadow-sm">
        <div className="px-4 py-6">
          <div className="text-center">
            <div className="flex items-center justify-center gap-3 mb-3">
              <div className="p-2 bg-primary rounded-full">
                <Brain className="h-6 w-6 text-white" />
              </div>
              <h1 className="text-3xl font-bold text-primary">SAT Coach</h1>
            </div>
            <p className="text-base text-gray-600 max-w-2xl mx-auto">
              Practice real test scenarios, track your progress, and boost your
              confidence
            </p>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="px-4 py-6">
        <div className="flex flex-col lg:flex-row gap-6 h-full">
          {/* QnA Section - 3/4 width on desktop, full width on mobile */}
          <div className="w-full lg:w-3/4">
            <div className="h-full">
              <SATCoachQnASection selectedGrade={selectedGradeLevel} />
            </div>
          </div>

          {/* Progress Dashboard - 1/4 width on desktop, full width on mobile */}
          <div className="w-full lg:w-1/4">
            <div className="lg:sticky lg:top-4 h-fit">
              <SATUsersProgressDashboard selectedGrade={selectedGradeLevel} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
