"use client";
import { useRouter } from "next/navigation";
import type { UniversityFilterResult } from "@/types/university";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import toast from "react-hot-toast";
import Image from "next/image";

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

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const formatPercentage = (value: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "percent",
      maximumFractionDigits: 1,
    }).format(value);
  };

  const handleCardClick = () => {
    router.push(`/universities/${university.id}`);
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
        <div className="flex items-center gap-3 max-w-[19rem]">
          <div className="h-10 w-10 rounded-lg flex-shrink-0">
            <Image
              src={university.logo_url || "/placeholder.svg"}
              alt={university.name}
              className="h-full w-full object-contain"
            />
          </div>
          <div>
            <h3 className="font-medium line-clamp-1">{university.name}</h3>
            <p className="text-sm text-muted-foreground line-clamp-1">
              {university.location.city}, {university.location.state}
            </p>
          </div>
        </div>
        <div className="flex-shrink-0">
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
            {university.sat_scores.min}-{university.sat_scores.max}
          </p>
        </div>
        <div>
          <p className="text-muted-foreground">ACT Range</p>
          <p className="font-medium">
            {university.act_scores.min}-{university.act_scores.max}
          </p>
        </div>
        {/* <div>
          <p className="text-muted-foreground">In-State Tuition</p>
          <p className="font-medium">
            {formatCurrency(university.in_state_tuition)}
          </p>
        </div> */}
        <div>
          <p className="text-muted-foreground">Location</p>
          <p className="font-medium">
            {university.location.city}, {university.location.state}
          </p>
        </div>
        <div>dfjf</div>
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
