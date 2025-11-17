"use client";

import { Loader2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { useQuery } from "@tanstack/react-query";
import { getUserEducation } from "@/lib/actions/admin/recommendations";

interface HighSchool {
  id: string;
  name: string | null;
  city?: string | null;
  state?: string | null;
}

interface EducationData {
  id: string;
  graduation_year?: number | null;
  cgpa?: number | null;
  sat?: number | null;
  act?: number | null;
  currently_studying: boolean;
  highschool?: HighSchool;
  owner_id: string;
}

interface EducationsResponse {
  data: EducationData[];
  count: number;
}

interface EducationDataProps {
  userId: string;
  isActive?: boolean;
}

export default function EducationData({ userId, isActive = true }: EducationDataProps) {
  // Fetch education data using server action
  const { data: educationData, isLoading: isLoadingEducation } =
    useQuery<EducationsResponse>({
      queryKey: ["educationData", userId],
      queryFn: async () => {
        try {
          const result = await getUserEducation(userId);
          if (result?.error) {
            console.error("Education fetch error:", result.error.message);
            return { data: [], count: 0 };
          }
          return result?.data as EducationsResponse;
        } catch (error) {
          console.error("Error fetching education data:", error);
          return { data: [], count: 0 };
        }
      },
      enabled: !!userId && isActive,
      staleTime: 5 * 60 * 1000, // 5 minutes
      refetchOnWindowFocus: false,
    });

  return (
    <Card className="shadow-sm border h-fit">
      <CardContent className="p-4">
        {isLoadingEducation ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-4 w-4 animate-spin text-gray-600 mr-2" />
            <span className="text-xs text-gray-600">Loading...</span>
          </div>
        ) : educationData && educationData.data.length > 0 ? (
          <div className="space-y-4">
            {educationData.data.map((education) => (
              <div
                key={education.id}
                className="space-y-2 border-b border-gray-100 pb-3 last:border-b-0 last:pb-0"
              >
                {education.highschool && (
                  <div className="flex items-start justify-between">
                    <span className="text-xs font-medium text-gray-600">
                      High School:
                    </span>
                    <span className="text-xs text-gray-900 text-left">
                      {education.highschool.name}
                      {education.highschool.city &&
                        education.highschool.state && (
                          <span className="block text-gray-500">
                            {education.highschool.city},{" "}
                            {education.highschool.state}
                          </span>
                        )}
                    </span>
                  </div>
                )}

                {education.graduation_year && (
                  <div className="flex items-start justify-between">
                    <span className="text-xs font-medium text-gray-600">
                      Graduation Year:
                    </span>
                    <span className="text-xs text-gray-900 text-left">
                      {education.graduation_year}
                    </span>
                  </div>
                )}

                {education.cgpa && (
                  <div className="flex items-start justify-between">
                    <span className="text-xs font-medium text-gray-600">
                      GPA:
                    </span>
                    <span className="text-xs text-gray-900 text-left">
                      {education.cgpa.toFixed(2)}
                    </span>
                  </div>
                )}

                {education.sat && (
                  <div className="flex items-start justify-between">
                    <span className="text-xs font-medium text-gray-600">
                      SAT Score:
                    </span>
                    <span className="text-xs text-gray-900 text-left">
                      {education.sat}
                    </span>
                  </div>
                )}

                {education.act && (
                  <div className="flex items-start justify-between">
                    <span className="text-xs font-medium text-gray-600">
                      ACT Score:
                    </span>
                    <span className="text-xs text-gray-900 text-left">
                      {education.act}
                    </span>
                  </div>
                )}

                <div className="flex items-start justify-between">
                  <span className="text-xs font-medium text-gray-600">
                    Status:
                  </span>
                  <span className="text-xs text-gray-900 text-left">
                    {education.currently_studying
                      ? "Currently Studying"
                      : "Completed"}
                  </span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-8">
            <p className="text-xs text-gray-500">No education data</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

