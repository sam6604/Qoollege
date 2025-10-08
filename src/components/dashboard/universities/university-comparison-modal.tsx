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
import {
  formatCurrency,
  formatPercentage,
  formatSchoolSize,
  formatScoreRange,
  formatCGPARange,
  formatScore,
  formatGPAScore,
  hasValidScoreData,
  safeGet,
} from "@/lib/university-formatting";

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
  const [activeTab, setActiveTab] = useState("overview");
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
              `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/university/${id}`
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
            <DialogTitle className="text-lg sm:text-xl font-bold">
              College Comparison
            </DialogTitle>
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
                <div className="text-center p-6 text-destructive">{error}</div>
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
                        activeTab={activeTab}
                        onTabChange={setActiveTab}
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
                          activeTab={activeTab}
                          onTabChange={setActiveTab}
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
  activeTab: string;
  onTabChange: (value: string) => void;
}

function UniversityComparisonCard({
  university,
  isMobile,
  index,
  total,
  activeTab,
  onTabChange,
}: UniversityComparisonCardProps) {
  // Get university name
  const universityName = university.name || "College";

  // Get logo URL with state for error handling
  const logoUrl = safeGet(() => university.media?.logo_url, "");
  const [logoError, setLogoError] = useState(false);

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

  // Get SAT/ACT information
  const satScores = university.admissions?.SAT;
  const actScores = university.admissions?.ACT;
  const cgpaScores = university.admissions?.CGPA;

  // Get test optional information
  const testOptional = safeGet(() => university.admissions?.optional, null);

  // Get website URL
  const websiteUrl = ensureUrlProtocol(university.website);

  const hasValidSAT =
    satScores &&
    hasValidScoreData(satScores.perc25, satScores.perc50, satScores.perc75);
  const hasValidACT =
    actScores &&
    hasValidScoreData(actScores.perc25, actScores.perc50, actScores.perc75);
  const hasValidCGPA =
    cgpaScores &&
    hasValidScoreData(cgpaScores.perc25, cgpaScores.perc50, cgpaScores.perc75);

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
    const methods = safeGet(
      () => university.academics?.application_methods,
      null
    );
    if (!methods) return false;

    return (
      (methods.common_app_url != null && methods.common_app_url !== "") ||
      (methods.institution_url != null && methods.institution_url !== "")
    );
  })();

  return (
    <div
      className={cn(
        "border rounded-lg p-4 shadow-xs transition",
        isMobile ? "min-w-full w-full shrink-0 snap-center" : "",
        "flex flex-col h-full"
      )}
    >
      {/* University Header */}
      <div className="flex items-center gap-3 mb-4">
        <div className="h-12 w-12 relative rounded-lg overflow-hidden bg-gradient-to-br from-primary/10 to-secondary/10 ring-1 ring-border/20 shrink-0">
          {!logoError && logoUrl && logoUrl.trim() !== "" ? (
            <Image
              src={logoUrl}
              alt={`${universityName} logo`}
              fill
              className="object-contain p-1"
              onError={() => setLogoError(true)}
            />
          ) : (
            <div className="flex items-center justify-center h-full w-full">
              <GraduationCap className="h-6 w-6 text-primary/70" />
            </div>
          )}
        </div>
        <div>
          <h3 className="font-bold text-lg line-clamp-1">{universityName}</h3>
          <div className="flex items-center text-sm text-muted-foreground">
            <MapPin className="h-3 w-3 mr-1 shrink-0" />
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

      <Tabs value={activeTab} onValueChange={onTabChange} className="w-full">
        <TabsList className="grid w-full grid-cols-3 mb-4">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="academics">Academics</TabsTrigger>
          <TabsTrigger value="admissions">Admissions</TabsTrigger>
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
                  className="text-primary underline inline-flex items-center gap-1"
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
                    value={admissionRate}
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
                    indicatorClassName="bg-emerald-500"
                    value={graduationRate}
                    className="h-2"
                  />
                )}
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-sm text-muted-foreground">
                    School Size
                  </span>
                  <span className="text-sm font-medium">
                    {safeGet(() => university.school_size, null)
                      ? formatSchoolSize(
                          typeof university.school_size === "string"
                            ? parseInt(university.school_size) || null
                            : university.school_size
                        ) + " students"
                      : "N/A"}
                  </span>
                </div>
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
                  <Phone className="h-4 w-4 text-primary" />
                  <a
                    href={`tel:${contactPhone}`}
                    className="text-sm text-primary hover:underline"
                  >
                    {contactPhone}
                  </a>
                </div>
              )}

              {contactEmail && (
                <div className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-[hsl(var(--success))]" />
                  <a
                    href={`mailto:${contactEmail}`}
                    className="text-sm text-primary hover:underline"
                  >
                    {contactEmail}
                  </a>
                </div>
              )}

              {address && (
                <div className="flex items-start gap-2">
                  <MapPin className="h-4 w-4 text-destructive mt-0.5" />
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                      city && state ? `${address}, ${city}, ${state}` : address
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-primary hover:underline"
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
                      • {program.duration} years • {program.credits} credits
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
        <TabsContent value="admissions" className="space-y-8">
          {/* Test Scores Grid */}
          <div className="grid grid-cols-3 gap-3">
            {/* SAT Card */}
            {satScores ? (
              <div className="bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-blue-950/50 dark:to-indigo-900/50 p-4 rounded-lg border border-blue-200 dark:border-blue-800">
                <div className="text-center">
                  <h4 className="font-semibold text-sm text-blue-900 dark:text-blue-100 mb-2">
                    SAT
                  </h4>
                  <div className="text-xl font-bold text-blue-900 dark:text-blue-100">
                    {formatScoreRange(
                      satScores.min,
                      satScores.avg,
                      typeof satScores.perc50 === "string"
                        ? parseFloat(satScores.perc50) || null
                        : satScores.perc50,
                      typeof satScores.perc75 === "string"
                        ? parseFloat(satScores.perc75) || null
                        : satScores.perc75
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-950/50 dark:to-gray-900/50 p-4 rounded-lg border border-gray-200 dark:border-gray-800 opacity-60">
                <div className="text-center">
                  <h4 className="font-semibold text-sm text-gray-600 dark:text-gray-400 mb-2">
                    SAT
                  </h4>
                  <div className="text-sm text-gray-500 dark:text-gray-400">
                    N/A
                  </div>
                </div>
              </div>
            )}

            {/* ACT Card */}
            {actScores ? (
              <div className="bg-gradient-to-br from-purple-50 to-violet-100 dark:from-purple-950/50 dark:to-violet-900/50 p-4 rounded-lg border border-purple-200 dark:border-purple-800">
                <div className="text-center">
                  <h4 className="font-semibold text-sm text-purple-900 dark:text-purple-100 mb-2">
                    ACT
                  </h4>
                  <div className="text-xl font-bold text-purple-900 dark:text-purple-100">
                    {formatScoreRange(
                      actScores.min,
                      actScores.avg,
                      typeof actScores.perc50 === "string"
                        ? parseFloat(actScores.perc50) || null
                        : actScores.perc50,
                      typeof actScores.perc75 === "string"
                        ? parseFloat(actScores.perc75) || null
                        : actScores.perc75
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-950/50 dark:to-gray-900/50 p-4 rounded-lg border border-gray-200 dark:border-gray-800 opacity-60">
                <div className="text-center">
                  <h4 className="font-semibold text-sm text-gray-600 dark:text-gray-400 mb-2">
                    ACT
                  </h4>
                  <div className="text-sm text-gray-500 dark:text-gray-400">
                    N/A
                  </div>
                </div>
              </div>
            )}

            {/* GPA Card */}
            {cgpaScores ? (
              <div className="bg-gradient-to-br from-emerald-50 to-green-100 dark:from-emerald-950/50 dark:to-green-900/50 p-4 rounded-lg border border-emerald-200 dark:border-emerald-800">
                <div className="text-center">
                  <h4 className="font-semibold text-sm text-emerald-900 dark:text-emerald-100 mb-2">
                    GPA
                  </h4>
                  <div className="text-xl font-bold text-emerald-900 dark:text-emerald-100">
                    {formatCGPARange(
                      cgpaScores.min,
                      cgpaScores.avg,
                      typeof cgpaScores.perc50 === "string"
                        ? parseFloat(cgpaScores.perc50) || null
                        : cgpaScores.perc50,
                      typeof cgpaScores.perc75 === "string"
                        ? parseFloat(cgpaScores.perc75) || null
                        : cgpaScores.perc75
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-950/50 dark:to-gray-900/50 p-4 rounded-lg border border-gray-200 dark:border-gray-800 opacity-60">
                <div className="text-center">
                  <h4 className="font-semibold text-sm text-gray-600 dark:text-gray-400 mb-2">
                    GPA
                  </h4>
                  <div className="text-sm text-gray-500 dark:text-gray-400">
                    N/A
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Additional Info */}
          <div className="bg-gradient-to-r from-gray-50 to-gray-100 dark:from-gray-900 dark:to-gray-800 rounded-2xl p-6 border border-gray-200 dark:border-gray-700">
            <div className="text-center">
              <h4 className="font-medium mb-2">About Test Scores</h4>
              <p className="text-sm text-muted-foreground max-w-2xl mx-auto">
                {testOptional === true
                  ? "This university is test-optional. You may choose whether to submit test scores as part of your application."
                  : testOptional === false
                    ? "Test scores are required for admission to this university."
                    : "Test score requirement information is not available."}
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <SectionHeader
              icon={<CalendarFoldIcon className="h-4 w-4" />}
              title="Application"
            />

            <div className="space-y-2">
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
                          university.academics.application_methods
                            .common_app_url
                        }
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-primary hover:underline flex items-center gap-1"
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
                        href={
                          university.academics.application_methods
                            .institution_url
                        }
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-primary hover:underline flex items-center gap-1"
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
