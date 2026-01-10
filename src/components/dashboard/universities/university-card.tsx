"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { UniversityFilterResult } from "@/types/university";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { UniversityLogo } from "@/components/ui/university-logo";
import { Star } from "lucide-react";
import toast from "react-hot-toast";

interface UniversityCardProps {
  university: UniversityFilterResult;
  onToggleCompare?: (id: string) => void;
  compareCount?: number;
  showCompare?: boolean;
  onToggleSave?: (id: string) => void;
}

function sanitizeUrl(url?: string) {
  if (!url) return null;
  if (url.startsWith("//")) return "https:" + url;
  return url;
}

const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(amount);
};

const formatPercentage = (value: number | undefined | null) => {
  if (value === undefined || value === null) return "0%";

  // Value is now already a percentage (0-100), not decimal (0-1)
  // Clamp value between 0 and 100
  const clampedValue = Math.min(Math.max(value, 0), 100);

  return `${clampedValue.toFixed(1)}%`;
};

const formatSchoolSize = (size: number | undefined | null) => {
  if (size === undefined || size === null) return "N/A";

  if (size >= 1000) {
    return new Intl.NumberFormat("en-US", {
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(size);
  }

  return new Intl.NumberFormat("en-US").format(size);
};

const formatScoreRange = (
  min: number | null,
  avg: number | null,
  perc50: number | null,
  perc75: number | null
) => {
  // If no minimum score, show N/A
  if (!min || min < 1) {
    return "N/A";
  }

  // Handle obviously invalid placeholder data
  if (min === 400) {
    return "N/A";
  }

  // Determine the best "max" value to use for range
  let maxValue = null;

  // Prefer 75th percentile, then 50th percentile, then average
  if (perc75 && perc75 > min && perc75 !== 400) {
    maxValue = perc75;
  } else if (perc50 && perc50 > min && perc50 !== 400) {
    maxValue = perc50;
  } else if (avg && avg > min && avg !== 400) {
    maxValue = avg;
  }

  // If we have a valid range, show it
  if (maxValue && maxValue !== min) {
    return `${min}-${maxValue}`;
  }

  // Otherwise, just show minimum with "+" indicator
  return `${min}+`;
};

const formatCGPARange = (
  min: number | null,
  avg: number | null,
  perc50: number | null,
  perc75: number | null
) => {
  // If no minimum CGPA, show N/A
  if (min === null || min === undefined || min < 0.1) {
    return "N/A";
  }

  // Format CGPA to 1 decimal place
  const formatGPA = (value: number) => value.toFixed(1);

  // Determine the best "max" value to use for range
  let maxValue = null;

  // Prefer 75th percentile, then 50th percentile, then average
  if (perc75 !== null && perc75 > min && perc75 <= 4.0) {
    maxValue = perc75;
  } else if (perc50 !== null && perc50 > min && perc50 <= 4.0) {
    maxValue = perc50;
  } else if (avg !== null && avg > min && avg <= 4.0) {
    maxValue = avg;
  }

  // If we have a valid range, show it
  if (maxValue !== null && Math.abs(maxValue - min) > 0.01) {
    return `${formatGPA(min)}-${formatGPA(maxValue)}`;
  }

  // Otherwise, just show minimum with "+" indicator
  return `${formatGPA(min)}+`;
};

export function UniversityCard({
  university,
  onToggleCompare,
  compareCount = 0,
  showCompare = false,
  onToggleSave,
}: UniversityCardProps) {
  const router = useRouter();
  const [isSaving, setIsSaving] = useState(false);

  const handleCardClick = () => {
    router.push(`/universities/${university.slug || university.id}`);
  };

  // Handle compare toggle with limit check
  const handleCompareToggle = () => {
    if (!onToggleCompare) return;

    // If not already compared and already at limit, show toast
    if (!university.isCompared && compareCount >= 3) {
      toast.error(
        "You can only compare three colleges at a time. Please remove one to add another."
      );
      return;
    }

    onToggleCompare(university.id);
  };

  // Handle save toggle
  const handleSaveToggle = async () => {
    if (!onToggleSave || isSaving) return;

    setIsSaving(true);
    onToggleSave(university.id);
    // Reset saving state after a short delay
    setTimeout(() => setIsSaving(false), 500);
  };

  const logoUrl = sanitizeUrl(university.logo_url);

  return (
    <div
      className="group rounded-xl border border-border/50 bg-card/50 backdrop-blur-sm p-6 hover:bg-card hover:border-border hover:shadow-lg transition-all duration-300 cursor-pointer relative flex flex-col"
      onClick={handleCardClick}
    >
      {/* Enhanced Header */}
      <div className="mb-5 flex items-start justify-between">
        <div className="flex items-center gap-4 max-w-76">
          <div className="h-12 w-12 rounded-xl shrink-0 relative overflow-hidden ring-1 ring-border/20">
            <UniversityLogo
              src={logoUrl}
              alt={university.name}
              fill
              className="p-1"
              fallbackClassName="w-full h-full rounded-xl"
            />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="font-semibold text-foreground line-clamp-2 leading-tight mb-1">
              {university.name}
            </h3>
            <p className="text-sm text-muted-foreground flex items-center gap-1">
              <span className="inline-block w-1 h-1 rounded-full bg-muted-foreground/60"></span>
              {university.location.city}, {university.location.state}
            </p>
          </div>
        </div>
        <div className="shrink-0">
          <Badge
            variant="secondary"
            className="text-xs font-medium px-3 py-1 bg-primary/10 text-primary border-0"
          >
            {university.type}
          </Badge>
        </div>
      </div>

      {/* Enhanced Metrics Grid */}
      <div className="mb-4 grid grid-cols-3 gap-4">
        <div className="space-y-1">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
            Admission Rate
          </p>
          <p className="text-sm font-semibold text-foreground">
            {formatPercentage(university.admission_rate)}
          </p>
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
            Graduation Rate
          </p>
          <p className="text-sm font-semibold text-foreground">
            {formatPercentage(university.graduation_rate)}
          </p>
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
            School Size
          </p>
          <p className="text-sm font-semibold text-foreground">
            {formatSchoolSize(university.school_size)} students
          </p>
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
            SAT Range
          </p>
          <p className="text-sm font-semibold text-primary">
            {formatScoreRange(
              university.sat_min,
              university.sat_avg,
              university.sat_perc50,
              university.sat_perc75
            )}
          </p>
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
            ACT Range
          </p>
          <p className="text-sm font-semibold text-primary">
            {formatScoreRange(
              university.act_min,
              university.act_avg,
              university.act_perc50,
              university.act_perc75
            )}
          </p>
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
            GPA Range
          </p>
          <p className="text-sm font-semibold text-primary">
            {formatCGPARange(
              university.cgpa_min,
              university.cgpa_avg,
              university.cgpa_perc50,
              university.cgpa_perc75
            )}
          </p>
        </div>
      </div>

      {/* Enhanced Compare and Save Section */}
      {(onToggleCompare || onToggleSave) && (
        <div
          className="mt-auto pt-4 border-t border-border/30 space-y-3"
          onClick={(e) => {
            e.stopPropagation(); // Prevent card click
          }}
        >
          {/* Save Button */}
          {onToggleSave && (
            <button
              onClick={handleSaveToggle}
              disabled={isSaving}
              className={`flex items-center gap-2 text-sm font-medium leading-none transition-colors ${
                isSaving
                  ? "cursor-not-allowed text-muted-foreground/50"
                  : "cursor-pointer hover:text-foreground"
              } ${university.isSaved ? "text-yellow-600 dark:text-yellow-500" : "text-muted-foreground"}`}
            >
              <Star
                className={`h-4 w-4 transition-all ${
                  university.isSaved ? "fill-yellow-500 stroke-yellow-600" : ""
                }`}
              />
              <span>{university.isSaved ? "Favorite" : "Add to Favorites"}</span>
            </button>
          )}

          {/* Compare Checkbox */}
          {onToggleCompare && (
            <div className="flex items-center gap-3">
              <Checkbox
                id={`compare-${university.id}`}
                checked={university.isCompared}
                disabled={!university.isCompared && compareCount >= 3}
                onCheckedChange={() => handleCompareToggle()}
                className="data-[state=checked]:bg-primary data-[state=checked]:border-primary"
              />

              <label
                htmlFor={`compare-${university.id}`}
                className={`text-sm font-medium leading-none transition-colors ${
                  !university.isCompared && compareCount >= 3
                    ? "cursor-not-allowed text-muted-foreground/50"
                    : "cursor-pointer text-muted-foreground hover:text-foreground"
                }`}
                onClick={(e) => e.stopPropagation()}
              >
                {university.isCompared ? "Added to Compare" : "Add to Compare"}
              </label>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
