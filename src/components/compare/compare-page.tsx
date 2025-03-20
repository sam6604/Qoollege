"use client";

import type React from "react";

import { useState, useEffect, useRef } from "react";
import type { University } from "@/types/university";
import { useSearchParams, useRouter } from "next/navigation";
import {
  Building2,
  MapPin,
  Phone,
  Mail,
  X,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  Users,
  Award,
  Briefcase,
  MapPinned,
  BarChart3,
  Plus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { UniversityCard as SelectionCard } from "../dashboard/universities/university-card";
import { cn } from "@/lib/utils";
import { AnimatePresence } from "framer-motion";

export default function ComparePage({
  universities,
}: {
  universities: University[];
}) {
  const [selectedUniversities, setSelectedUniversities] = useState<
    University[]
  >([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const searchParams = useSearchParams();
  const router = useRouter();

  useEffect(() => {
    const uuid1 = searchParams.get("uuid1");
    const uuid2 = searchParams.get("uuid2");

    if (uuid1 && uuid2) {
      const selected = universities.filter(
        (uni) => uni.uuid === uuid1 || uni.uuid === uuid2
      );
      if (selected.length === 2) {
        setSelectedUniversities(selected);
      }
    }
  }, [searchParams, universities]);

  const handleSelect = (university: University) => {
    setSelectedUniversities((prev) => {
      // If already selected, remove it
      if (prev.some((u) => u.uuid === university.uuid)) {
        return prev.filter((u) => u.uuid !== university.uuid);
      }

      // If less than 2 are selected, add the new one
      if (prev.length < 2) {
        const newSelection = [...prev, university];

        if (newSelection.length === 2) {
          const [first, second] = newSelection;
          router.push(`?uuid1=${first.uuid}&uuid2=${second.uuid}`);
        }
        return newSelection;
      }

      // If already 2 selected, don't add more
      return prev;
    });
  };

  const handleDeselect = (uuid: string) => {
    router.back();
  };

  const scrollToIndex = (index: number) => {
    if (containerRef.current) {
      const containerWidth = containerRef.current.offsetWidth;
      containerRef.current.scrollTo({
        left: index * containerWidth,
        behavior: "smooth",
      });
      setCurrentIndex(index);
    }
  };

  const handleScroll = () => {
    if (containerRef.current) {
      const containerWidth = containerRef.current.offsetWidth;
      const scrollPosition = containerRef.current.scrollLeft;
      const newIndex = Math.round(scrollPosition / containerWidth);
      setCurrentIndex(newIndex);
    }
  };

  useEffect(() => {
    const container = containerRef.current;
    if (container) {
      container.addEventListener("scroll", handleScroll);
      return () => container.removeEventListener("scroll", handleScroll);
    }
  }, []);

  // Selection phase - show university cards for selection
  if (selectedUniversities.length < 2) {
    return (
      <div className="max-w-7xl h-full mx-auto p-4 md:p-6 lg:p-8">
        <h1 className="text-2xl font-bold mb-4">Compare Universities</h1>

        <p className="text-muted-foreground text-center mt-3 mb-6">
          Please select two universities to compare.{" "}
          {selectedUniversities.length === 1 ? "1 university selected." : ""}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
          {universities.map((uni) => {
            const isSelected = selectedUniversities.some(
              (u) => u.uuid === uni.uuid
            );
            const isSelectionDisabled =
              selectedUniversities.length >= 2 && !isSelected;

            return (
              <div key={uni.uuid} className="relative">
                {/* Selection overlay */}
                <div
                  className={cn(
                    "absolute inset-0 z-10 flex items-center justify-center transition-all duration-200",
                    isSelected
                      ? "bg-blue-500/20 border-2 border-blue-500 rounded-lg"
                      : isSelectionDisabled
                        ? "bg-gray-200/60 cursor-not-allowed"
                        : "bg-black/0 hover:bg-black/5 cursor-pointer"
                  )}
                  onClick={() => !isSelectionDisabled && handleSelect(uni)}
                >
                  {isSelected && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="bg-white"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleSelect(uni);
                      }}
                    >
                      Remove
                    </Button>
                  )}

                  {!isSelected && !isSelectionDisabled && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="bg-white opacity-0 group-hover:opacity-100 transition-opacity"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleSelect(uni);
                      }}
                    >
                      <Plus className="mr-1 h-4 w-4" /> Add to Compare
                    </Button>
                  )}
                </div>

                {/* University card */}
                <div className={cn(isSelectionDisabled && "opacity-50")}>
                  <SelectionCard
                    university={uni}
                    onToggleCompare={() => { }}
                    compareCount={selectedUniversities.length}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {selectedUniversities.length === 1 && (
          <div className="flex justify-center">
            <Button variant="default" className="mt-4" disabled>
              Select one more university to compare
            </Button>
          </div>
        )}
      </div>
    );
  }

  // Comparison phase - show detailed comparison
  return (
    <div className="max-w-7xl h-full mx-auto p-4 md:p-6 lg:p-8">
      <h1 className="text-2xl font-bold mb-4">Compare Universities</h1>

      <div className="relative">
        {/* Desktop View - Grid Layout */}
        <div className="hidden md:grid md:grid-cols-2 gap-6">
          {selectedUniversities.map((uni) => (
            <UniversityCard
              key={uni.uuid}
              university={uni}
              onDeselect={handleDeselect}
              isMobile={false}
            />
          ))}
        </div>

        {/* Mobile View - Full Width Side Scroll */}
        <div className="md:hidden">
          {/* Navigation Controls */}
          <div className="flex justify-between mb-4">
            <Button
              variant="outline"
              size="sm"
              onClick={() => scrollToIndex(Math.max(0, currentIndex - 1))}
              className="flex items-center gap-1"
              disabled={currentIndex === 0}
            >
              <ChevronLeft className="h-4 w-4" /> Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                scrollToIndex(
                  Math.min(selectedUniversities.length - 1, currentIndex + 1)
                )
              }
              className="flex items-center gap-1"
              disabled={currentIndex === selectedUniversities.length - 1}
            >
              Next <ChevronRight className="h-4 w-4" />
            </Button>
          </div>

          {/* Scrollable Container */}
          <div
            ref={containerRef}
            className="flex overflow-x-auto snap-x snap-mandatory scrollbar-hide"
          >
            {selectedUniversities.map((uni, index) => (
              <UniversityCard
                key={uni.uuid}
                university={uni}
                onDeselect={handleDeselect}
                isMobile={true}
                index={index}
                total={selectedUniversities.length}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

interface UniversityCardProps {
  university: University;
  onDeselect: (uuid: string) => void;
  isMobile: boolean;
  index?: number;
  total?: number;
}

function UniversityCard({
  university,
  onDeselect,
  isMobile,
  index,
  total,
}: UniversityCardProps) {
  const formatCurrency = (amount: number | undefined) => {
    if (amount === undefined || amount === null) return "No data available";
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const formatPercentage = (value: number | undefined) => {
    if (value === undefined || value === null) return "No data available";
    return new Intl.NumberFormat("en-US", {
      style: "percent",
      maximumFractionDigits: 1,
    }).format(value);
  };

  // Safe access helper function
  const safeGet = <T,>(accessor: () => T, fallback: T): T => {
    try {
      const value = accessor();
      return value !== undefined && value !== null ? value : fallback;
    } catch (e) {
      return fallback;
    }
  };

  return (
    <div
      className={cn(
        "border h-full rounded-lg px-6 pb-6 pt-2 shadow-sm transition",
        isMobile
          ? "min-w-full w-full flex-shrink-0 snap-center"
          : "hover:shadow-md",
        "flex flex-col h-full relative"
      )}
    >
      {isMobile && (
        <div>
          <div className="sticky top-16 bg-white z-10 pt-4 pb-2 px-2 rounded-md bg-slate-200">
            <div className="flex justify-between items-center mb-4">
              <span className="text-sm font-medium text-muted-foreground">
                {index! + 1} of {total}
              </span>
              <button
                onClick={() => onDeselect(university.uuid)}
                className="text-gray-500 hover:text-red-500 transition"
                aria-label="Remove university"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <h2 className={cn("font-bold mb-2", "text-2xl")}>{university.universityName}</h2>
          </div>
        </div>
      )}

      {!isMobile && (
        <div className="sticky top-16 bg-white z-10 pt-4 pb-2 px-2 rounded-md bg-slate-200">
          <button
            onClick={() => onDeselect(university.uuid)}
            className="absolute top-4 right-4 text-gray-500 hover:text-red-500 transition"
          >
            <X className="w-5 h-5" />
          </button>
          <h2
            className={cn("font-bold mb-2", isMobile ? "text-2xl" : "text-xl")}
          >
            {university.universityName}
          </h2>
        </div>
      )}

      <div className="flex items-center text-muted-foreground mb-4">
        <Building2 className={cn("mr-2", isMobile ? "w-5 h-5" : "w-4 h-4")} />
        {safeGet(
          () => university.academicData.typeOfSchool,
          "No data available"
        )}
      </div>

      {/* Basic Contact Information */}
      <div className={cn("space-y-3", isMobile && " sticky space-y-4 mb-6")}>
        <div className="flex items-center space-x-3">
          <Phone className="w-5 h-5 text-blue-500 flex-shrink-0" />
          {safeGet(() => university.contactInformation.phone, "") ? (
            <a
              href={`tel:${university.contactInformation.phone}`}
              className="text-blue-600 hover:underline"
            >
              {university.contactInformation.phone}
            </a>
          ) : (
            <span className="text-muted-foreground">No phone available</span>
          )}
        </div>
        <div className="flex items-center space-x-3">
          <Mail className="w-5 h-5 text-green-500 flex-shrink-0" />
          {safeGet(() => university.contactInformation.email, "") ? (
            <a
              href={`mailto:${university.contactInformation.email}`}
              className="text-blue-600 hover:underline"
            >
              {university.contactInformation.email}
            </a>
          ) : (
            <span className="text-muted-foreground">No email available</span>
          )}
        </div>
        <div className="flex items-start space-x-3">
          <MapPin className="w-5 h-5 text-red-500 mt-1 flex-shrink-0" />
          <a
            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(university.contactInformation.address)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="not-italic hover:text-primary hover:underline transition-colors flex items-start"
            aria-label={`Open ${university.universityName} location in Google Maps`}
          >
            <address className="not-italic">{safeGet(
              () => university.contactInformation.address,
              "No address available"
            )}</address>
          </a>
        </div>
      </div>

      {/* Admissions Section */}
      <SectionHeader
        icon={<GraduationCap className="w-5 h-5" />}
        title="Admissions"
      />
      <div className="space-y-3 mb-6">
        <div className="flex justify-between items-center">
          <span className="text-muted-foreground">Acceptance Rate</span>
          <div className="flex items-center">
            <span className="font-medium">
              {formatPercentage(
                safeGet(() => university.admissions.acceptanceRate, undefined)
              )}
            </span>
          </div>
        </div>
        {safeGet(() => university.admissions.acceptanceRate, undefined) !==
          undefined && (
            <div className="w-full bg-gray-200 rounded-full h-2.5">
              <div
                className="bg-blue-600 h-2.5 rounded-full"
                style={{
                  width: `${university.admissions.acceptanceRate * 100}%`,
                }}
              ></div>
            </div>
          )}

        <div className="flex justify-between">
          <span className="text-muted-foreground">SAT Range</span>
          <span className="font-medium">
            {safeGet(() => university.admissions.satRange, "No data available")}
          </span>
        </div>

        <div className="flex justify-between">
          <span className="text-muted-foreground">ACT Range</span>
          <span className="font-medium">
            {safeGet(() => university.admissions.actRange, "No data available")}
          </span>
        </div>

        <div className="flex justify-between">
          <span className="text-muted-foreground">Average GPA</span>
          <span className="font-medium">
            {safeGet(() => university.admissions.avgGPA, undefined) !==
              undefined
              ? university.admissions.avgGPA.toFixed(1)
              : "No data available"}
          </span>
        </div>

        <div className="flex justify-between">
          <span className="text-muted-foreground">Test Optional</span>
          <span className="font-medium">
            {safeGet(() => university.admissions.testOptional, undefined) !==
              undefined
              ? university.admissions.testOptional
                ? "Yes"
                : "No"
              : "No data available"}
          </span>
        </div>
      </div>

      {/* Student Demographics */}
      <SectionHeader
        icon={<Users className="w-5 h-5" />}
        title="Student Demographics"
      />
      <div className="space-y-3 mb-6">
        <div className="flex justify-between">
          <span className="text-muted-foreground">Student Population</span>
          <span className="font-medium">
            {safeGet(() => university.location.studentPopulation, undefined) !==
              undefined
              ? university.location.studentPopulation.toLocaleString()
              : "No data available"}
          </span>
        </div>

        <div className="flex justify-between">
          <span className="text-muted-foreground">International Students</span>
          <span className="font-medium">
            {formatPercentage(
              safeGet(
                () =>
                  university.diversityCulture.demographics
                    .internationalPercentage,
                undefined
              )
            )}
          </span>
        </div>

        {/* Gender Distribution */}
        <div>
          <span className="text-sm text-muted-foreground">
            Gender Distribution
          </span>
          {safeGet(
            () =>
              Object.entries(university.diversityCulture.demographics.gender)
                .length,
            0
          ) > 0 ? (
            <div className="flex flex-wrap gap-2 mt-1">
              {Object.entries(
                university.diversityCulture.demographics.gender
              ).map(([gender, percentage]) => (
                <Badge
                  key={gender}
                  variant="outline"
                  className="flex items-center gap-1"
                >
                  {gender}: {formatPercentage(percentage)}
                </Badge>
              ))}
            </div>
          ) : (
            <div className="text-sm mt-1 text-muted-foreground">
              No data available
            </div>
          )}
        </div>
      </div>

      {/* Academic Outcomes */}
      <SectionHeader
        icon={<Award className="w-5 h-5" />}
        title="Academic Outcomes"
      />
      <div className="space-y-3 mb-6">
        <div className="flex justify-between items-center">
          <span className="text-muted-foreground">Graduation Rate</span>
          <span className="font-medium">
            {formatPercentage(
              safeGet(() => university.academicData.graduationRate, undefined)
            )}
          </span>
        </div>
        {safeGet(() => university.academicData.graduationRate, undefined) !==
          undefined && (
            <div className="w-full bg-gray-200 rounded-full h-2.5">
              <div
                className="bg-green-600 h-2.5 rounded-full"
                style={{
                  width: `${university.academicData.graduationRate * 100}%`,
                }}
              ></div>
            </div>
          )}

        {/* Special Designations */}
        {safeGet(() => university.diversityCulture.specialDesignations, [])
          .length > 0 && (
            <div>
              <span className="text-sm text-muted-foreground">
                Special Designations
              </span>
              <div className="flex flex-wrap gap-2 mt-1">
                {university.diversityCulture.specialDesignations.map(
                  (designation, i) => (
                    <Badge key={i} variant="secondary" className="text-xs">
                      {designation}
                    </Badge>
                  )
                )}
              </div>
            </div>
          )}
      </div>

      {/* Career Outcomes */}
      <SectionHeader
        icon={<Briefcase className="w-5 h-5" />}
        title="Career Outcomes"
      />
      <div className="space-y-3 mb-6">
        <div className="flex justify-between items-center">
          <span className="text-muted-foreground">Job Placement Rate</span>
          <span className="font-medium">
            {formatPercentage(
              safeGet(
                () => university.careerOutcomes.jobPlacementRate,
                undefined
              )
            )}
          </span>
        </div>
        {safeGet(
          () => university.careerOutcomes.jobPlacementRate,
          undefined
        ) !== undefined && (
            <div className="w-full bg-gray-200 rounded-full h-2.5">
              <div
                className="bg-purple-600 h-2.5 rounded-full"
                style={{
                  width: `${university.careerOutcomes.jobPlacementRate * 100}%`,
                }}
              ></div>
            </div>
          )}

        <div>
          <span className="text-sm text-muted-foreground">
            Internship Opportunities
          </span>
          <p className="text-sm mt-1">
            {safeGet(
              () => university.careerOutcomes.internshipOpportunities,
              "No data available"
            )}
          </p>
        </div>
      </div>

      {/* Campus Information */}
      <SectionHeader
        icon={<MapPinned className="w-5 h-5" />}
        title="Campus Information"
      />
      <div className="space-y-3 mb-6">
        <div className="flex justify-between">
          <span className="text-muted-foreground">Location Type</span>
          <span className="font-medium capitalize">
            {safeGet(() => university.location.urbanRural, "No data available")}
          </span>
        </div>

        {/* Local Amenities */}
        <div>
          <span className="text-sm text-muted-foreground">Local Amenities</span>
          {safeGet(() => university.location.localAmenities, []).length > 0 ? (
            <div className="flex flex-wrap gap-2 mt-1">
              {university.location.localAmenities
                .slice(0, 5)
                .map((amenity, i) => (
                  <Badge key={i} variant="outline" className="text-xs">
                    {amenity}
                  </Badge>
                ))}
              {university.location.localAmenities.length > 5 && (
                <Badge variant="outline" className="text-xs">
                  +{university.location.localAmenities.length - 5} more
                </Badge>
              )}
            </div>
          ) : (
            <div className="text-sm mt-1 text-muted-foreground">
              No data available
            </div>
          )}
        </div>

        {/* Athletics */}
        <div>
          <span className="text-sm text-muted-foreground">Athletics</span>
          <div className="mt-1">
            <div className="flex justify-between">
              <span className="text-sm">NCAA Division</span>
              <span className="text-sm font-medium">
                {safeGet(
                  () => university.extracurricularAthletics.ncaaDivision,
                  "No data available"
                )}
              </span>
            </div>
            {safeGet(
              () => university.extracurricularAthletics.sportsClubPrograms,
              []
            ).length > 0 ? (
              <div className="flex flex-wrap gap-2 mt-2">
                {university.extracurricularAthletics.sportsClubPrograms
                  .slice(0, 3)
                  .map((sport, i) => (
                    <Badge key={i} variant="outline" className="text-xs">
                      {sport}
                    </Badge>
                  ))}
                {university.extracurricularAthletics.sportsClubPrograms.length >
                  3 && (
                    <Badge variant="outline" className="text-xs">
                      +
                      {university.extracurricularAthletics.sportsClubPrograms
                        .length - 3}{" "}
                      more
                    </Badge>
                  )}
              </div>
            ) : (
              <div className="text-sm mt-1 text-muted-foreground">
                No sports data available
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Major Offerings */}
      <SectionHeader
        icon={<BarChart3 className="w-5 h-5" />}
        title="Major Offerings"
      />
      {safeGet(() => university.admissions.majorOfferings, []).length > 0 ? (
        <div className="border rounded-lg divide-y mb-6">
          {university.admissions.majorOfferings
            .slice(0, 5)
            .map((program, index) => (
              <div key={index} className="p-3">
                <h4 className="font-medium">{program}</h4>
              </div>
            ))}
          {university.admissions.majorOfferings.length > 5 && (
            <div className="p-3 text-center text-sm text-muted-foreground">
              +{university.admissions.majorOfferings.length - 5} more majors
            </div>
          )}
        </div>
      ) : (
        <div className="text-muted-foreground mb-6">
          No major offerings data available
        </div>
      )}

      {/* Financial Information */}
      <SectionHeader
        icon={<span className="text-xl">$</span>}
        title="Student Costs"
      />
      <div className="space-y-2 mb-6">
        <div className="flex justify-between">
          <span className="text-muted-foreground">In-State Tuition</span>
          <span className="font-medium">
            {formatCurrency(
              safeGet(() => university.financialData.inStateTuition, undefined)
            )}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Out-of-State Tuition</span>
          <span className="font-medium">
            {formatCurrency(
              safeGet(
                () => university.financialData.outOfStateTuition,
                undefined
              )
            )}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Average Financial Aid</span>
          <span className="font-medium">
            {formatCurrency(
              safeGet(() => university.financialData.avgFinancialAid, undefined)
            )}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">On-Campus Living</span>
          <span className="font-medium">
            {formatCurrency(
              safeGet(
                () => university.financialData.costOfLiving?.onCampus,
                undefined
              )
            )}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Off-Campus Living</span>
          <span className="font-medium">
            {formatCurrency(
              safeGet(
                () => university.financialData.costOfLiving?.offCampus,
                undefined
              )
            )}
          </span>
        </div>
      </div>

      {/* Notable Scholarships */}
      {safeGet(() => university.financialData.notableScholarships, []).length >
        0 && (
          <>
            <h4 className="font-medium text-sm mb-2">Notable Scholarships</h4>
            <div className="space-y-1 mb-6">
              {university.financialData.notableScholarships.map(
                (scholarship, i) => (
                  <div key={i} className="text-sm">
                    • {scholarship}
                  </div>
                )
              )}
            </div>
          </>
        )}

      <div className={cn("mt-auto", isMobile ? "pt-6" : "pt-4")}>
        <a
          href={safeGet(() => university.officialWebsite, "#") || "#"}
          target="_blank"
          rel="noopener noreferrer"
        >
          <Button className="w-full">Visit Website</Button>
        </a>
      </div>
    </div>
  );
}

// Helper component for section headers
function SectionHeader({
  icon,
  title,
}: {
  icon: React.ReactNode;
  title: string;
}) {
  return (
    <div className="flex items-center gap-2 font-medium text-lg mb-3 mt-4">
      {icon}
      <h3>{title}</h3>
    </div>
  );
}
