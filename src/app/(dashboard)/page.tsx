"use client";

import { useState, useEffect } from "react";
import { MoveUpRight, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { HeroSlider } from "@/components/dashboard/hero-slider";
import { UniversityCard } from "@/components/dashboard/universities/university-card";
import { universities as initialUniversities } from "@/data/universities";
import { University } from "@/types/university";
import { useSession } from "next-auth/react";
import Link from "next/link";

export default function HomePage() {
  const [universities, setUniversities] = useState<University[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const session = useSession();

  // Fetch Universities from API
  useEffect(() => {
    const fetchUniversities = async () => {
      try {
        const response = await fetch(
          process.env.NEXT_PUBLIC_API_URL + `/api/v1/universities`
        );

        if (!response.ok) {
          throw new Error("Failed to fetch universities");
        }

        const data: University[] = await response.json();

        // Initialize isLiked & isCompared for first items
        const updatedUniversities = data.map((uni, i) => ({
          ...uni,
          isLiked: i === 0,
          isCompared: i === 0 || i === 1,
        }));

        setUniversities(updatedUniversities);
      } catch (err) {
        setError("Failed to load universities. Please try again.");
      } finally {
        setLoading(false);
      }
    };

    fetchUniversities();
  }, []);

  const toggleLike = (id: string) => {
    setUniversities(
      universities.map((uni) =>
        uni.uuid === id ? { ...uni, isLiked: !uni.isLiked } : uni
      )
    );
  };

  const toggleCompare = (id: string) => {
    setUniversities(
      universities.map((uni) =>
        uni.uuid === id ? { ...uni, isCompared: !uni.isCompared } : uni
      )
    );
  };


  const compareCount = universities.filter((uni) => uni.isCompared).length;

  return (
    <div className="mx-auto space-y-4 py-8 ">
      <div className="pointer-events-auto flex items-center justify-between gap-x-6 bg-primary px-6 py-2.5 sm:rounded-xl sm:py-3 sm:pl-4 sm:pr-3.5">
        <p className="text-sm leading-6 text-white">
          <Link href="/onboarding">
            <strong className="font-semibold">Onboarding Pending!</strong>
            <svg viewBox="0 0 2 2" className="mx-2 inline h-0.5 w-0.5 fill-current" aria-hidden="true">
              <circle cx={1} cy={1} r={1} />
            </svg>
            Seems like you haven't completed the onboarding process yet. Click here to get started!
          </Link>
        </p>
        {/* <button type="button" className="-m-3 flex-none p-3 focus-visible:outline-offset-[-4px]">
            <span className="sr-only">Dismiss</span>
            <X className="h-5 w-5 text-white" aria-hidden="true" />
          </button> */}
      </div>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-medium">Welcome back, {session.data?.user.firstName || "John"}!</h1>
          <p className="text-muted-foreground">{"Here's what's new."}</p>
        </div>
      </div>

      <HeroSlider />

      <div className="mx-auto">
        <div className="mb-6 flex items-center justify-between mt-6">
          <h2 className="text-xl font-medium">
            Universities matching your profile
          </h2>
          {compareCount > 0 && (
            <Button className="gap-2 
            h-8 text-xs rounded-md px-2
            sm:h-10 sm:px-4 sm:py-2 sm:text-sm
            " size={"sm"}>
              Compare Selected
              <MoveUpRight className="h-4 w-4" />
            </Button>
          )}
        </div>

        {/* Display Loading/Error Messages */}
        {loading && <p className="text-center text-gray-500">Loading universities...</p>}
        {error && <p className="text-center text-red-500">{error}</p>}

        {/* University Cards Grid */}
        {!loading && !error && (
          <div className="grid gap-6 lg:grid-cols-2">
            {universities.map((university) => (
              <Link href={`/universities/${university.uuid}/demo`} key={university.uuid}>
                <UniversityCard
                  university={university}
                  onToggleLike={toggleLike}
                  onToggleCompare={toggleCompare}
                />
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>

  );
}
