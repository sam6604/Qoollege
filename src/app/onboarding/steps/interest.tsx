"use client";

import { Search, X, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useState, useEffect } from "react";
import OnboardingCard from "@/components/onboarding/card";
import { fetchWithAuth } from "@/lib/api";
import toast from "react-hot-toast";
import Loader from "@/components/ui/loader";
import { Skeleton } from "@/components/ui/skeleton";

interface Tag {
  id: string;
  name: string;
  selected: boolean;
}

export default function Interest({ onComplete, onBack }: any) {
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [tags, setTags] = useState<Tag[]>([]);

  // Fetch interests and user-selected interests
  useEffect(() => {
    const fetchInterests = async () => {
      setLoading(true);
      try {
        // Fetch all available interests
        const interestsResponse = await fetch(
          process.env.NEXT_PUBLIC_API_URL + `/api/v1/interests/`
        );
        if (!interestsResponse.ok) throw new Error("Failed to fetch interests");
        const interestsData = await interestsResponse.json();

        // Fetch user's selected interests
        const selectedResponse = await fetchWithAuth(
          process.env.NEXT_PUBLIC_API_URL + `/api/v1/user-interest/me`
        );
        if (!selectedResponse.ok)
          throw new Error("Failed to fetch user interests");
        const selectedData = await selectedResponse.json();

        // Create a set of selected IDs for quick lookup
        const selectedIds = new Set(
          selectedData.map((item: { id: string }) => item.id)
        );

        // Merge interests with selection status
        const mergedTags = interestsData.map(
          (item: { id: string; name: string }) => ({
            ...item,
            selected: selectedIds.has(item.id),
          })
        );

        setTags(mergedTags);
      } catch (error: any) {
        console.error("Error fetching interests:", error.message);
      } finally {
        setLoading(false);
      }
    };

    fetchInterests();
  }, []);

  // Function to select an interest
  const selectInterest = async (tag: Tag) => {
    if (tag.selected) return; // Prevent re-selecting

    try {
      const response = await fetchWithAuth(
        process.env.NEXT_PUBLIC_API_URL + `/api/v1/user-interest/select`,
        {
          method: "POST",
          body: JSON.stringify([tag.id]),
        }
      );

      if (!response.ok) throw new Error("Failed to select interest");

      setTags(
        tags.map((t) => (t.id === tag.id ? { ...t, selected: true } : t))
      );
    } catch (error: any) {
      console.error("Error selecting interest:", error.message);
    }
  };

  // Function to unselect an interest
  const unselectInterest = async (tag: Tag) => {
    try {
      const response = await fetchWithAuth(
        process.env.NEXT_PUBLIC_API_URL + `/api/v1/user-interest/unselect`,
        {
          method: "DELETE",
          body: JSON.stringify([tag.id]),
        }
      );

      if (!response.ok) throw new Error("Failed to unselect interest");

      setTags(
        tags.map((t) => (t.id === tag.id ? { ...t, selected: false } : t))
      );
    } catch (error: any) {
      console.error("Error unselecting interest:", error.message);
    }
  };

  // Function to toggle between selecting and unselecting
  const toggleTag = (tag: Tag) => {
    if (!tag.selected) {
      selectInterest(tag);
    } else {
      unselectInterest(tag);
    }
  };

  // Separate selected and unselected interests
  const selectedTags = tags.filter((tag) => tag.selected);
  const filteredTags = searchTerm
    ? tags.filter(
        (tag) =>
          !tag.selected &&
          tag.name.toLowerCase().includes(searchTerm.toLowerCase())
      )
    : tags.filter((tag, index) => !tag.selected && index < 15);

  const handleNext = () => {
    if (selectedTags.length < 3) {
      toast.error("Select at least 3 interests before proceeding.");
      return;
    }
    onComplete({});
  };

  const SkeletonBadge = () => <Skeleton className="h-8 w-24 rounded-full" />;

  return (
    <OnboardingCard
      heading="Interests"
      subHeading="Tell us about your interests"
      onNext={onComplete}
      onBack={onBack}
      isLoading={loading}
    >
      <div className="w-full max-w-3xl mx-auto px-4 py-8 space-y-6">
        {/* <div className="text-center space-y-2">
          <p className="text-gray-600 text-sm sm:text-base">
            Search your interests.
          </p>
        </div> */}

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

        {loading ? (
          <>
            <div className="space-y-2">
              <h3 className="text-lg font-medium">Selected Interests</h3>
              <div className="flex flex-wrap gap-2">
                {[...Array(5)].map((_, index) => (
                  <SkeletonBadge key={`selected-${index}`} />
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <h3 className="text-lg font-medium">Explore Interests</h3>
              <div className="flex flex-wrap gap-2">
                {[...Array(10)].map((_, index) => (
                  <SkeletonBadge key={`explore-${index}`} />
                ))}
              </div>
            </div>
          </>
        ) : (
          <>
            {/* Selected Interests */}
            {tags.some((tag) => tag.selected) && (
              <div className="space-y-2">
                <h3 className="text-lg font-medium">Selected Interests</h3>
                <div className="flex flex-wrap gap-2">
                  {tags
                    .filter((tag) => tag.selected)
                    .map((tag) => (
                      <Button
                        key={tag.id}
                        variant="outline"
                        onClick={() => toggleTag(tag)}
                        className="rounded-full h-auto py-2 px-4 text-sm font-normal bg-[#4169E1] text-white hover:text-white border-transparent hover:bg-[#2851db]"
                        // disabled={isUpdating} // Disable while updating
                      >
                        {tag.name} <X className="ml-2 h-4 w-4" />
                      </Button>
                    ))}
                </div>
              </div>
            )}

            {/* Unselected Interests */}
            <div className="space-y-2">
              <h3 className="text-lg font-medium">Explore Interests</h3>
              {filteredTags.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {filteredTags.map((tag) => (
                    <Button
                      key={tag.id}
                      variant="outline"
                      onClick={() => toggleTag(tag)}
                      className="rounded-full h-auto py-2 px-4 text-sm font-normal bg-white text-black hover:bg-gray-50"
                      // disabled={isUpdating} // Disable while updating
                    >
                      {tag.name} <Plus className="ml-2 h-4 w-4" />
                    </Button>
                  ))}
                </div>
              ) : (
                <p className="text-gray-500 text-sm">
                  No Interests found with this keyword.
                </p>
              )}
            </div>
          </>
        )}
      </div>
    </OnboardingCard>
  );
}
