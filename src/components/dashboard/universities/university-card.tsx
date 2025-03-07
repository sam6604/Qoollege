"use client";

import type React from "react";
import { useRouter } from "next/navigation";
import type { University } from "@/types/university";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";

interface UniversityCardProps {
  university: University;
  onToggleCompare: (id: string) => void;
}

export function UniversityCard({
  university,
  onToggleCompare,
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
    router.push(`/universities/${university.uuid}`);
  };

  // Single handler for both checkbox and label
  const handleCompareToggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    onToggleCompare(university.uuid);
  };

  return (
    <div
      className="rounded-lg border bg-card p-6 block hover:bg-muted/5 duration-200 cursor-pointer relative"
      onClick={handleCardClick}
    >
      {/* Card content */}
      <div className="mb-4 flex items-start justify-between">
        <div className="flex items-center gap-3 max-w-[19rem]">
          <div className="h-10 w-10 rounded-lg">
            <img
              src={university.universityMedia.logo || "/placeholder.svg"}
              alt={university.universityName}
              className="h-full w-full object-cover"
            />
          </div>
          <div>
            <h3 className="font-medium">{university.universityName}</h3>
            <p className="text-sm text-muted-foreground">
              {university.location.address}
            </p>
          </div>
        </div>
        <div>
          <Badge variant="outline" className="text-xs">
            {university.academicData.typeOfSchool}
          </Badge>
        </div>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-4 text-sm">
        <div>
          <p className="text-muted-foreground">Acceptance Rate</p>
          <p className="font-medium">
            {formatPercentage(university.admissions.acceptanceRate)}
          </p>
        </div>
        <div>
          <p className="text-muted-foreground">Graduation Rate</p>
          <p className="font-medium">
            {formatPercentage(university.academicData.graduationRate)}
          </p>
        </div>
        <div>
          <p className="text-muted-foreground">SAT Range</p>
          <p className="font-medium">{university.admissions.satRange}</p>
        </div>
        <div>
          <p className="text-muted-foreground">ACT Range</p>
          <p className="font-medium">{university.admissions.actRange}</p>
        </div>
        <div>
          <p className="text-muted-foreground">In-State Tuition</p>
          <p className="font-medium">
            {formatCurrency(university.financialData.inStateTuition)}
          </p>
        </div>
        <div>
          <p className="text-muted-foreground">Student Population</p>
          <p className="font-medium">
            {university.location.studentPopulation.toLocaleString()}
          </p>
        </div>
      </div>

      <p className="mb-4 text-sm text-muted-foreground line-clamp-2">
        {Array.isArray(university.description)
          ? university.description.join(" ")
          : university.description}
      </p>

      {/* Compare checkbox - Improved implementation */}
      <div
        className="flex items-center gap-2 cursor-pointer"
        onClick={handleCompareToggle}
      >
        <Checkbox
          id={`compare-${university.uuid}`}
          checked={university.isCompared}
          className="cursor-pointer"
          // Using the same handler for consistency
          onClick={(e) => e.stopPropagation()}
        />
        <label
          htmlFor={`compare-${university.uuid}`}
          className="text-sm font-medium leading-none cursor-pointer"
        >
          Add to Compare
        </label>
      </div>
    </div>
  );
}
