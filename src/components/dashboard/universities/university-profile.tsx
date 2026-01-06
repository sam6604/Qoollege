"use client";

import { UniversityLogo } from "@/components/ui/university-logo";
import { UniversityBanner } from "@/components/ui/university-banner";
import { useCallback, useMemo, useState, useEffect } from "react";
import {
  Building2,
  MapPin,
  ChevronDown,
  Phone,
  Mail,
  GraduationCap,
  Users,
  ExternalLink,
  ChevronLeft,
  BookOpen,
  Trophy,
  BarChart3,
  Calendar,
  School,
  Globe,
  UniversityIcon,
  Search,
  Filter,
  Heart,
} from "lucide-react";
import toast from "react-hot-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import Link from "next/link";
import { ensureUrlProtocol } from "@/lib/utils";
import {
  formatCurrency,
  formatPercentage,
  formatSchoolSize,
  formatScoreRange,
  formatCGPARange,
  safeGet as saflyGet,
} from "@/lib/university-formatting";
import type {
  UniversityWithPricing,
  DefaultPricingRules,
  PricingOverride,
} from "@/lib/actions/university/university-service";
import { toggleSaveUniversity } from "@/lib/actions/university/saved-universities";

export default function UniversityProfile({
  university,
  initialIsSaved = false,
}: {
  university: UniversityWithPricing;
  initialIsSaved?: boolean;
}) {
  const [programSearch, setProgramSearch] = useState("");
  const [selectedLevel, setSelectedLevel] = useState("all");
  const [sportsSearch, setSportsSearch] = useState("");
  const [isSaved, setIsSaved] = useState(initialIsSaved);
  const [isSaving, setIsSaving] = useState(false);

  // Keep local safeGet to avoid conflicts with imported one
  const safeGet = saflyGet;

  // Get university name
  const universityName = university.name || "University";

  // Get university description
  const description = university.description || "";

  const universityGroup = university.university_group;

  // Get logo URL
  const logoUrl = safeGet(() => university.media?.logo_url, "");

  // Get banner photo URL
  const bannerUrl = safeGet(() => university.media?.banner_image_url, "");

  // Get contact information
  const contactPhone = safeGet(() => university.contact?.phone, "");
  const contactEmail = safeGet(() => university.contact?.email, "");

  // Get location information
  const address = safeGet(() => university.location?.address, "");
  const city = safeGet(() => university.location?.city, "");
  const state = safeGet(() => university.location?.state, "");
  const region = safeGet(() => university.location?.region, "");
  const division = safeGet(() => university.location?.division, "");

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

  const commonAppUrl = ensureUrlProtocol(
    university.academics?.application_methods?.common_app_url
  );
  const institutionUrl = ensureUrlProtocol(
    university.academics?.application_methods?.institution_url
  );

  const websiteUrl = ensureUrlProtocol(university.website);

  // Handle save toggle
  const handleSaveToggle = async () => {
    if (isSaving) return;

    setIsSaving(true);

    // Optimistically update UI
    const wasAlreadySaved = isSaved;
    setIsSaved(!wasAlreadySaved);

    try {
      const result = await toggleSaveUniversity(university.id);

      if (result.success) {
        const successResult = result as {
          success: true;
          isSaved: boolean;
          message: string;
        };
        toast.success(successResult.message || "Success");
        // Update state to match server response
        setIsSaved(successResult.isSaved);
      } else {
        // Revert optimistic update on error
        setIsSaved(wasAlreadySaved);
        const errorResult = result as {
          success: false;
          message: string;
        };
        toast.error(errorResult.message || "Something went wrong");
      }
    } catch (error) {
      // Revert optimistic update on error
      setIsSaved(wasAlreadySaved);
      toast.error("Failed to update favorites");
      console.error("Error toggling save state:", error);
    } finally {
      setIsSaving(false);
    }
  };

  const LEVEL_CPC_API_MAPPING = useMemo(
    () => ({
      1: "UNDERGRADUATE_CERTIFICATE",
      2: "ASSOCIATES",
      3: "BACHELORS",
      4: "POST_BACCALAUREATE_CERTIFICATE",
      5: "MASTERS",
      6: "DOCTORAL",
      7: "FIRST_PROFESSIONAL",
      8: "GRADUATE_PROFESSIONAL_CERTIFICATE",
    }),
    []
  );

  // Use pricing data from props instead of API calls
  const defaultPricing = university.defaultPricing;
  const overrideCPC = { results: university.pricingOverrides };

  // Function to calculate tuition based on designation
  const calculateTuition = useCallback(
    (
      level: number,
      credits: number | null,
      overridePricingData: PricingOverride[] | undefined,
      inStateCostPerCredit: number | null,
      outOfStateCostPerCredit: number | null,
      type: "in" | "out"
    ) => {
      if (credits === null) return null;
      const designation =
        LEVEL_CPC_API_MAPPING[level as keyof typeof LEVEL_CPC_API_MAPPING];
      if (!designation) return null;

      const override = overridePricingData?.find(
        (item) => item.designation === designation
      );

      let costPerCredit: number | null = null;
      if (override) {
        costPerCredit =
          type === "in"
            ? override.costPerCreditInState
            : override.costPerCreditOutOfState;
      } else {
        costPerCredit =
          type === "in"
            ? (inStateCostPerCredit ?? null)
            : (outOfStateCostPerCredit ?? null);
      }

      return costPerCredit !== null ? costPerCredit * credits : null;
    },
    [LEVEL_CPC_API_MAPPING]
  );

  return (
    <div className="max-w-7xl mx-auto p-4 md:p-6 lg:p-8 relative">
      {/* Sticky Back Button */}
      <div className="fixed top-24 left-4 z-50 md:absolute md:top-0 md:left-0 md:z-auto">
        <Button
          variant="outline"
          size="sm"
          className="w-10 h-10 p-0 rounded-full shadow-lg bg-white/95 dark:bg-gray-900/95 backdrop-blur-sm border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 transition-all duration-200"
          onClick={() => window.history.back()}
        >
          <ChevronLeft className="h-4 w-4" />
          <span className="sr-only">Back</span>
        </Button>
      </div>

      {/* Hero Section */}
      <div className="relative rounded-3xl overflow-hidden mb-8 shadow-2xl">
        <div className="w-full h-[200px] md:h-[300px] lg:h-[400px] relative">
          <UniversityBanner
            src={bannerUrl}
            alt={`${universityName} campus`}
            priority
            fallbackClassName="h-full"
          >
            {/* Overlay gradient */}
            <div className="absolute inset-0 bg-linear-to-t from-black/50 via-transparent to-transparent"></div>
          </UniversityBanner>
        </div>

        {/* University Logo with Enhanced Design */}
        <div className="absolute bottom-6 left-6 bg-white/95 dark:bg-gray-900/95 backdrop-blur-sm rounded-2xl p-4 w-28 h-28 md:w-36 md:h-36 flex items-center justify-center shadow-2xl border border-white/20">
          <div className="relative w-full h-full">
            <UniversityLogo
              src={logoUrl}
              alt={`${universityName} logo`}
              fill
              className="p-2"
              fallbackClassName="w-full h-full rounded-xl"
              variant="profile"
            />
          </div>
        </div>

        {/* Enhanced Status Badges */}
        <div className="absolute bottom-6 right-6 flex flex-col gap-2 items-end">
          {schoolType && (
            <div className="bg-white/95 dark:bg-gray-900/95 backdrop-blur-sm rounded-xl px-4 py-2 text-sm flex items-center gap-2 shadow-lg border border-white/20">
              <Building2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span className="font-medium">{schoolType}</span>
            </div>
          )}
          {universityGroup && (
            <div className="bg-white/95 dark:bg-gray-900/95 backdrop-blur-sm rounded-xl px-4 py-2 text-sm flex items-center gap-2 shadow-lg border border-white/20">
              <UniversityIcon className="w-4 h-4 text-purple-600 dark:text-purple-400" />
              <span className="font-medium">{universityGroup}</span>
            </div>
          )}
          {region && division && (
            <div className="bg-white/95 dark:bg-gray-900/95 backdrop-blur-sm rounded-xl px-4 py-2 text-sm flex items-center gap-2 shadow-lg border border-white/20">
              <Globe className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span className="font-medium">
                {region}, {division}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* University Info */}
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
          <div className="flex-1">
            <h1 className="text-3xl md:text-4xl lg:text-5xl font-bold mb-4 bg-linear-to-r from-gray-900 via-gray-800 to-gray-900 dark:from-white dark:via-gray-100 dark:to-white bg-clip-text text-transparent">
              {universityName}
            </h1>
            <div className="flex items-center text-muted-foreground mb-4">
              <div className="w-5 h-5 bg-red-500 rounded-full mr-3 flex items-center justify-center">
                <MapPin className="w-3 h-3 text-white" />
              </div>
              <span className="text-lg">
                {city && state
                  ? `${city}, ${state}`
                  : address
                    ? address
                    : "Location not available"}
              </span>
              {websiteUrl && (
                <Link
                  href={websiteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Button
                    size="lg"
                    variant="link"
                    className="text-primary hover:text-primary/80 underline-offset-4 flex items-center gap-2 h-12 px-4"
                  >
                    <Globe className="w-4 h-4" />
                    Visit Website
                    <ExternalLink className="w-4 h-4" />
                  </Button>
                </Link>
              )}
            </div>
            {description && (
              <div className="bg-linear-to-r from-gray-50 to-gray-100 dark:from-gray-900 dark:to-gray-800 rounded-2xl p-6 border border-gray-200 dark:border-gray-700">
                <p className="text-muted-foreground leading-relaxed">
                  {description}
                </p>
              </div>
            )}
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            {/* Favorites Button */}
            <Button
              size="lg"
              className={`shadow-lg hover:shadow-xl transition-all duration-300 flex items-center gap-2 ${
                isSaved
                  ? "bg-red-500 hover:bg-red-600 text-white border-red-500"
                  : "bg-primary hover:bg-primary/90 text-primary-foreground"
              }`}
              onClick={handleSaveToggle}
              disabled={isSaving}
            >
              <Heart
                className={`w-4 h-4 transition-all ${
                  isSaved ? "fill-white" : "fill-primary-foreground"
                } ${isSaving ? "animate-pulse" : ""}`}
              />
              {isSaving
                ? "Updating..."
                : isSaved
                  ? "Favorited"
                  : "Add to Favorites"}
            </Button>
          </div>
        </div>

        {/* Quick Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 my-6">
          <div className="bg-linear-to-br from-emerald-50 to-green-100 dark:from-emerald-950/50 dark:to-green-900/50 p-4 rounded-xl border border-emerald-200 dark:border-emerald-800">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-2 h-2 bg-emerald-500 rounded-full"></div>
              <p className="text-sm font-medium text-emerald-700 dark:text-emerald-300">
                Acceptance Rate
              </p>
            </div>
            <p className="text-xl font-bold text-emerald-900 dark:text-emerald-100">
              {formatPercentage(admissionRate)}
            </p>
            {admissionRate !== null && (
              <Progress
                indicatorClassName="bg-emerald-500"
                value={admissionRate}
                max={100}
                className="h-2 mt-3 bg-emerald-200 dark:bg-emerald-900"
              />
            )}
          </div>
          <div className="bg-linear-to-br from-orange-50 to-amber-100 dark:from-orange-950/50 dark:to-amber-900/50 p-4 rounded-xl border border-orange-200 dark:border-orange-800">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-2 h-2 bg-orange-500 rounded-full"></div>
              <p className="text-sm font-medium text-orange-700 dark:text-orange-300">
                Graduation Rate
              </p>
            </div>
            <p className="text-xl font-bold text-orange-900 dark:text-orange-100">
              {formatPercentage(graduationRate)}
            </p>
            {graduationRate !== null && (
              <Progress
                indicatorClassName="bg-orange-500"
                value={graduationRate}
                max={100}
                className="h-2 mt-3 bg-orange-200 dark:bg-orange-900"
              />
            )}
          </div>
          <div className="bg-linear-to-br from-purple-50 to-pink-100 dark:from-purple-950/50 dark:to-pink-900/50 p-4 rounded-xl border border-purple-200 dark:border-purple-800">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-2 h-2 bg-purple-500 rounded-full"></div>
              <p className="text-sm font-medium text-purple-700 dark:text-purple-300">
                School Size
              </p>
            </div>
            <p className="text-xl font-bold text-purple-900 dark:text-purple-100">
              {safeGet(() => university.school_size, null)
                ? formatSchoolSize(university.school_size)
                : "N/A"}
            </p>
            {university.school_size && (
              <p className="text-xs text-purple-600 dark:text-purple-400 mt-2">
                students
              </p>
            )}
          </div>
        </div>

        {/* University Information Tabs */}
        <div className="transition-all duration-300 dark:bg-transparent bg-background">
          <Tabs defaultValue="contact" className="w-full">
            <TabsList className="grid w-full grid-cols-2 md:grid-cols-3 lg:grid-cols-5 h-auto p-2 bg-gray-50 dark:bg-transparent rounded-t-2xl">
              <TabsTrigger
                value="contact"
                className="data-[state=active]:bg-transparent flex items-center gap-2 p-3 data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none"
              >
                <Phone className="w-4 h-4" />
                <span className="hidden sm:inline">Contact</span>
              </TabsTrigger>
              <TabsTrigger
                value="admissions"
                className="data-[state=active]:bg-transparent flex items-center gap-2 p-3 data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none"
              >
                <GraduationCap className="w-4 h-4" />
                <span className="hidden sm:inline">Admissions</span>
              </TabsTrigger>
              {university.programs && university.programs.length > 0 && (
                <TabsTrigger
                  value="programs"
                  className="data-[state=active]:bg-transparent flex items-center gap-2 p-3 data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none"
                >
                  <BookOpen className="w-4 h-4" />
                  <span className="hidden sm:inline">Programs</span>
                </TabsTrigger>
              )}
              {university.athletics && university.athletics.length > 0 && (
                <TabsTrigger
                  value="athletics"
                  className="data-[state=active]:bg-transparent flex items-center gap-2 p-3 data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none"
                >
                  <Trophy className="w-4 h-4" />
                  <span className="hidden sm:inline">Athletics</span>
                </TabsTrigger>
              )}
              {university.extracurriculars &&
                university.extracurriculars.length > 0 && (
                  <TabsTrigger
                    value="extracurriculars"
                    className="data-[state=active]:bg-transparent flex items-center gap-2 p-3 data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none"
                  >
                    <Users className="w-4 h-4" />
                    <span className="hidden sm:inline">Activities</span>
                  </TabsTrigger>
                )}
            </TabsList>

            <TabsContent value="contact" className="p-6">
              <div className="mb-6">
                <h3 className="font-semibold text-xl mb-2 flex items-center gap-2">
                  <Phone className="w-6 h-6 text-blue-600" />
                  Contact Information
                </h3>
                <p className="text-muted-foreground">
                  Get in touch with the university
                </p>
              </div>
              <div className="space-y-4">
                {contactPhone && (
                  <div className="flex items-center space-x-3">
                    <p className="text-muted-foreground w-32">Phone Number:</p>
                    <Phone className="w-5 h-5 text-primary" />
                    <a
                      href={`tel:${contactPhone}`}
                      className="text-primary hover:underline"
                    >
                      {contactPhone}
                    </a>
                  </div>
                )}

                {contactEmail && (
                  <div className="flex items-center space-x-3">
                    <p className="text-muted-foreground w-32">Email:</p>
                    <Mail className="w-5 h-5 text-[hsl(var(--success))]" />
                    <a
                      href={`mailto:${contactEmail}`}
                      className="text-primary hover:underline"
                    >
                      {contactEmail}
                    </a>
                  </div>
                )}

                {address && (
                  <div className="flex items-start space-x-3">
                    <p className="text-muted-foreground w-32">Address:</p>
                    <MapPin className="w-5 h-5 text-destructive mt-1 shrink-0" />
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                        city && state
                          ? `${address}, ${city}, ${state}`
                          : address
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="not-italic hover:text-primary hover:underline transition-colors flex items-start"
                      aria-label={`Open ${universityName} location in Google Maps`}
                    >
                      <address className="not-italic">
                        {city && state
                          ? `${address}, ${city}, ${state}`
                          : address}
                      </address>
                    </a>
                  </div>
                )}

                {!contactPhone && !contactEmail && !address && (
                  <p className="text-muted-foreground">
                    No contact information available
                  </p>
                )}
              </div>
            </TabsContent>

            <TabsContent value="admissions" className="p-6">
              <div className="mb-6">
                <h3 className="font-semibold text-xl mb-2 flex items-center gap-2">
                  <GraduationCap className="w-6 h-6 text-emerald-600" />
                  Admissions Information
                </h3>
                <p className="text-muted-foreground">
                  Requirements and deadlines for admission
                </p>
              </div>

              {/* Test Score Ranges */}
              <div className="space-y-6 mb-8">
                <div className="mb-6">
                  <h3 className="font-semibold text-xl mb-2 flex items-center gap-2">
                    <BarChart3 className="w-6 h-6 text-indigo-600" />
                    Test Score Ranges
                  </h3>
                  <p className="text-muted-foreground">
                    Score ranges based on admitted student data
                  </p>
                </div>

                {/* Score Cards Grid - Side by Side */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {/* SAT Card */}
                  {satScores ? (
                    <div className="bg-linear-to-br from-blue-50 to-indigo-100 dark:from-blue-950/50 dark:to-indigo-900/50 p-6 rounded-2xl border border-blue-200 dark:border-blue-800 shadow-lg">
                      <div className="flex items-center gap-3 mb-4">
                        <div className="w-10 h-10 bg-blue-500 rounded-xl flex items-center justify-center">
                          <BarChart3 className="h-5 w-5 text-white" />
                        </div>
                        <h4 className="font-semibold text-lg text-blue-900 dark:text-blue-100">
                          SAT
                        </h4>
                      </div>
                      <div className="text-center">
                        <div className="text-4xl font-bold text-blue-900 dark:text-blue-100 mb-2">
                          {formatScoreRange(
                            satScores.min ?? null,
                            satScores.avg ?? null,
                            satScores.perc50 ?? null,
                            satScores.perc75 ?? null
                          )}
                        </div>
                        <p className="text-blue-600 dark:text-blue-400 font-medium">
                          Score Range
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-linear-to-br from-gray-50 to-gray-100 dark:from-gray-950/50 dark:to-gray-900/50 p-6 rounded-2xl border border-gray-200 dark:border-gray-800 shadow-lg opacity-60">
                      <div className="flex items-center gap-3 mb-4">
                        <div className="w-10 h-10 bg-gray-400 rounded-xl flex items-center justify-center">
                          <BarChart3 className="h-5 w-5 text-white" />
                        </div>
                        <h4 className="font-semibold text-lg text-gray-600 dark:text-gray-400">
                          SAT
                        </h4>
                      </div>
                      <div className="text-center">
                        <div className="text-2xl font-medium text-gray-500 dark:text-gray-400 mb-2">
                          N/A
                        </div>
                        <p className="text-gray-500 dark:text-gray-500">
                          Not available
                        </p>
                      </div>
                    </div>
                  )}

                  {/* ACT Card */}
                  {actScores ? (
                    <div className="bg-linear-to-br from-indigo-50 to-purple-100 dark:from-indigo-950/50 dark:to-purple-900/50 p-6 rounded-2xl border border-indigo-200 dark:border-indigo-800 shadow-lg">
                      <div className="flex items-center gap-3 mb-4">
                        <div className="w-10 h-10 bg-indigo-500 rounded-xl flex items-center justify-center">
                          <BarChart3 className="h-5 w-5 text-white" />
                        </div>
                        <h4 className="font-semibold text-lg text-indigo-900 dark:text-indigo-100">
                          ACT
                        </h4>
                      </div>
                      <div className="text-center">
                        <div className="text-4xl font-bold text-indigo-900 dark:text-indigo-100 mb-2">
                          {formatScoreRange(
                            actScores.min ?? null,
                            actScores.avg ?? null,
                            actScores.perc50 ?? null,
                            actScores.perc75 ?? null
                          )}
                        </div>
                        <p className="text-indigo-600 dark:text-indigo-400 font-medium">
                          Score Range
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-linear-to-br from-gray-50 to-gray-100 dark:from-gray-950/50 dark:to-gray-900/50 p-6 rounded-2xl border border-gray-200 dark:border-gray-800 shadow-lg opacity-60">
                      <div className="flex items-center gap-3 mb-4">
                        <div className="w-10 h-10 bg-gray-400 rounded-xl flex items-center justify-center">
                          <BarChart3 className="h-5 w-5 text-white" />
                        </div>
                        <h4 className="font-semibold text-lg text-gray-600 dark:text-gray-400">
                          ACT
                        </h4>
                      </div>
                      <div className="text-center">
                        <div className="text-2xl font-medium text-gray-500 dark:text-gray-400 mb-2">
                          N/A
                        </div>
                        <p className="text-gray-500 dark:text-gray-500">
                          Not available
                        </p>
                      </div>
                    </div>
                  )}

                  {/* GPA Card */}
                  {cgpaScores ? (
                    <div className="bg-linear-to-br from-emerald-50 to-green-100 dark:from-emerald-950/50 dark:to-green-900/50 p-6 rounded-2xl border border-emerald-200 dark:border-emerald-800 shadow-lg">
                      <div className="flex items-center gap-3 mb-4">
                        <div className="w-10 h-10 bg-emerald-500 rounded-xl flex items-center justify-center">
                          <School className="h-5 w-5 text-white" />
                        </div>
                        <h4 className="font-semibold text-lg text-emerald-900 dark:text-emerald-100">
                          GPA
                        </h4>
                      </div>
                      <div className="text-center">
                        <div className="text-4xl font-bold text-emerald-900 dark:text-emerald-100 mb-2">
                          {formatCGPARange(
                            cgpaScores.min ?? null,
                            cgpaScores.avg ?? null,
                            cgpaScores.perc50 ?? null,
                            cgpaScores.perc75 ?? null
                          )}
                        </div>
                        <p className="text-emerald-600 dark:text-emerald-400 font-medium">
                          GPA Range
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-linear-to-br from-gray-50 to-gray-100 dark:from-gray-950/50 dark:to-gray-900/50 p-6 rounded-2xl border border-gray-200 dark:border-gray-800 shadow-lg opacity-60">
                      <div className="flex items-center gap-3 mb-4">
                        <div className="w-10 h-10 bg-gray-400 rounded-xl flex items-center justify-center">
                          <School className="h-5 w-5 text-white" />
                        </div>
                        <h4 className="font-semibold text-lg text-gray-600 dark:text-gray-400">
                          GPA
                        </h4>
                      </div>
                      <div className="text-center">
                        <div className="text-2xl font-medium text-gray-500 dark:text-gray-400 mb-2">
                          N/A
                        </div>
                        <p className="text-gray-500 dark:text-gray-500">
                          Not available
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Additional Info */}
                <div className="bg-linear-to-r from-gray-50 to-gray-100 dark:from-gray-900 dark:to-gray-800 rounded-2xl p-6 border border-gray-200 dark:border-gray-700">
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
              </div>

              {/* Application Timeline */}
              <div className="space-y-8">
                {safeGet(() => university.academics?.deadline, null) !==
                null ? (
                  <div className="space-y-8">
                    <div className="text-center mb-8">
                      <h3 className="font-semibold text-xl mb-2 flex items-center justify-center gap-2">
                        <Calendar className="w-6 h-6 text-red-600" />
                        Application Timeline
                      </h3>
                      <p className="text-muted-foreground">
                        Important dates for your application journey
                      </p>
                    </div>

                    {/* Horizontal Timeline */}
                    <div className="relative">
                      {/* Timeline Line */}
                      <div className="absolute top-1/2 left-0 right-0 h-1 bg-linear-to-r from-red-200 via-orange-200 to-green-200 dark:from-red-800 dark:via-orange-800 dark:to-green-800 rounded-full transform -translate-y-1/2"></div>

                      {/* Timeline Items */}
                      <div className="relative flex justify-between items-center py-8">
                        {/* Early Action */}
                        {university.academics?.deadline?.early_action && (
                          <div className="flex flex-col items-center group">
                            <div className="w-16 h-16 bg-linear-to-br from-red-500 to-red-600 rounded-full flex items-center justify-center mb-4 shadow-lg transform transition-transform group-hover:scale-110 z-10">
                              <Calendar className="w-8 h-8 text-white" />
                            </div>
                            <div className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-red-200 dark:border-red-800 shadow-xl min-w-40 text-center">
                              <h4 className="font-semibold text-red-700 dark:text-red-300 mb-1">
                                Early Action
                              </h4>
                              <p className="text-lg font-bold text-red-900 dark:text-red-100">
                                {university.academics.deadline.early_action}
                              </p>
                              <p className="text-xs text-red-600 dark:text-red-400 mt-1">
                                Non-binding
                              </p>
                            </div>
                          </div>
                        )}

                        {/* Regular Decision */}
                        {university.academics?.deadline?.regular && (
                          <div className="flex flex-col items-center group">
                            <div className="w-16 h-16 bg-linear-to-br from-orange-500 to-orange-600 rounded-full flex items-center justify-center mb-4 shadow-lg transform transition-transform group-hover:scale-110 z-10">
                              <GraduationCap className="w-8 h-8 text-white" />
                            </div>
                            <div className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-orange-200 dark:border-orange-800 shadow-xl min-w-40 text-center">
                              <h4 className="font-semibold text-orange-700 dark:text-orange-300 mb-1">
                                Regular Decision
                              </h4>
                              <p className="text-lg font-bold text-orange-900 dark:text-orange-100">
                                {university.academics.deadline.regular}
                              </p>
                              <p className="text-xs text-orange-600 dark:text-orange-400 mt-1">
                                Standard deadline
                              </p>
                            </div>
                          </div>
                        )}

                        {/* Transfer */}
                        {university.academics?.deadline?.transfer && (
                          <div className="flex flex-col items-center group">
                            <div className="w-16 h-16 bg-linear-to-br from-green-500 to-green-600 rounded-full flex items-center justify-center mb-4 shadow-lg transform transition-transform group-hover:scale-110 z-10">
                              <Users className="w-8 h-8 text-white" />
                            </div>
                            <div className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-green-200 dark:border-green-800 shadow-xl min-w-40 text-center">
                              <h4 className="font-semibold text-green-700 dark:text-green-300 mb-1">
                                Transfer
                              </h4>
                              <p className="text-lg font-bold text-green-900 dark:text-green-100">
                                {university.academics.deadline.transfer}
                              </p>
                              <p className="text-xs text-green-600 dark:text-green-400 mt-1">
                                For transfers
                              </p>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Application Methods */}
                    <div className="space-y-6">
                      <div className="text-center">
                        <h4 className="font-semibold text-lg mb-2 flex items-center justify-center gap-2">
                          <ExternalLink className="w-5 h-5 text-indigo-600" />
                          How to Apply
                        </h4>
                        <p className="text-muted-foreground text-sm">
                          Choose your preferred application method
                        </p>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {commonAppUrl && (
                          <div className="bg-linear-to-br from-indigo-50 to-blue-100 dark:from-indigo-950/50 dark:to-blue-900/50 rounded-2xl p-6 border border-indigo-200 dark:border-indigo-800 shadow-lg">
                            <div className="flex items-center justify-between">
                              <div>
                                <h5 className="font-semibold text-indigo-900 dark:text-indigo-100 mb-2">
                                  Common Application
                                </h5>
                                <p className="text-sm text-indigo-700 dark:text-indigo-300 mb-4">
                                  Apply through the Common App platform
                                </p>
                                <Link
                                  href={commonAppUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                >
                                  <Button className="bg-indigo-600 hover:bg-indigo-700 text-white">
                                    <ExternalLink className="w-4 h-4 mr-2" />
                                    Apply Now
                                  </Button>
                                </Link>
                              </div>
                              <div className="w-16 h-16 bg-indigo-500 rounded-2xl flex items-center justify-center">
                                <GraduationCap className="w-8 h-8 text-white" />
                              </div>
                            </div>
                          </div>
                        )}

                        {institutionUrl && (
                          <div className="bg-linear-to-br from-purple-50 to-pink-100 dark:from-purple-950/50 dark:to-pink-900/50 rounded-2xl p-6 border border-purple-200 dark:border-purple-800 shadow-lg">
                            <div className="flex items-center justify-between">
                              <div>
                                <h5 className="font-semibold text-purple-900 dark:text-purple-100 mb-2">
                                  Direct Application
                                </h5>
                                <p className="text-sm text-purple-700 dark:text-purple-300 mb-4">
                                  Apply directly through the university
                                </p>
                                <Link
                                  href={institutionUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                >
                                  <Button className="bg-purple-600 hover:bg-purple-700 text-white">
                                    <ExternalLink className="w-4 h-4 mr-2" />
                                    Apply Now
                                  </Button>
                                </Link>
                              </div>
                              <div className="w-16 h-16 bg-purple-500 rounded-2xl flex items-center justify-center">
                                <School className="w-8 h-8 text-white" />
                              </div>
                            </div>
                          </div>
                        )}
                      </div>

                      {!commonAppUrl && !institutionUrl && (
                        <div className="text-center py-8 bg-gray-50 dark:bg-gray-900 rounded-2xl">
                          <ExternalLink className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                          <p className="text-muted-foreground">
                            No application methods available
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-12">
                    <Calendar className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
                    <h4 className="font-medium mb-2">
                      No Deadline Information
                    </h4>
                    <p className="text-muted-foreground">
                      Application deadline information is not available for this
                      university.
                    </p>
                  </div>
                )}
              </div>
            </TabsContent>
            {/* Programs Tab */}
            {university.programs && university.programs.length > 0 && (
              <TabsContent value="programs" className="p-6">
                <div className="mb-6">
                  <h3 className="font-semibold text-xl mb-2 flex items-center gap-2">
                    <BookOpen className="w-6 h-6 text-indigo-600" />
                    Academic Programs
                  </h3>
                  <p className="text-muted-foreground">
                    {university.programs.length} programs available
                  </p>
                </div>
                {/* Search and Filter */}
                <div className="mb-6 space-y-4">
                  <div className="flex flex-col sm:flex-row gap-3">
                    <div className="relative flex-1">
                      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
                      <Input
                        placeholder="Search programs..."
                        value={programSearch}
                        onChange={(e) => setProgramSearch(e.target.value)}
                        className="pl-10"
                      />
                    </div>
                    <Select
                      value={selectedLevel}
                      onValueChange={setSelectedLevel}
                    >
                      <SelectTrigger className="w-full sm:w-[180px]">
                        <Filter className="w-4 h-4 mr-2" />
                        <SelectValue placeholder="Filter by level" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Levels</SelectItem>
                        <SelectItem value="3">Bachelor's</SelectItem>
                        <SelectItem value="5">Master's</SelectItem>
                        <SelectItem value="6">Doctoral</SelectItem>
                        <SelectItem value="1">Certificate</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Programs Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {university.programs
                    .filter((program) => {
                      const matchesSearch = program.title
                        .toLowerCase()
                        .includes(programSearch.toLowerCase());
                      const matchesLevel =
                        selectedLevel === "all" ||
                        program.level.toString() === selectedLevel;
                      return matchesSearch && matchesLevel;
                    })
                    .slice(0, 12) // Limit to 12 programs for better performance
                    .map((program, index) => (
                      <div
                        key={index}
                        className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-4 hover:shadow-md transition-all duration-200 hover:border-indigo-300 dark:hover:border-indigo-600"
                      >
                        <div className="flex justify-between items-start mb-3">
                          <div className="flex-1">
                            <h4 className="font-semibold text-sm leading-tight mb-1">
                              {program.title}
                            </h4>
                            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                              <span>• {program.duration}</span>
                              {program.credits !== null &&
                                program.credits > 0 && (
                                  <span>• {program.credits} credits</span>
                                )}
                            </div>
                          </div>
                          <Badge variant="outline" className="ml-2 text-xs">
                            {program.level === 3
                              ? "Bachelor's"
                              : program.level === 5
                                ? "Master's"
                                : program.level === 6
                                  ? "Doctoral"
                                  : program.level === 1
                                    ? "Certificate"
                                    : "Other"}
                          </Badge>
                        </div>

                        {/* Pricing if available */}
                        {program.credits &&
                        program.credits !== null &&
                        overrideCPC?.results &&
                        defaultPricing?.costPerCreditInState !== null &&
                        defaultPricing?.costPerCreditOutOfState !== null ? (
                          <div className="pt-3 border-t border-gray-100 dark:border-gray-700 grid grid-cols-2 gap-3 text-xs">
                            <div>
                              <p className="text-muted-foreground mb-1">
                                In-State
                              </p>
                              <p className="font-semibold text-emerald-600 dark:text-emerald-400">
                                {formatCurrency(
                                  calculateTuition(
                                    program.level,
                                    program.credits,
                                    overrideCPC?.results,
                                    defaultPricing?.costPerCreditInState ??
                                      null,
                                    defaultPricing?.costPerCreditOutOfState ??
                                      null,
                                    "in"
                                  )
                                )}
                              </p>
                            </div>
                            <div>
                              <p className="text-muted-foreground mb-1">
                                Out-of-State
                              </p>
                              <p className="font-semibold text-orange-600 dark:text-orange-400">
                                {formatCurrency(
                                  calculateTuition(
                                    program.level,
                                    program.credits,
                                    overrideCPC?.results,
                                    defaultPricing?.costPerCreditInState ??
                                      null,
                                    defaultPricing?.costPerCreditOutOfState ??
                                      null,
                                    "out"
                                  )
                                )}
                              </p>
                            </div>
                          </div>
                        ) : (
                          <p className="text-xs text-muted-foreground">
                            No pricing information available as of now. Please
                            refer the university{" "}
                            <a
                              href={`https://${university.website}`}
                              target="_blank"
                              rel="noopener noreferrer "
                              className="text-primary"
                            >
                              website
                            </a>{" "}
                            for more information.
                          </p>
                        )}
                      </div>
                    ))}
                </div>

                {/* Show more indicator */}
                {university.programs.filter((program) => {
                  const matchesSearch = program.title
                    .toLowerCase()
                    .includes(programSearch.toLowerCase());
                  const matchesLevel =
                    selectedLevel === "all" ||
                    program.level.toString() === selectedLevel;
                  return matchesSearch && matchesLevel;
                }).length > 12 && (
                  <div className="mt-6 text-center">
                    <p className="text-sm text-muted-foreground">
                      Showing 12 of{" "}
                      {
                        university.programs.filter((program) => {
                          const matchesSearch = program.title
                            .toLowerCase()
                            .includes(programSearch.toLowerCase());
                          const matchesLevel =
                            selectedLevel === "all" ||
                            program.level.toString() === selectedLevel;
                          return matchesSearch && matchesLevel;
                        }).length
                      }{" "}
                      programs. Use search to find specific programs.
                    </p>
                  </div>
                )}

                {/* No results */}
                {university.programs.filter((program) => {
                  const matchesSearch = program.title
                    .toLowerCase()
                    .includes(programSearch.toLowerCase());
                  const matchesLevel =
                    selectedLevel === "all" ||
                    program.level.toString() === selectedLevel;
                  return matchesSearch && matchesLevel;
                }).length === 0 && (
                  <div className="text-center py-8">
                    <BookOpen className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                    <p className="text-muted-foreground">
                      No programs match your search criteria.
                    </p>
                  </div>
                )}
              </TabsContent>
            )}

            {/* Athletics Tab */}
            {university.athletics && university.athletics.length > 0 && (
              <TabsContent value="athletics" className="p-6">
                <div className="mb-6">
                  <h3 className="font-semibold text-xl mb-2 flex items-center gap-2">
                    <Trophy className="w-6 h-6 text-amber-600" />
                    Athletics
                  </h3>
                  <p className="text-muted-foreground">
                    {university.athletics.length} sports offered
                  </p>
                </div>
                {/* Search */}
                <div className="mb-6">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
                    <Input
                      placeholder="Search sports..."
                      value={sportsSearch}
                      onChange={(e) => setSportsSearch(e.target.value)}
                      className="pl-10"
                    />
                  </div>
                </div>

                {/* Sports Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {university.athletics
                    .filter((sport) =>
                      sport.title
                        .toLowerCase()
                        .includes(sportsSearch.toLowerCase())
                    )
                    .slice(0, 12)
                    .map((sport, index) => (
                      <div
                        key={index}
                        className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-4 hover:shadow-md hover:border-primary/20 transition-all duration-200"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex-1">
                            <h4 className="font-semibold text-sm mb-1">
                              {sport.title}
                            </h4>
                            <p className="text-xs text-muted-foreground">
                              {sport.gender}
                            </p>
                          </div>
                          {sport.division && (
                            <Badge variant="secondary" className="text-xs">
                              {sport.division}
                            </Badge>
                          )}
                        </div>
                      </div>
                    ))}
                </div>

                {/* Show more button if there are more than 12 sports */}
                {university.athletics.filter((sport) =>
                  sport.title.toLowerCase().includes(sportsSearch.toLowerCase())
                ).length > 12 && (
                  <div className="mt-6 text-center">
                    <p className="text-sm text-muted-foreground">
                      Showing 12 of{" "}
                      {
                        university.athletics.filter((sport) =>
                          sport.title
                            .toLowerCase()
                            .includes(sportsSearch.toLowerCase())
                        ).length
                      }{" "}
                      sports
                    </p>
                  </div>
                )}

                {/* No results */}
                {university.athletics.filter((sport) =>
                  sport.title.toLowerCase().includes(sportsSearch.toLowerCase())
                ).length === 0 && (
                  <div className="text-center py-8">
                    <Trophy className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                    <p className="text-muted-foreground">
                      No sports match your search criteria.
                    </p>
                  </div>
                )}
              </TabsContent>
            )}

            {/* Extracurriculars Tab */}
            {university.extracurriculars &&
              university.extracurriculars.length > 0 && (
                <TabsContent value="extracurriculars" className="p-6">
                  <div className="mb-6">
                    <h3 className="font-semibold text-xl mb-2 flex items-center gap-2">
                      <Users className="w-6 h-6 text-primary" />
                      Extracurricular Activities
                    </h3>
                    <p className="text-muted-foreground">
                      Student organizations and activities
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                    {university.extracurriculars.map((activity, index) => (
                      <div key={index} className="border rounded-lg p-3">
                        <h3 className="font-medium">{activity.title}</h3>
                        <p className="text-sm text-muted-foreground">
                          {activity.type ?? "N/A"}
                        </p>
                      </div>
                    ))}
                  </div>
                </TabsContent>
              )}
          </Tabs>
        </div>
      </div>
    </div>
  );
}
