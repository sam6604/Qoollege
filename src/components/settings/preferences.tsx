"use client";

import { useState, useEffect } from "react";
import { Search, X, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fetchWithAuth } from "@/lib/api";
import { Skeleton } from "@/components/ui/skeleton";
import toast from "react-hot-toast";
import { useQueryClient } from "@tanstack/react-query";

interface Tag {
  id: string;
  name: string;
  selected: boolean;
}

export default function PreferencesContent() {
  const [tagLoading, setTagLoading] = useState(true);
  const [searchTag, setSearchTag] = useState("");
  const [tags, setTags] = useState<Tag[]>([]);
  const [isUpdating, setIsUpdating] = useState(false);
  const [creatingInterest, setCreatingInterest] = useState(false);
  const queryClient = useQueryClient()

  useEffect(() => {
    const fetchInterests = async () => {
      try {
        let interestsResponse;

        // Fetch interests data
        try {
          interestsResponse = await fetch(
            process.env.NEXT_PUBLIC_API_URL + `/api/v1/interests/`
          );
        } catch (fetchError) {
          console.error("Network error fetching interests:", fetchError);
          toast.error(
            "Unable to connect to the server. Please check your internet connection and try again."
          );
          return;
        }

        // Handle interests API HTTP errors
        if (!interestsResponse.ok) {
          const status = interestsResponse.status;
          console.error(`HTTP error fetching interests: ${status}`);

          try {
            const errorData = await interestsResponse.json();

            switch (status) {
              case 400:
                toast.error(
                  "Invalid request. Please refresh the page and try again."
                );
                break;
              case 401:
                toast.error("Your session has expired. Please sign in again.");
                break;
              case 403:
                toast.error(
                  "You don't have permission to access interests data."
                );
                break;
              case 404:
                toast.error(
                  "Interests data not found. Please contact support."
                );
                break;
              case 429:
                toast.error(
                  "Too many requests. Please wait a moment and try again."
                );
                break;
              case 500:
                toast.error(
                  "Server error while loading interests. Please try again."
                );
                break;
              case 502:
              case 503:
              case 504:
                toast.error(
                  "Service temporarily unavailable. Please try again in a few minutes."
                );
                break;
              default:
                toast.error(
                  errorData.message ||
                    "Failed to load interests. Please try again."
                );
            }
          } catch (parseError) {
            console.error(
              "Failed to parse interests error response:",
              parseError
            );
            // Keep the default error message based on status
          }
          return;
        }

        // Parse interests response
        let interestsData;
        try {
          interestsData = await interestsResponse.json();
        } catch (parseError) {
          console.error("Failed to parse interests response:", parseError);
          toast.error("Failed to process interests data. Please try again.");
          return;
        }

        // Validate interests data structure
        if (!Array.isArray(interestsData)) {
          console.error("Invalid interests data format:", interestsData);
          toast.error(
            "Received invalid interests data. Please refresh the page."
          );
          return;
        }

        let selectedResponse;

        // Fetch user's selected interests
        try {
          selectedResponse = await fetchWithAuth(
            process.env.NEXT_PUBLIC_API_URL + `/api/v1/user-interest/me`
          );
        } catch (fetchError) {
          console.error("Network error fetching user interests:", fetchError);
          toast.error(
            "Unable to load your selected interests. Please check your connection and try again."
          );
          return;
        }

        // Handle user interests API HTTP errors
        if (!selectedResponse.ok) {
          const status = selectedResponse.status;
          console.error(`HTTP error fetching user interests: ${status}`);

          const errorMessage =
            "Failed to load your selected interests. Please try again.";

          try {
            const errorData = await selectedResponse.json();

            switch (status) {
              case 400:
                toast.error(
                  "Invalid request for user interests. Please refresh the page."
                );
                break;
              case 401:
                toast.error("Your session has expired. Please sign in again.");
                break;
              case 403:
                toast.error(
                  "You don't have permission to access your interests data."
                );
                break;
              case 404:
                // 404 might be normal if user has no interests selected yet
                toast.error("No user interests found");
                // Set empty selected data and continue
                const mergedTagsEmpty = interestsData.map(
                  (item: { id: string; name: string }) => ({
                    ...item,
                    selected: false,
                  })
                );
                setTags(mergedTagsEmpty);
                return;
              case 429:
                toast.error(
                  "Too many requests. Please wait a moment and try again."
                );
                break;
              case 500:
                toast.error(
                  "Server error while loading your interests. Please try again."
                );
                break;
              case 502:
              case 503:
              case 504:
                toast.error(
                  "Service temporarily unavailable. Please try again in a few minutes."
                );
                break;
              default:
                toast.error(
                  errorData.message ||
                    "Failed to load your selected interests. Please try again."
                );
            }
          } catch (parseError) {
            console.error(
              "Failed to parse user interests error response:",
              parseError
            );
            // Keep the default error message based on status
          }

          toast.error(errorMessage);
          return;
        }

        // Parse user interests response
        let selectedData;
        try {
          selectedData = await selectedResponse.json();
        } catch (parseError) {
          console.error("Failed to parse user interests response:", parseError);
          toast.error(
            "Failed to process your interests data. Please try again."
          );
          return;
        }

        // Validate selected data structure
        if (!Array.isArray(selectedData)) {
          console.error("Invalid user interests data format:", selectedData);
          toast.error(
            "Received invalid user interests data. Please refresh the page."
          );
          return;
        }

        // Process and merge the data
        try {
          const selectedIds = new Set(
            selectedData.map((item: { id: string }) => item.id)
          );
          const mergedTags = interestsData.map(
            (item: { id: string; name: string }) => ({
              ...item,
              selected: selectedIds.has(item.id),
            })
          );

          setTags(mergedTags);
        } catch (processingError) {
          console.error("Error processing interests data:", processingError);
          toast.error(
            "Failed to process interests data. Please refresh the page."
          );
          return;
        }
      } catch (error: any) {
        console.error("Unexpected error in fetchInterests:", error);

        // Check if it's a network error
        if (error instanceof TypeError && error.message.includes("fetch")) {
          toast.error(
            "Unable to connect to the server. Please check your internet connection and try again."
          );
        } else {
          toast.error(
            "An unexpected error occurred while loading interests. Please try again."
          );
        }
      } finally {
        setTagLoading(false);
      }
    };

    fetchInterests();
  }, []);

  const toggleTag = async (tag: Tag) => {
    setIsUpdating(true);
    try {
      const url = tag.selected
        ? `/api/v1/user-interest/unselect`
        : `/api/v1/user-interest/select`;
      const method = tag.selected ? "DELETE" : "POST";

      const response = await fetchWithAuth(
        process.env.NEXT_PUBLIC_API_URL + url,
        {
          method,
          body: JSON.stringify([tag.id]),
        }
      );

      if (!response.ok)
        toast.error(
          `Failed to ${tag.selected ? "unselect" : "select"} interest`
        );

      // Invalidate the query to refetch preferences
      queryClient.invalidateQueries({ queryKey: ["recommendations"] });
      queryClient.invalidateQueries({ queryKey: ["recommendations-poll"] });
      
      setTags(
        tags.map((t) => (t.id === tag.id ? { ...t, selected: !t.selected } : t))
      );

      // Clear search term when adding an interest
      if (!tag.selected) {
        setSearchTag("");
      }
    } catch (error: any) {
      console.error(
        `Error ${tag.selected ? "unselecting" : "selecting"} interest:`,
        error.message
      );
    } finally {
      setIsUpdating(false);
    }
  };

  const createInterest = async () => {
    const trimmedSearchTag = searchTag.trim();
    if (!trimmedSearchTag) return;
    setCreatingInterest(true);

    if (trimmedSearchTag.length < 2) {
      toast.error("Please enter a more descriptive interest.");
      setCreatingInterest(false);
      return;
    }

    const normalized = trimmedSearchTag.toLowerCase().replace(/\s+/g, " ");
    const alreadyExists = tags.some(
      (tag) => tag.name.trim().toLowerCase().replace(/\s+/g, " ") === normalized
    );

    if (alreadyExists) {
      toast.error("This interest already exists.");
      setCreatingInterest(false);
      return;
    }

    try {
      // First create the new interest
      const response = await fetchWithAuth(
        `${
          process.env.NEXT_PUBLIC_API_URL
        }/api/v1/interests/?name=${encodeURIComponent(searchTag)}`,
        {
          method: "POST",
        }
      );

      if (!response.ok) throw new Error("Failed to create interest");
      const newInterest: Tag = await response.json();

      // Then immediately select the newly created interest
      const selectResponse = await fetchWithAuth(
        `${process.env.NEXT_PUBLIC_API_URL}/api/v1/user-interest/select`,
        {
          method: "POST",
          body: JSON.stringify([newInterest.id]),
        }
      );

      if (!selectResponse.ok) throw new Error("Failed to select new interest");

      // Update local state to show the interest as selected
      setTags((prevTags) => [
        ...prevTags,
        { ...newInterest, selected: true }, // Set selected to true
      ]);

      toast.success("New Interest added and selected!");
      setSearchTag("");
    } catch (error: any) {
      console.error("Error creating/selecting interest:", error.message);
      toast.error("Failed to create or select interest");
    } finally {
      setCreatingInterest(false);
    }
  };

  const search = searchTag.trim().toLowerCase();
  const filteredTags = tags
    .filter((tag) => {
      const name = tag.name.toLowerCase();
      return !tag.selected && name.includes(search);
    })
    .slice(0, 25);

  const SkeletonBadge = () => <Skeleton className="h-8 w-24 rounded-full" />;

  return (
    <div className="w-full max-w-8xl mx-auto px-4 py-2 space-y-6">
      {/* Non-Academic Interests subtitle and description */}
      <div>
        <h2 className="text-xl font-semibold">Non-Academic Interests</h2>
        <p className="text-gray-600 text-sm">
          Tell us about your hobbies, passions, and interests outside academics.
        </p>
      </div>
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
          <Input
            type="text"
            placeholder="Search or add non-academic interest"
            className="pl-9 w-full"
            value={searchTag}
            onChange={(e) => setSearchTag(e.target.value)}
            onKeyDown={(e) => {
              if (
                e.key === "Enter" &&
                searchTag.trim() &&
                filteredTags.length === 0
              ) {
                createInterest();
              }
            }}
          />
        </div>
      </div>

      {tagLoading ? (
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
                      className="rounded-full h-auto py-2 px-4 text-sm font-normal bg-[#4169E1] hover:text-white text-white border-transparent hover:bg-[#2851db] whitespace-nowrap"
                      disabled={isUpdating}
                    >
                      {tag.name} <X className="ml-2 h-4 w-4" />
                    </Button>
                  ))}
              </div>
            </div>
          )}

          <div className="space-y-2">
            {filteredTags.length > 0 || searchTag ? (
              <>
                <h3 className="text-lg font-medium">Explore Interests</h3>
                {filteredTags.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {filteredTags.map((tag) => (
                      <Button
                        key={tag.id}
                        variant="outline"
                        onClick={() => toggleTag(tag)}
                        className="rounded-full h-auto py-2 px-4 text-sm font-normal bg-white text-black hover:bg-gray-50 whitespace-nowrap"
                        disabled={isUpdating}
                      >
                        {tag.name} <Plus className="ml-2 h-4 w-4" />
                      </Button>
                    ))}
                  </div>
                ) : searchTag.trim() === "" ? (
                  <div className="text-gray-500 text-sm">
                    No interests found.
                  </div>
                ) : tags.some(
                    (tag) =>
                      tag.name.trim().toLowerCase() ===
                        searchTag.trim().toLowerCase() && tag.selected
                  ) ? (
                  <div className="text-gray-500 text-sm">
                    You have already added <strong>{searchTag}</strong>. Perhaps
                    try searching for something else?
                  </div>
                ) : tags.some(
                    (tag) =>
                      tag.name.trim().toLowerCase() ===
                        searchTag.trim().toLowerCase() && !tag.selected
                  ) ? (
                  <div className="text-gray-500 text-sm">
                    This interest already exists. You can find it in the list
                    above to add it!
                  </div>
                ) : (
                  <div className="text-gray-500 text-sm">
                    No interests found. Would you like to create "
                    <strong>{searchTag}</strong>"?
                    <Button
                      variant="outline"
                      className="ml-2 px-3 py-1 text-sm"
                      onClick={createInterest}
                      disabled={creatingInterest}
                    >
                      {creatingInterest ? "Creating..." : "Create Interest"}
                    </Button>
                  </div>
                )}
              </>
            ) : null}
          </div>
        </>
      )}
    </div>
  );
}
