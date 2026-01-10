"use client";

import { useState, useEffect, useTransition } from "react";
import { Search, X, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import toast from "react-hot-toast";
import {
  getInterestsWithUserSelection,
  selectInterest,
  unselectInterest,
  createAndSelectInterest,
} from "@/lib/actions/interests";

interface Tag {
  id: string;
  name: string;
  selected: boolean;
}

export default function Interests() {
  const [tagLoading, setTagLoading] = useState(true);
  const [searchTag, setSearchTag] = useState("");
  const [tags, setTags] = useState<Tag[]>([]);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    const fetchInterests = async () => {
      setTagLoading(true);
      try {
        const result = await getInterestsWithUserSelection();

        if (!result.success) {
          toast.error(
            "error" in result ? result.error : "Failed to load interests"
          );
          return;
        }

        if ("data" in result) {
          setTags(result.data);
        }
      } catch (error: any) {
        console.error("Error fetching interests:", error);
        toast.error("Failed to load interests");
      } finally {
        setTagLoading(false);
      }
    };

    fetchInterests();
  }, []);

  const toggleTag = async (tag: Tag) => {
    startTransition(async () => {
      try {
        let result;
        if (tag.selected) {
          result = await unselectInterest(tag.id);
        } else {
          result = await selectInterest(tag.id);
        }

        if (!result.success) {
          toast.error(
            "error" in result
              ? result.error
              : `Failed to ${tag.selected ? "unselect" : "select"} interest`
          );
          return;
        }

        // Update local state
        setTags(
          tags.map((t) =>
            t.id === tag.id ? { ...t, selected: !t.selected } : t
          )
        );

        // Clear search term when adding an interest
        if (!tag.selected) {
          setSearchTag("");
        }

        toast.success(
          `Interest ${tag.selected ? "unselected" : "selected"} successfully`
        );
      } catch (error: any) {
        console.error(
          `Error ${tag.selected ? "unselecting" : "selecting"} interest:`,
          error
        );
        toast.error(
          `Failed to ${tag.selected ? "unselect" : "select"} interest`
        );
      }
    });
  };

  const createInterest = async () => {
    const trimmedSearchTag = searchTag.trim();
    if (!trimmedSearchTag) return;

    if (trimmedSearchTag.length < 2) {
      toast.error("Please enter a more descriptive interest.");
      return;
    }

    const normalized = trimmedSearchTag.toLowerCase().replace(/\s+/g, " ");
    const alreadyExists = tags.some(
      (tag) => tag.name.trim().toLowerCase().replace(/\s+/g, " ") === normalized
    );

    if (alreadyExists) {
      toast.error("This interest already exists.");
      return;
    }

    startTransition(async () => {
      try {
        const result = await createAndSelectInterest(trimmedSearchTag);

        if (!result.success) {
          toast.error(
            "error" in result ? result.error : "Failed to create interest"
          );
          return;
        }

        if ("data" in result) {
          // Update local state to show the interest as selected
          setTags((prevTags) => [...prevTags, result.data]);
          toast.success("New interest added and selected!");
          setSearchTag("");
        }
      } catch (error: any) {
        console.error("Error creating/selecting interest:", error);
        toast.error("Failed to create or select interest");
      }
    });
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
        <p className="text-muted-foreground text-sm">
          Tell us about your hobbies, passions, and interests outside academics.
        </p>
      </div>
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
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
            disabled={isPending}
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
                      className="rounded-full h-auto py-2 px-4 text-sm font-normal bg-primary text-primary-foreground border-transparent"
                      disabled={isPending}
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
                        className="rounded-full h-auto py-2 px-4 text-sm font-normal bg-background hover:dark:bg-background/50 hover:dark:border-border"
                        disabled={isPending}
                      >
                        {tag.name} <Plus className="ml-2 h-4 w-4" />
                      </Button>
                    ))}
                  </div>
                ) : searchTag.trim() === "" ? (
                  <div className="text-muted-foreground text-sm">
                    No interests found.
                  </div>
                ) : tags.some(
                    (tag) =>
                      tag.name.trim().toLowerCase() ===
                        searchTag.trim().toLowerCase() && tag.selected
                  ) ? (
                  <div className="text-muted-foreground text-sm">
                    You have already added <strong>{searchTag}</strong>. Perhaps
                    try searching for something else?
                  </div>
                ) : tags.some(
                    (tag) =>
                      tag.name.trim().toLowerCase() ===
                        searchTag.trim().toLowerCase() && !tag.selected
                  ) ? (
                  <div className="text-muted-foreground text-sm">
                    This interest already exists. You can find it in the list
                    above to add it!
                  </div>
                ) : (
                  <div className="text-muted-foreground text-sm">
                    No interests found. Would you like to create "
                    <strong>{searchTag}</strong>"?
                    <Button
                      variant="outline"
                      className="ml-2 px-3 py-1 text-sm"
                      onClick={createInterest}
                      disabled={isPending}
                    >
                      {isPending ? "Creating..." : "Create Interest"}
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
