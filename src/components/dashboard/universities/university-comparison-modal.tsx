"use client";

import type React from "react";
import { useState, useEffect, useRef } from "react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  MapPin,
  Phone,
  Mail,
  X,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  BarChart3,
  DollarSign,
  School,
  BookOpen,
  Trophy,
  ExternalLink,
  CalendarFoldIcon,
} from "lucide-react";
import type { University } from "@/types/university";
import Image from "next/image";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { ensureUrlProtocol } from "@/lib/utils";

interface UniversityComparisonModalProps {
  universityIds: string[];
  isOpen: boolean;
  onClose: () => void;
}

export function UniversityComparisonModal({
  universityIds,
  isOpen,
  onClose,
}: UniversityComparisonModalProps) {
  const [universities, setUniversities] = useState<University[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);

  // Fetch university data
  useEffect(() => {
    if (!isOpen || universityIds.length === 0) return;

    const fetchUniversities = async () => {
      setLoading(true);
      setError(null);

      try {
        const results = await Promise.all(
          universityIds.map(async (id) => {
            const response = await fetch(
              `${process.env.NEXT_PUBLIC_API_URL}/api/v1/university/${id}`
            );

            if (!response.ok) {
              throw new Error(`Failed to fetch college with ID: ${id}`);
            }

            return await response.json();
          })
        );

        setUniversities(results);
      } catch (err) {
        console.error("Error fetching colleges:", err);
        setError("Failed to load colleges data. Please try again.");
      } finally {
        setLoading(false);
      }
    };

    fetchUniversities();
  }, [isOpen, universityIds]);

  // Handle horizontal scrolling on mobile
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

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-[95vw] w-full lg:w-[1200px] h-[90vh] p-0 overflow-hidden flex flex-col">
        <div className="flex flex-col h-full">
          {/* Header */}
          <div className="p-4 border-b sticky top-0 bg-background z-10 flex items-center justify-between">
            <DialogTitle className="text-lg sm:text-xl font-bold">College Comparison</DialogTitle>
            <Button variant="ghost" size="icon" onClick={onClose}>
              <X className="h-4 w-4" />
              <span className="sr-only">Close</span>
            </Button>
          </div>

          {/* Content */}
          <ScrollArea className="flex-1 overflow-auto">
            <div className="p-2 sm:p-4">
              {loading ? (
                <div className="flex justify-center items-center h-64">
                  <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
                </div>
              ) : error ? (
                <div className="text-center p-6 text-red-500">{error}</div>
              ) : (
                <>
                  {/* Desktop View - Grid Layout */}
                  <div
                    className="hidden lg:grid gap-4"
                    style={{
                      gridTemplateColumns: `repeat(${universities.length}, 1fr)`,
                    }}
                  >
                    {universities.map((university, index) => (
                      <UniversityComparisonCard
                        key={`desktop-${index}`}
                        university={university}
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
                        onClick={() =>
                          scrollToIndex(Math.max(0, currentIndex - 1))
                        }
                        className="flex items-center gap-1"
                        disabled={currentIndex === 0}
                      >
                        <ChevronLeft className="h-4 w-4" /> Previous
                      </Button>
                      <div className="text-sm text-muted-foreground">
                        {currentIndex + 1} of {universities.length}
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          scrollToIndex(
                            Math.min(universities.length - 1, currentIndex + 1)
                          )
                        }
                        className="flex items-center gap-1"
                        disabled={currentIndex === universities.length - 1}
                      >
                        Next <ChevronRight className="h-4 w-4" />
                      </Button>
                    </div>

                    {/* Scrollable Container */}
                    <div
                      ref={containerRef}
                      className="flex overflow-x-auto snap-x snap-mandatory scrollbar-hide"
                    >
                      {universities.map((university, index) => (
                        <UniversityComparisonCard
                          key={`mobile-${index}`}
                          university={university}
                          isMobile={true}
                          index={index}
                          total={universities.length}
                        />
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>
          </ScrollArea>
        </div>
      </DialogContent>
    </Dialog>
  );
}

interface UniversityComparisonCardProps {
  university: University;
  isMobile: boolean;
  index?: number;
  total?: number;
}

function UniversityComparisonCard({
  university,
  isMobile,
  index,
  total,
}: UniversityComparisonCardProps) {
  // Helper function to format currency
  const formatCurrency = (amount: number | undefined | null) => {
    if (amount === undefined || amount === null) return "Not available";
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }).format(amount);
  };

  // Helper function to format percentage
  const formatPercentage = (value: number | undefined | null) => {
    if (value === undefined || value === null) return "Not available";
    return new Intl.NumberFormat("en-US", {
      style: "percent",
      maximumFractionDigits: 1,
    }).format(value);
  };

  // Safe access helper function with improved error handling
  const safeGet = <T,>(accessor: () => T, fallback: T): T => {
    try {
      const value = accessor();
      return value !== undefined && value !== null ? value : fallback;
    } catch (e) {
      return fallback;
    }
  };

  // Get university name
  const universityName = university.name || "College";

  // Get logo URL
  const logoUrl = safeGet(() => university.media?.logo_url, "");

  // Get contact information
  const contactPhone = safeGet(() => university.contact?.phone, "");
  const contactEmail = safeGet(() => university.contact?.email, "");

  // Get location information
  const address = safeGet(() => university.location?.address, "");
  const city = safeGet(() => university.location?.city, "");
  const state = safeGet(() => university.location?.state, "");

  // Get school type/ownership
  const schoolType = safeGet(() => university.academics?.ownership, "");

  // Get admission rate
  const admissionRate = safeGet(
    () => university.academics?.admission_rate,
    null
  );

  // Get graduation rate
  const graduationRate = safeGet(
    () => university.academics?.graduation_rate,
    null
  );

  // Get tuition information
  const inStateTuition = safeGet(
    () => university.academics?.tuition?.in_state,
    null
  );
  const outStateTuition = safeGet(
    () => university.academics?.tuition?.out_of_state,
    null
  );

  // Get SAT/ACT information
  const satScores = university.admissions?.SAT;
  const actScores = university.admissions?.ACT;
  const cgpaScores = university.admissions?.CGPA;

  // Get test optional information
  const testOptional = safeGet(() => university.admissions?.optional, null);
  
  // Get website URL
  const websiteUrl = ensureUrlProtocol(university.website);

  const hasValidSAT = (() => {
    if (!satScores) return false;
  
    return (
      (satScores.perc25 !== null && satScores.perc25 !== 0) ||
      (satScores.perc50 !== null && satScores.perc50 !== 0) ||
      (satScores.perc75 !== null && satScores.perc75 !== 0) 
    );
  })();
  
  const hasValidACT = actScores &&
  (
    (actScores.perc25 !== null && actScores.perc25 !== 0) ||
    (actScores.perc50 !== null && actScores.perc50 !== 0) ||
    (actScores.perc75 !== null && actScores.perc75 !== 0) 
  );

  const hasValidCGPA = cgpaScores &&
  (
    (cgpaScores.perc25 !== null && cgpaScores.perc25 !== 0) ||
    (cgpaScores.perc50 !== null && cgpaScores.perc50 !== 0) ||
    (cgpaScores.perc75 !== null && cgpaScores.perc75 !== 0)
  );

  const hasValidDeadline = (() => {
    const deadline = safeGet(() => university.academics?.deadline, null);
    if (!deadline) return false;
  
    return (
      (deadline.early_action != null && deadline.early_action !== "") ||
      (deadline.regular != null && deadline.regular !== "") ||
      (deadline.transfer != null && deadline.transfer !== "")
    );
  })();
  
  const hasValidApplicationMethods = (() => {
    const methods = safeGet(() => university.academics?.application_methods, null);
    if (!methods) return false;
  
    return (
      (methods.common_app_url != null && methods.common_app_url !== "") ||
      (methods.institution_url != null && methods.institution_url !== "")
    );
  })();
  
  return (
    <div
      className={cn(
        "border rounded-lg p-4 shadow-sm transition",
        isMobile ? "min-w-full w-full flex-shrink-0 snap-center" : "",
        "flex flex-col h-full"
      )}
    >
      {/* University Header */}
      <div className="flex items-center gap-3 mb-4">
        <div className="h-12 w-12 relative rounded-lg overflow-hidden bg-muted flex-shrink-0">
          {logoUrl && logoUrl.trim() !== "" ? (
            <Image
              src={logoUrl || "/placeholder.svg"}
              alt={`${universityName} logo`}
              fill
              className="object-contain"
            />
          ) : (
            <div className="flex items-center justify-center h-full w-full">
              <School className="h-6 w-6 text-muted-foreground" />
            </div>
          )}
        </div>
        <div>
          <h3 className="font-bold text-lg line-clamp-1">{universityName}</h3>
          <div className="flex items-center text-sm text-muted-foreground">
            <MapPin className="h-3 w-3 mr-1 flex-shrink-0" />
            <span className="line-clamp-1">
              {city && state
                ? `${city}, ${state}`
                : address
                  ? address
                  : "Location not available"}
            </span>
          </div>
        </div>
      </div>

      <Tabs defaultValue="overview" className="w-full">
        <TabsList className="grid w-full grid-cols-4 mb-4">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="academics">Academics</TabsTrigger>
          <TabsTrigger value="admissions">Admissions</TabsTrigger>
          <TabsTrigger value="costs">Costs</TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-muted/30 p-3 rounded-lg">
              <p className="text-xs text-muted-foreground">Type</p>
              <p className="font-medium">{schoolType || "Not available"}</p>
            </div>
            <div className="bg-muted/30 p-3 rounded-lg">
              <p className="text-xs text-muted-foreground">Website</p>
              {websiteUrl ? (
                <Link
                href={websiteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-600 underline inline-flex items-center gap-1"
              >
                Visit <ExternalLink className="h-3 w-3" />
              </Link>
              ) : (
                <p className="font-medium">Not available</p>
              )}
            </div>
          </div>

          <div className="space-y-3">
            <SectionHeader
              icon={<GraduationCap className="h-4 w-4" />}
              title="Key Statistics"
            />

            <div className="space-y-4">
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-sm text-muted-foreground">
                    Acceptance Rate
                  </span>
                  <span className="text-sm font-medium">
                    {formatPercentage(admissionRate)}
                  </span>
                </div>
                {admissionRate !== null && (
                  <Progress
                    indicatorClassName="bg-blue-500"
                    value={admissionRate * 100}
                    max={100}
                    className="h-2"
                  />
                )}
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-sm text-muted-foreground">
                    Graduation Rate
                  </span>
                  <span className="text-sm font-medium">
                    {formatPercentage(graduationRate)}
                  </span>
                </div>
                {graduationRate !== null && (
                  <Progress
                    indicatorClassName="bg-green-500"
                    value={graduationRate * 100}
                    max={100}
                    className="h-2"
                  />
                )}
              </div>

              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">
                  In-State Tuition
                </span>
                <span className="text-sm font-medium">
                  {formatCurrency(inStateTuition)}
                </span>
              </div>

              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">
                  Out-of-State Tuition
                </span>
                <span className="text-sm font-medium">
                  {formatCurrency(outStateTuition)}
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <SectionHeader
              icon={<Phone className="h-4 w-4" />}
              title="Contact Information"
            />

            <div className="space-y-2">
              {contactPhone && (
                <div className="flex items-center gap-2">
                  <Phone className="h-4 w-4 text-blue-500" />
                  <a
                    href={`tel:${contactPhone}`}
                    className="text-sm text-blue-600 hover:underline"
                  >
                    {contactPhone}
                  </a>
                </div>
              )}

              {contactEmail && (
                <div className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-green-500" />
                  <a
                    href={`mailto:${contactEmail}`}
                    className="text-sm text-blue-600 hover:underline"
                  >
                    {contactEmail}
                  </a>
                </div>
              )}

              {address && (
                <div className="flex items-start gap-2">
                  <MapPin className="h-4 w-4 text-red-500 mt-0.5" />
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                      city && state ? `${address}, ${city}, ${state}` : address
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-blue-600 hover:underline"
                  >
                    {city && state ? `${address}, ${city}, ${state}` : address}
                  </a>
                </div>
              )}

              {!contactPhone && !contactEmail && !address && (
                <p className="text-sm text-muted-foreground">
                  No contact information available
                </p>
              )}
            </div>
          </div>
        </TabsContent>

        {/* Academics Tab */}
        <TabsContent value="academics" className="space-y-4">
          <div className="space-y-3">
            <SectionHeader
              icon={<BookOpen className="h-4 w-4" />}
              title="Programs"
            />

            {university.programs && university.programs.length > 0 ? (
              <div className="space-y-2">
                {university.programs.slice(0, 5).map((program, index) => (
                  <div key={index} className="border rounded-lg p-2">
                    <p className="font-medium text-sm">{program.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {program.designation} • {program.duration} years •{" "}
                      {program.credits} credits
                    </p>
                  </div>
                ))}
                {university.programs.length > 5 && (
                  <p className="text-xs text-muted-foreground text-center">
                    +{university.programs.length - 5} more programs
                  </p>
                )}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                No program information available
              </p>
            )}
          </div>

          <div className="space-y-3">
            <SectionHeader
              icon={<Trophy className="h-4 w-4" />}
              title="Athletics"
            />

            {university.athletics && university.athletics.length > 0 ? (
              <div className="space-y-2">
                {university.athletics.slice(0, 5).map((sport, index) => (
                  <div
                    key={index}
                    className="flex justify-between items-center border rounded-lg p-2"
                  >
                    <div>
                      <p className="font-medium text-sm">{sport.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {sport.gender} • {sport.division}
                      </p>
                    </div>
                    <Badge variant="outline">Division {sport.div_num}</Badge>
                  </div>
                ))}
                {university.athletics.length > 5 && (
                  <p className="text-xs text-muted-foreground text-center">
                    +{university.athletics.length - 5} more sports
                  </p>
                )}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                No athletics information available
              </p>
            )}
          </div>
        </TabsContent>

        {/* Admissions Tab */}
        <TabsContent value="admissions" className="space-y-4">
          <div className="space-y-3">
            <SectionHeader
              icon={<BarChart3 className="h-4 w-4" />}
              title="Test Scores"
            />

            <div className="space-y-4">
              
                <div>
                  <p className="text-sm font-medium mb-2">SAT Scores</p>
                  {hasValidSAT && (
                  <div className="grid grid-cols-3 gap-2">
                    <div className="bg-purple-50 dark:bg-purple-900/20 p-2 rounded-lg">
                      <p className="text-xs text-muted-foreground">
                        25th Percentile
                      </p>
                      <p className="text-sm font-medium">{satScores.perc25 != null ? satScores.perc25 : "Not available"}</p>
                    </div>
                    <div className="bg-purple-100 dark:bg-purple-900/30 p-2 rounded-lg">
                      <p className="text-xs text-muted-foreground">Median</p>
                      <p className="text-sm font-medium">{satScores.perc50 != null ? satScores.perc50 : "Not available"}</p>
                    </div>
                    <div className="bg-purple-50 dark:bg-purple-900/20 p-2 rounded-lg">
                      <p className="text-xs text-muted-foreground">
                        75th Percentile
                      </p>
                      <p className="text-sm font-medium">{satScores.perc75 != null ? satScores.perc75 : "Not available"}</p>
                    </div>
                  </div>
                  )}
                  <div className="flex justify-between mt-1">
                    <span className="text-xs text-muted-foreground">
                      Range: {satScores.min != null && satScores.max != null
                        ? `${satScores.min}-${satScores.max}`
                        : "Not available"}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      Avg: {satScores.avg != null ? satScores.avg : "Not available"}
                    </span>
                  </div>
                </div>
              

              
                <div>
                  <p className="text-sm font-medium mb-2">ACT Scores</p>
                  {hasValidACT && (
                  <div className="grid grid-cols-3 gap-2">
                    <div className="bg-blue-50 dark:bg-blue-900/20 p-2 rounded-lg">
                      <p className="text-xs text-muted-foreground">
                        25th Percentile
                      </p>
                      <p className="text-sm font-medium">{actScores.perc25 != null ? actScores.perc25 : "Not available"}</p>
                    </div>
                    <div className="bg-blue-100 dark:bg-blue-900/30 p-2 rounded-lg">
                      <p className="text-xs text-muted-foreground">Median</p>
                      <p className="text-sm font-medium">{actScores.perc50 != null ? actScores.perc50 : "Not available"}</p>
                    </div>
                    <div className="bg-blue-50 dark:bg-blue-900/20 p-2 rounded-lg">
                      <p className="text-xs text-muted-foreground">
                        75th Percentile
                      </p>
                      <p className="text-sm font-medium">{actScores.perc75 != null ? actScores.perc75 : "Not available"}</p>
                    </div>
                  </div>
                   )}
                  <div className="flex justify-between mt-1">
                    <span className="text-xs text-muted-foreground">
                      Range: {actScores.min != null && actScores.max != null
                        ? `${actScores.min}-${actScores.max}`
                        : "Not available"}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      Avg: {actScores.avg != null ? actScores.avg : "Not available"}
                    </span>
                  </div>
                </div>
             

              {hasValidCGPA && (
                <div>
                  <p className="text-sm font-medium mb-2">GPA (Unweighted)</p>
                  <div className="grid grid-cols-3 gap-2">
                    <div className="bg-green-50 dark:bg-green-900/20 p-2 rounded-lg">
                      <p className="text-xs text-muted-foreground">
                        25th Percentile
                      </p>
                      <p className="text-sm font-medium">
                        {cgpaScores.perc25 != null ? cgpaScores.perc25.toFixed(2) : "Not available"}
                      </p>
                    </div>
                    <div className="bg-green-100 dark:bg-green-900/30 p-2 rounded-lg">
                      <p className="text-xs text-muted-foreground">Median</p>
                      <p className="text-sm font-medium">
                        {cgpaScores.perc50 != null ? cgpaScores.perc50.toFixed(2) : "Not available"}
                      </p>
                    </div>
                    <div className="bg-green-50 dark:bg-green-900/20 p-2 rounded-lg">
                      <p className="text-xs text-muted-foreground">
                        75th Percentile
                      </p>
                      <p className="text-sm font-medium">
                        {cgpaScores.perc75 != null ? cgpaScores.perc75.toFixed(2) : "Not available"}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {!satScores && !actScores && !cgpaScores && (
                <p className="text-sm text-muted-foreground">
                  No test score information available
                </p>
              )}
            </div>
          </div>

          <div className="space-y-3">
            <SectionHeader
              icon={<CalendarFoldIcon className="h-4 w-4" />}
              title="Application"
            />

            <div className="space-y-2">
              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">
                  Test Optional
                </span>
                <span className="text-sm font-medium">
                  {testOptional !== null
                    ? testOptional
                      ? "Yes"
                      : "No"
                    : "Not available"}
                </span>
              </div>

              {hasValidDeadline && (
                <div className="space-y-2 mt-3">
                  <p className="text-sm font-medium">Deadlines</p>

                  {university.academics?.deadline?.early_action && (
                    <div className="flex justify-between">
                      <span className="text-sm text-muted-foreground">
                        Early Action
                      </span>
                      <span className="text-sm font-medium">
                        {university.academics?.deadline?.early_action}
                      </span>
                    </div>
                  )}

                  {university.academics?.deadline?.regular && (
                    <div className="flex justify-between">
                      <span className="text-sm text-muted-foreground">
                        Regular Decision
                      </span>
                      <span className="text-sm font-medium">
                        {university.academics?.deadline?.regular}
                      </span>
                    </div>
                  )}

                  {university.academics?.deadline?.transfer && (
                    <div className="flex justify-between">
                      <span className="text-sm text-muted-foreground">
                        Transfer
                      </span>
                      <span className="text-sm font-medium">
                        {university.academics?.deadline?.transfer}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {hasValidApplicationMethods && (
                  <div className="space-y-2 mt-3">
                    <p className="text-sm font-medium">Application Methods</p>

                    {university.academics.application_methods.common_app_url && (
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-muted-foreground">
                          Common App
                        </span>
                        <a
                          href={
                            university.academics.application_methods.common_app_url
                          }
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs text-blue-600 hover:underline flex items-center gap-1"
                        >
                          Apply <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    )}

                    {university.academics.application_methods.institution_url && (
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-muted-foreground">
                          Institutional
                        </span>
                        <a
                          href={university.academics.application_methods.institution_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs text-blue-600 hover:underline flex items-center gap-1"
                        >
                          Apply <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    )}
                  </div>
                )}
            </div>
          </div>
        </TabsContent>

        {/* Costs Tab */}
        <TabsContent value="costs" className="space-y-4">
          <div className="space-y-3">
            <SectionHeader
              icon={<DollarSign className="h-4 w-4" />}
              title="Tuition & Fees"
            />

            <div className="space-y-4">
              <div className="bg-gradient-to-r from-green-50 to-green-100 dark:from-green-950 dark:to-green-900 p-3 rounded-lg">
                <p className="text-xs text-muted-foreground">
                  In-State Tuition
                </p>
                <p className="text-base font-medium">
                  {formatCurrency(inStateTuition)}
                </p>
              </div>

              <div className="bg-gradient-to-r from-blue-50 to-blue-100 dark:from-blue-950 dark:to-blue-900 p-3 rounded-lg">
                <p className="text-xs text-muted-foreground">
                  Out-of-State Tuition
                </p>
                <p className="text-base font-medium">
                  {formatCurrency(outStateTuition)}
                </p>
              </div>

              {inStateTuition !== null && outStateTuition !== null && (
                <div className="mt-2">
                  <p className="text-xs text-muted-foreground mb-1">
                    Cost Comparison
                  </p>
                  <div className="relative pt-1">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-xs font-semibold inline-block text-blue-600">
                          In-State
                        </span>
                      </div>
                      <div>
                        <span className="text-xs font-semibold inline-block text-green-600">
                          Out-of-State
                        </span>
                      </div>
                    </div>
                    <div className="overflow-hidden h-2 mb-1 text-xs flex rounded bg-gray-200 mt-1">
                      <div
                        style={{
                          width: `${(inStateTuition /
                            (inStateTuition + outStateTuition)) *
                            100
                            }%`,
                        }}
                        className="shadow-none flex flex-col text-center whitespace-nowrap text-white justify-center bg-blue-500"
                      ></div>
                      <div
                        style={{
                          width: `${(outStateTuition /
                            (inStateTuition + outStateTuition)) *
                            100
                            }%`,
                        }}
                        className="shadow-none flex flex-col text-center whitespace-nowrap text-white justify-center bg-green-500"
                      ></div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="space-y-3">
            <SectionHeader
              icon={<School className="h-4 w-4" />}
              title="Program Costs"
            />

            {university.programs && university.programs.length > 0 ? (
              <div className="space-y-2">
                {university.programs.slice(0, 3).map((program, index) => (
                  <div key={index} className="border rounded-lg p-2">
                    <p className="font-medium text-sm">{program.title}</p>
                    {program.cost_per_credit && (
                      <div className="grid grid-cols-2 gap-2 mt-1">
                        <div>
                          <p className="text-xs text-muted-foreground">
                            In-State (per credit)
                          </p>
                          <p className="text-xs font-medium">
                            {formatCurrency(program.cost_per_credit.in_state)}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">
                            Out-of-State (per credit)
                          </p>
                          <p className="text-xs font-medium">
                            {formatCurrency(
                              program.cost_per_credit.out_of_state
                            )}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
                {university.programs.length > 3 && (
                  <p className="text-xs text-muted-foreground text-center">
                    +{university.programs.length - 3} more programs
                  </p>
                )}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                No program cost information available
              </p>
            )}
          </div>
        </TabsContent>
      </Tabs>

      <div className="mt-auto pt-4">
        {websiteUrl && (
          <Link href={websiteUrl} target="_blank" rel="noopener noreferrer">
            <Button className="w-full" variant="outline">
              Visit Website <ExternalLink className="ml-2 h-4 w-4" />
            </Button>
          </Link>
        )}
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
    <div className="flex items-center gap-2 font-medium mb-2">
      {icon}
      <h4 className="text-sm">{title}</h4>
    </div>
  );
}
