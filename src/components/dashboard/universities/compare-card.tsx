"use client";
import { useRouter } from "next/navigation";
import type { UniversityFilterResult } from "@/types/university";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import toast from "react-hot-toast";
import { UniversityLogo } from "@/components/ui/university-logo";
import { formatPercentage, formatScoreRange, formatCGPARange } from "@/lib/university-formatting";

interface UniversityCardProps {
  university: UniversityFilterResult;
  onToggleCompare?: (id: string) => void;
  compareCount?: number;
  showCompare?: boolean;
}

export function UniversityCard({
  university,
  onToggleCompare,
  compareCount = 0,
  showCompare = false,
}: UniversityCardProps) {
  const router = useRouter();


  const handleCardClick = () => {
    router.push(`/universities/${university.slug || university.id}`);
  };

  // Handle compare toggle with limit check
  const handleCompareToggle = () => {
    if (!onToggleCompare) return;

    // If not already compared and already at limit, show toast
    if (!university.isCompared && compareCount >= 4) {
      toast.error(
        "You can only compare up to 4 colleges at a time. Please remove one to add another."
      );
      return;
    }

    onToggleCompare(university.id);
  };

  return (
    <div
      className="rounded-lg border bg-card p-6 hover:bg-muted/5 duration-200 cursor-pointer relative flex flex-col h-[320px]"
      onClick={handleCardClick}
    >
      {/* Card content */}
      <div className="mb-4 flex items-start justify-between">
        <div className="flex items-center gap-3 max-w-76">
          <div className="h-10 w-10 rounded-lg shrink-0 relative overflow-hidden">
            <UniversityLogo
              src={university.logo_url}
              alt={university.name}
              fill
              fallbackClassName="w-full h-full rounded-lg"
            />
          </div>
          <div>
            <h3 className="font-medium line-clamp-1">{university.name}</h3>
            <p className="text-sm text-muted-foreground line-clamp-1">
              {university.location.city}, {university.location.state}
            </p>
          </div>
        </div>
        <div className="shrink-0">
          <Badge variant="outline" className="text-xs">
            {university.type}
          </Badge>
        </div>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-4 text-sm">
        <div>
          <p className="text-muted-foreground">Acceptance Rate</p>
          <p className="font-medium">
            {formatPercentage(university.admission_rate)}
          </p>
        </div>
        <div>
          <p className="text-muted-foreground">Graduation Rate</p>
          <p className="font-medium">
            {formatPercentage(university.graduation_rate)}
          </p>
        </div>
        <div>
          <p className="text-muted-foreground">SAT Range</p>
          <p className="font-medium">
            {formatScoreRange(university.sat_min, university.sat_avg, university.sat_perc50, university.sat_perc75)}
          </p>
        </div>
        <div>
          <p className="text-muted-foreground">ACT Range</p>
          <p className="font-medium">
            {formatScoreRange(university.act_min, university.act_avg, university.act_perc50, university.act_perc75)}
          </p>
        </div>
        <div>
          <p className="text-muted-foreground">Location</p>
          <p className="font-medium">
            {university.location.city}, {university.location.state}
          </p>
        </div>
      </div>

      {/* Compare checkbox - Only show if comparison mode is active or this university is already compared */}
      {onToggleCompare && (
        <div
          className="flex items-center gap-2 mt-auto"
          onClick={(e) => {
            e.stopPropagation(); // Prevent card click
            handleCompareToggle();
          }}
        >
          <Checkbox
            id={`compare-${university.id}`}
            checked={university.isCompared}
            disabled={!university.isCompared && compareCount >= 4}
            onCheckedChange={() => handleCompareToggle()}
            onClick={(e) => e.stopPropagation()} // Prevent triggering card click
          />

          <label
            htmlFor={`compare-${university.id}`}
            className={`text-sm font-medium leading-none ${
              !university.isCompared && compareCount >= 4
                ? "cursor-not-allowed opacity-70"
                : "cursor-pointer"
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            Add to Compare
          </label>
        </div>
      )}
    </div>
  );
}
