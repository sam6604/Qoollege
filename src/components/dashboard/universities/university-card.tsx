"use client";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { useState } from "react";
import type { UniversityFilterResult } from "@/types/university";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { GraduationCap } from "lucide-react";
import toast from "react-hot-toast";

interface UniversityCardProps {
  university: UniversityFilterResult;
  onToggleCompare?: (id: string) => void;
  compareCount?: number;
  showCompare?: boolean;
}

// Helper function to validate URLs
const isValidUrl = (urlString: string) => {
  if (!urlString) return false;

  try {
    // Handle relative URLs that start with /
    if (urlString.startsWith("/")) return true;

    // For absolute URLs, check if they're valid
    new URL(urlString);
    return true;
  } catch (e) {
    return false;
  }
};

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

  // Clamp value to a maximum of 1
  const clampedValue = Math.min(Math.max(value, 0), 1);

  return new Intl.NumberFormat("en-US", {
    style: "percent",
    maximumFractionDigits: 1,
  }).format(clampedValue);
};

export function UniversityCard({
  university,
  onToggleCompare,
  compareCount = 0,
  showCompare = false,
}: UniversityCardProps) {
  const router = useRouter();
  const [logoError, setLogoError] = useState(false);

  const handleCardClick = () => {
    router.push(`/universities/${university.id}`);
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

  const logoUrl = sanitizeUrl(university.logo_url);

  // Helper function to validate URLs
  const isValidUrl = (urlString: string) => {
    if (!urlString) return false;

    try {
      // Handle relative URLs that start with /
      if (urlString.startsWith("/")) return true;

      // For absolute URLs, check if they're valid
      new URL(urlString);
      return true;
    } catch (e) {
      return false;
    }
  };

  return (
    <div
      className="rounded-lg border bg-card p-6 hover:bg-main/5 duration-200 cursor-pointer relative flex flex-col h-[320px]"
      onClick={handleCardClick}
    >
      {/* Card content */}
      <div className="mb-4 flex items-start justify-between">
        <div className="flex items-center gap-3 max-w-[19rem]">
          <div className="h-10 w-10 rounded-lg flex-shrink-0 relative overflow-hidden bg-muted/30">
            {!logoError &&
            university.logo_url &&
            logoUrl &&
            isValidUrl(logoUrl) ? (
              <Image
                src={logoUrl || "/placeholder.svg"}
                alt={university.name}
                fill
                className="object-contain"
                onError={() => setLogoError(true)}
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <GraduationCap className="h-5 w-5 text-muted-foreground" />
              </div>
            )}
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
        <div>
          <p className="text-muted-foreground">In-State Tuition</p>
          <p className="font-medium">
            {formatCurrency(university.in_state_tuition)}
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
          }}
        >
          <Checkbox
            id={`compare-${university.id}`}
            checked={university.isCompared}
            disabled={!university.isCompared && compareCount >= 3}
            onCheckedChange={() => handleCompareToggle()}
          />

          <label
            htmlFor={`compare-${university.id}`}
            className={`text-sm font-medium leading-none ${
              !university.isCompared && compareCount >= 3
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
