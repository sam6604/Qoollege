"use client";

import { Search, X, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useState, useEffect } from "react";
import OnboardingCard from "@/components/onboarding/card";
import { fetchWithAuth } from "@/lib/api";
import toast from "react-hot-toast";

interface Activity {
  id: string;
  name: string;
  selected: boolean;
}

export default function ExtraActivities({ onComplete, onBack }: any) {
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [activities, setActivities] = useState<Activity[]>([]);

  // Fetch extra activities and user-selected activities
  useEffect(() => {
    const fetchActivities = async () => {
      setLoading(true);
      try {
        // Fetch all available activities
        const activitiesResponse = await fetch(
          process.env.NEXT_PUBLIC_PORTAL_URL + `/api/v1/activities/`
        );
        if (!activitiesResponse.ok)
          throw new Error("Failed to fetch activities");
        const activitiesData = await activitiesResponse.json();

        // Fetch user's selected activities
        const selectedResponse = await fetchWithAuth(
          process.env.NEXT_PUBLIC_PORTAL_URL + `/api/v1/user-activity/me`
        );
        if (!selectedResponse.ok)
          throw new Error("Failed to fetch user activities");
        const selectedData = await selectedResponse.json();

        // Create a set of selected IDs for quick lookup
        const selectedIds = new Set(
          selectedData.map((item: { id: string }) => item.id)
        );

        // Merge activities with selection status
        const mergedActivities = activitiesData.map(
          (item: { id: string; name: string }) => ({
            ...item,
            selected: selectedIds.has(item.id),
          })
        );

        setActivities(mergedActivities);
      } catch (error: any) {
        console.error("Error fetching activities:", error.message);
      } finally {
        setLoading(false);
      }
    };

    fetchActivities();
  }, []);

  // Function to select an activity
  const selectActivity = async (activity: Activity) => {
    if (activity.selected) return;

    try {
      const response = await fetchWithAuth(
        process.env.NEXT_PUBLIC_PORTAL_URL + `/api/v1/user-activity/select`,
        {
          method: "POST",
          body: JSON.stringify([activity.id]),
        }
      );

      if (!response.ok) throw new Error("Failed to select activity");

      setActivities(
        activities.map((a) =>
          a.id === activity.id ? { ...a, selected: true } : a
        )
      );
    } catch (error: any) {
      console.error("Error selecting activity:", error.message);
    }
  };

  // Function to unselect an activity
  const unselectActivity = async (activity: Activity) => {
    try {
      const response = await fetchWithAuth(
        process.env.NEXT_PUBLIC_PORTAL_URL + `/api/v1/user-activity/unselect`,
        {
          method: "DELETE",
          body: JSON.stringify([activity.id]),
        }
      );

      if (!response.ok) throw new Error("Failed to unselect activity");

      setActivities(
        activities.map((a) =>
          a.id === activity.id ? { ...a, selected: false } : a
        )
      );
    } catch (error: any) {
      console.error("Error unselecting activity:", error.message);
    }
  };

  // Function to toggle between selecting and unselecting
  const toggleActivity = (activity: Activity) => {
    if (!activity.selected) {
      selectActivity(activity);
    } else {
      unselectActivity(activity);
    }
  };

  // Separate selected and unselected activities
  const selectedActivities = activities.filter((activity) => activity.selected);
  const filteredActivities = searchTerm
    ? activities.filter(
        (activity) =>
          !activity.selected &&
          activity.name.toLowerCase().includes(searchTerm.toLowerCase())
      )
    : activities.filter((activity, index) => !activity.selected && index < 15);

  const handleNext = () => {
    if (selectedActivities.length < 3) {
      toast.error("Select at least 3 interests before proceeding.");
      return;
    }
    onComplete({});
  };
  return (
    <OnboardingCard
      heading="Extra Activities"
      subHeading="Select your preferred activities."
      onNext={handleNext}
      onBack={onBack}
      isLoading={loading}
    >
      <div className="w-full max-w-3xl mx-auto px-4 py-8 space-y-6">
        <div className="text-center space-y-2">
          <p className="text-gray-600 text-sm sm:text-base">
            Search activities you are interested in.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
            <Input
              type="text"
              placeholder="Search"
              className="pl-9 w-full"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>

        {/* Selected Activities */}
        {selectedActivities.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-lg font-medium">Selected Activities</h3>
            <div className="flex flex-wrap gap-2">
              {selectedActivities.map((activity) => (
                <Button
                  key={activity.id}
                  variant="outline"
                  onClick={() => toggleActivity(activity)}
                  className="rounded-full h-auto py-2 px-4 text-sm font-normal bg-[#4169E1] text-white border-transparent hover:bg-[#2851db]"
                >
                  {activity.name} <X className="ml-2 h-4 w-4" />
                </Button>
              ))}
            </div>
          </div>
        )}

        {/* Unselected Activities (Visible + Search Results) */}
        <div className="space-y-2">
          <h3 className="text-lg font-medium">Explore Activities</h3>
          {filteredActivities.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {filteredActivities.map((activity) => (
                <Button
                  key={activity.id}
                  variant="outline"
                  onClick={() => toggleActivity(activity)}
                  className="rounded-full h-auto py-2 px-4 text-sm font-normal bg-white text-black hover:bg-gray-50"
                >
                  {activity.name} <Plus className="ml-2 h-4 w-4" />
                </Button>
              ))}
            </div>
          ) : (
            <p className="text-gray-500 text-sm">
              No activities found with this keyword.
            </p>
          )}
        </div>
      </div>
    </OnboardingCard>
  );
}
