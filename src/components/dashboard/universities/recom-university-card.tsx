"use client";

import { Heart } from "lucide-react";
import Image from "next/image";
import type { RecommendedUniversity, University } from "@/types/university";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { GraduationCap } from "lucide-react";
import Link from "next/link";

interface UniversityCardProps {
  university: RecommendedUniversity;
  onToggleLike: (id: string) => void;
  onToggleCompare: (id: string) => void;
}

export function RecomUniversityCard({
  university,
  onToggleLike,
  onToggleCompare,
}: UniversityCardProps) {
  const getMatchColor = (percentage: number) => {
    if (percentage >= 95) return "bg-emerald-500 text-white";
    if (percentage >= 60) return "bg-primary text-white";
    return "bg-primary text-white";
  };

  return (
    <Link href={`/universities/${university.uuid}/demo`}>
      <div className="rounded-lg border bg-card p-6 block hover:bg-main/5 duration-200">
        <div className="mb-4 flex items-start justify-between">
          <div className="flex items-center gap-3 max-w-[19rem]">
            <div className="h-10 w-10 rounded-lg">
              <img
                src={
                  university.university.universityMedia.logo ||
                  "/placeholder.svg"
                }
                alt={university.university.universityName}
                width={40}
                height={40}
                className="h-full w-full object-cover"
              />
              {/* <GraduationCap className="h-10 w-10 text-gray-700" /> */}
            </div>
            <div>
              <h3 className="font-medium">
                {university.university.universityName}
              </h3>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span
              className={cn(
                "rounded-full px-3 py-1 text-xs font-medium",
                getMatchColor(university.user_score)
              )}
            >
              {university.user_score}% match
            </span>
            <Button
              variant="ghost"
              size="icon"
              className="text-muted-foreground hover:text-primary"
              onClick={() => onToggleLike(university.uuid)}
            >
              <Heart
                className={cn(
                  "h-4 w-4",
                  university.isLiked ? "fill-primary text-primary" : ""
                )}
              />
              <span className="sr-only">
                {university.isLiked ? "Unlike" : "Like"}{" "}
                {university.university.universityName}
              </span>
            </Button>
          </div>
        </div>
        <p className="mb-4 text-sm text-muted-foreground line-clamp-2">
          {university.university.description}
        </p>
        <div className="flex items-center gap-2">
          <Checkbox
            id={`compare-${university.uuid}`}
            checked={university.isCompared}
            onCheckedChange={() => onToggleCompare(university.uuid)}
          />
          <label
            htmlFor={`compare-${university.uuid}`}
            className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
          >
            Add to Compare
          </label>
        </div>
      </div>
    </Link>
  );
}
