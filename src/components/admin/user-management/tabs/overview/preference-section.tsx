"use client";

import { Loader2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { useQuery } from "@tanstack/react-query";
import { getUserPreferences } from "@/lib/actions/admin/recommendations";

interface UserPreferences {
  majors?: string[];
  preferred_states?: string[];
  campus_size?: string;
  campus_setting?: string;
  school_type?: string;
  athletics?: string[];
  extracurriculars?: string[];
  max_tuition?: number;
  [key: string]: any;
}

interface PreferenceSectionProps {
  userId: string;
  isActive?: boolean;
}

export default function PreferenceSection({ userId, isActive = true }: PreferenceSectionProps) {
  // Fetch preferences data using server action
  const {
    data: preferencesData,
    isLoading: isLoadingPreferences,
    error: preferencesError,
  } = useQuery<UserPreferences>({
    queryKey: ["preferencesData", userId],
    queryFn: async () => {
      try {
        const result = await getUserPreferences(userId);
        if (result?.error) {
          console.error("Preferences fetch error:", result.error.message);
          return {};
        }
        return (result?.data || {}) as UserPreferences;
      } catch (error) {
        console.error("Error fetching preferences data:", error);
        return {};
      }
    },
    enabled: !!userId && isActive,
    staleTime: 5 * 60 * 1000, // 5 minutes
    refetchOnWindowFocus: false,
  });

  return (
    <Card className="shadow-sm border h-fit">
      <CardContent className="p-4">
        {isLoadingPreferences ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-4 w-4 animate-spin text-gray-600 mr-2" />
            <span className="text-xs text-gray-600">Loading...</span>
          </div>
        ) : preferencesError ? (
          <div className="text-center py-8">
            <p className="text-xs text-red-500">
              Error loading preferences
            </p>
          </div>
        ) : preferencesData &&
          Object.keys(preferencesData).length > 0 ? (
          <div className="h-64 overflow-y-auto">
            <pre className="text-xs text-gray-900 whitespace-pre-wrap break-words">
              {JSON.stringify(preferencesData, null, 2)}
            </pre>
          </div>
        ) : (
          <div className="text-center py-8">
            <p className="text-xs text-gray-500">No preferences data</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

