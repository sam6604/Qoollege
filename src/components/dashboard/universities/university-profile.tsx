"use client";

import { UniversityLogo } from "@/components/ui/university-logo";
import { UniversityBanner } from "@/components/ui/university-banner";
import { useCallback, useMemo, useState } from "react";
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
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { University } from "@/types/university";
import Link from "next/link";
import { ensureUrlProtocol } from "@/lib/utils";
import { CPCPricingRules, PricingOverride } from "@/types/admin-universtiy";
import {
  formatCurrency,
  formatPercentage,
  formatSchoolSize,
  formatScoreRange,
  formatCGPARange,
  safeGet as saflyGet
} from "@/lib/university-formatting";
import { useQuery } from "@tanstack/react-query";
import { fetchWithAuth } from "@/lib/api";
import { getApiValue } from "@/constants/degree-types";
import { validateProgram } from "@/lib/utils/program-validation";
import { PricingType } from "@/types/pricing";
import type { EmptyProgram, Program as AdminProgram } from "@/types/admin-universtiy";
import { flatFeePricingService } from "@/lib/api/flat-fee-pricing-rules";

export default function UniversityProfile({
  university,
}: {
  university: University;
}) {
  const [contactInfoOpen, setContactInfoOpen] = useState(true);
  const [admissionsOpen, setAdmissionsOpen] = useState(true);
  // const [financialOpen, setFinancialOpen] = useState(true);
  // const [academicOpen, setAcademicOpen] = useState(true);
  const [programsOpen, setProgramsOpen] = useState(false);
  const [athleticsOpen, setAthleticsOpen] = useState(false);
  const [programSearch, setProgramSearch] = useState("");
  const [selectedLevel, setSelectedLevel] = useState("all");
  const [sportsSearch, setSportsSearch] = useState("");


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

  // Level to API designation mapping for flat fee pricing (reuse the same mapping)
  const LEVEL_API_MAPPING = LEVEL_CPC_API_MAPPING;

  // Fetch default pricing
  const { data: defaultPricing } = useQuery<CPCPricingRules | null>({
    queryKey: ["defaultPricing", university.id],
    queryFn: async () => {
      const response = await fetchWithAuth(
        `${process.env.NEXT_PUBLIC_API_URL}/api/v1/pricing_rules/default?university_id=${university.id}`
      );
      if (response.status === 404) return null;
      if (!response.ok)
        throw new Error("Failed to fetch default pricing rules");
      return await response.json();
    },
    enabled: !!university.id,
  });

  // Fetch override pricing
  const { data: overrideCPC } = useQuery<{
    results: PricingOverride[];
    total: number;
  } | null>({
    queryKey: ["overrideCPC", university.id],
    queryFn: async () => {
      const response = await fetchWithAuth(
        `${process.env.NEXT_PUBLIC_API_URL}/api/v1/pricing_rules/overrides?university_id=${university.id}`
      );
      if (response.status === 404) return null;
      if (!response.ok)
        throw new Error("Failed to fetch overrides pricing rules");
      return await response.json();
    },
    enabled: !!university.id,
  });


  // Fetch flat fee data for validation (same as admin side)
  const { data: defaultFlatFeeRule } = useQuery({
    queryKey: ["flatFeeDefaultRule", university.id],
    queryFn: () => flatFeePricingService.getDefaultRule(university.id),
    enabled: !!university.id,
  });

  const { data: flatFeeOverridesData } = useQuery({
    queryKey: ["flatFeeOverrides", university.id],
    queryFn: () => flatFeePricingService.getOverrides(university.id),
    enabled: !!university.id,
  });

  // Helper function to get flat fee pricing for a program
  const getFlatFeePricing = useCallback((program: University['programs'][0]) => {
    if (program.pricing_type !== "FLAT_FEE") return null;

    // Use program-specific flat fee pricing if available
    if (program.flat_fee_in_state || program.flat_fee_out_of_state) {
      return {
        inState: program.flat_fee_in_state,
        outOfState: program.flat_fee_out_of_state,
      };
    }

    // Fallback to default flat fee rule if no program-specific pricing
    if (defaultFlatFeeRule) {
      return {
        inState: defaultFlatFeeRule.flat_fee_in_state,
        outOfState: defaultFlatFeeRule.flat_fee_out_of_state,
      };
    }

    return null;
  }, [defaultFlatFeeRule]);

  // Now we can use the actual admin validation logic since we have pricing_type!
  const validPrograms = useMemo(() => {
    if (!university.programs) return [];

    return university.programs.filter(program => {
      const adminProgram = {
        id: program.id,
        title: program.title,
        level: program.level,
        duration: program.duration,
        credits: program.credits,
        cip_code: program.cip_code,
        pricing_type: program.pricing_type as any, // Cast to admin pricing type
        flat_fee_in_state: program.flat_fee_in_state,
        flat_fee_out_of_state: program.flat_fee_out_of_state,
      };

      const validation = validateProgram(
        adminProgram,
        flatFeeOverridesData?.results,
        !!defaultFlatFeeRule
      );
      return validation.isValid;
    });
  }, [university.programs, flatFeeOverridesData, defaultFlatFeeRule]);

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
            ? override.cost_per_credit_in_state
            : override.cost_per_credit_out_of_state;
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
            <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent"></div>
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
              <span className="font-medium">{region}, {division}</span>
            </div>
          )}
        </div>
      </div>

      {/* University Info */}
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
          <div className="flex-1">
            <h1 className="text-3xl md:text-4xl lg:text-5xl font-bold mb-4 bg-gradient-to-r from-gray-900 via-gray-800 to-gray-900 dark:from-white dark:via-gray-100 dark:to-white bg-clip-text text-transparent">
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
            </div>
            {description && (
              <div className="bg-gradient-to-r from-gray-50 to-gray-100 dark:from-gray-900 dark:to-gray-800 rounded-2xl p-6 border border-gray-200 dark:border-gray-700">
                <p className="text-muted-foreground leading-relaxed">{description}</p>
              </div>
            )}
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            {websiteUrl && (
              <Link href={websiteUrl} target="_blank" rel="noopener noreferrer">
                <Button size="lg" className="bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white shadow-lg hover:shadow-xl transition-all duration-300 flex items-center gap-2">
                  <Globe className="w-4 h-4" />
                  Visit Website
                  <ExternalLink className="w-4 h-4" />
                </Button>
              </Link>
            )}
          </div>
        </div>

        {/* Quick Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 my-6">
          <div className="bg-gradient-to-br from-emerald-50 to-green-100 dark:from-emerald-950/50 dark:to-green-900/50 p-4 rounded-xl border border-emerald-200 dark:border-emerald-800">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-2 h-2 bg-emerald-500 rounded-full"></div>
              <p className="text-sm font-medium text-emerald-700 dark:text-emerald-300">Acceptance Rate</p>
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
          <div className="bg-gradient-to-br from-orange-50 to-amber-100 dark:from-orange-950/50 dark:to-amber-900/50 p-4 rounded-xl border border-orange-200 dark:border-orange-800">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-2 h-2 bg-orange-500 rounded-full"></div>
              <p className="text-sm font-medium text-orange-700 dark:text-orange-300">Graduation Rate</p>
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
          <div className="bg-gradient-to-br from-purple-50 to-pink-100 dark:from-purple-950/50 dark:to-pink-900/50 p-4 rounded-xl border border-purple-200 dark:border-purple-800">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-2 h-2 bg-purple-500 rounded-full"></div>
              <p className="text-sm font-medium text-purple-700 dark:text-purple-300">School Size</p>
            </div>
            <p className="text-xl font-bold text-purple-900 dark:text-purple-100">
              {safeGet(() => university.school_size, null) ? formatSchoolSize(university.school_size) : "N/A"}
            </p>
            {university.school_size && (
              <p className="text-xs text-purple-600 dark:text-purple-400 mt-2">students</p>
            )}
          </div>
        </div>

        {/* Contact Info Collapsible */}
        <Collapsible
          open={contactInfoOpen}
          onOpenChange={setContactInfoOpen}
          className="border border-gray-200 dark:border-gray-700 rounded-2xl shadow-lg hover:shadow-xl transition-all duration-300 bg-white dark:bg-gray-900"
        >
          <CollapsibleTrigger className="flex items-center justify-between w-full p-6 hover:bg-gradient-to-r hover:from-blue-50 hover:to-indigo-50 dark:hover:from-blue-950 dark:hover:to-indigo-950 rounded-2xl transition-all duration-200">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl flex items-center justify-center">
                <Phone className="w-5 h-5 text-white" />
              </div>
              <span className="font-semibold text-xl">Contact Information</span>
            </div>
            <div className="w-8 h-8 bg-gray-100 dark:bg-gray-800 rounded-full flex items-center justify-center">
              <ChevronDown
                className={`w-4 h-4 transition-transform duration-200 ${
                  contactInfoOpen ? "transform rotate-180" : ""
                }`}
              />
            </div>
          </CollapsibleTrigger>
          <CollapsibleContent className="px-6 pb-6 pt-2 border-t border-gray-100 dark:border-gray-800 bg-gradient-to-b from-gray-50/50 to-white dark:from-gray-800/50 dark:to-gray-900">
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
                      city && state ? `${address}, ${city}, ${state}` : address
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
          </CollapsibleContent>
        </Collapsible>

        {/* Admissions Information */}
        <Collapsible
          open={admissionsOpen}
          onOpenChange={setAdmissionsOpen}
          className="border border-gray-200 dark:border-gray-700 rounded-2xl shadow-lg hover:shadow-xl transition-all duration-300 bg-white dark:bg-gray-900"
        >
          <CollapsibleTrigger className="flex items-center justify-between w-full p-6 hover:bg-gradient-to-r hover:from-emerald-50 hover:to-green-50 dark:hover:from-emerald-950 dark:hover:to-green-950 rounded-2xl transition-all duration-200">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-gradient-to-br from-emerald-500 to-green-600 rounded-xl flex items-center justify-center">
                <GraduationCap className="w-5 h-5 text-white" />
              </div>
              <span className="font-semibold text-xl">
                Admissions Information
              </span>
            </div>
            <div className="w-8 h-8 bg-gray-100 dark:bg-gray-800 rounded-full flex items-center justify-center">
              <ChevronDown
                className={`w-4 h-4 transition-transform duration-200 ${
                  admissionsOpen ? "transform rotate-180" : ""
                }`}
              />
            </div>
          </CollapsibleTrigger>
          <CollapsibleContent className="p-4 border-t bg-card">
            <Tabs defaultValue="scores" className="w-full">
              <TabsList className="grid w-full grid-cols-2 mb-4">
                <TabsTrigger value="scores">Test Scores</TabsTrigger>
                <TabsTrigger value="deadlines">Deadlines</TabsTrigger>
              </TabsList>


              <TabsContent value="scores" className="space-y-6">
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
                    <div className="bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-blue-950/50 dark:to-indigo-900/50 p-6 rounded-2xl border border-blue-200 dark:border-blue-800 shadow-lg">
                      <div className="flex items-center gap-3 mb-4">
                        <div className="w-10 h-10 bg-blue-500 rounded-xl flex items-center justify-center">
                          <BarChart3 className="h-5 w-5 text-white" />
                        </div>
                        <h4 className="font-semibold text-lg text-blue-900 dark:text-blue-100">SAT</h4>
                      </div>
                      <div className="text-center">
                        <div className="text-4xl font-bold text-blue-900 dark:text-blue-100 mb-2">
                          {formatScoreRange(satScores.min ?? null, satScores.avg ?? null, satScores.perc50 ?? null, satScores.perc75 ?? null)}
                        </div>
                        <p className="text-blue-600 dark:text-blue-400 font-medium">Score Range</p>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-950/50 dark:to-gray-900/50 p-6 rounded-2xl border border-gray-200 dark:border-gray-800 shadow-lg opacity-60">
                      <div className="flex items-center gap-3 mb-4">
                        <div className="w-10 h-10 bg-gray-400 rounded-xl flex items-center justify-center">
                          <BarChart3 className="h-5 w-5 text-white" />
                        </div>
                        <h4 className="font-semibold text-lg text-gray-600 dark:text-gray-400">SAT</h4>
                      </div>
                      <div className="text-center">
                        <div className="text-2xl font-medium text-gray-500 dark:text-gray-400 mb-2">N/A</div>
                        <p className="text-gray-500 dark:text-gray-500">Not available</p>
                      </div>
                    </div>
                  )}

                  {/* ACT Card */}
                  {actScores ? (
                    <div className="bg-gradient-to-br from-indigo-50 to-purple-100 dark:from-indigo-950/50 dark:to-purple-900/50 p-6 rounded-2xl border border-indigo-200 dark:border-indigo-800 shadow-lg">
                      <div className="flex items-center gap-3 mb-4">
                        <div className="w-10 h-10 bg-indigo-500 rounded-xl flex items-center justify-center">
                          <BarChart3 className="h-5 w-5 text-white" />
                        </div>
                        <h4 className="font-semibold text-lg text-indigo-900 dark:text-indigo-100">ACT</h4>
                      </div>
                      <div className="text-center">
                        <div className="text-4xl font-bold text-indigo-900 dark:text-indigo-100 mb-2">
                          {formatScoreRange(actScores.min ?? null, actScores.avg ?? null, actScores.perc50 ?? null, actScores.perc75 ?? null)}
                        </div>
                        <p className="text-indigo-600 dark:text-indigo-400 font-medium">Score Range</p>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-950/50 dark:to-gray-900/50 p-6 rounded-2xl border border-gray-200 dark:border-gray-800 shadow-lg opacity-60">
                      <div className="flex items-center gap-3 mb-4">
                        <div className="w-10 h-10 bg-gray-400 rounded-xl flex items-center justify-center">
                          <BarChart3 className="h-5 w-5 text-white" />
                        </div>
                        <h4 className="font-semibold text-lg text-gray-600 dark:text-gray-400">ACT</h4>
                      </div>
                      <div className="text-center">
                        <div className="text-2xl font-medium text-gray-500 dark:text-gray-400 mb-2">N/A</div>
                        <p className="text-gray-500 dark:text-gray-500">Not available</p>
                      </div>
                    </div>
                  )}

                  {/* GPA Card */}
                  {cgpaScores ? (
                    <div className="bg-gradient-to-br from-emerald-50 to-green-100 dark:from-emerald-950/50 dark:to-green-900/50 p-6 rounded-2xl border border-emerald-200 dark:border-emerald-800 shadow-lg">
                      <div className="flex items-center gap-3 mb-4">
                        <div className="w-10 h-10 bg-emerald-500 rounded-xl flex items-center justify-center">
                          <School className="h-5 w-5 text-white" />
                        </div>
                        <h4 className="font-semibold text-lg text-emerald-900 dark:text-emerald-100">GPA</h4>
                      </div>
                      <div className="text-center">
                        <div className="text-4xl font-bold text-emerald-900 dark:text-emerald-100 mb-2">
                          {formatCGPARange(cgpaScores.min ?? null, cgpaScores.avg ?? null, cgpaScores.perc50 ?? null, cgpaScores.perc75 ?? null)}
                        </div>
                        <p className="text-emerald-600 dark:text-emerald-400 font-medium">GPA Range</p>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-950/50 dark:to-gray-900/50 p-6 rounded-2xl border border-gray-200 dark:border-gray-800 shadow-lg opacity-60">
                      <div className="flex items-center gap-3 mb-4">
                        <div className="w-10 h-10 bg-gray-400 rounded-xl flex items-center justify-center">
                          <School className="h-5 w-5 text-white" />
                        </div>
                        <h4 className="font-semibold text-lg text-gray-600 dark:text-gray-400">GPA</h4>
                      </div>
                      <div className="text-center">
                        <div className="text-2xl font-medium text-gray-500 dark:text-gray-400 mb-2">N/A</div>
                        <p className="text-gray-500 dark:text-gray-500">Not available</p>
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
                        : "Test score requirement information is not available."
                      }
                    </p>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="deadlines" className="space-y-8">
                {safeGet(() => university.academics?.deadline, null) !== null ? (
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
                      <div className="absolute top-1/2 left-0 right-0 h-1 bg-gradient-to-r from-red-200 via-orange-200 to-green-200 dark:from-red-800 dark:via-orange-800 dark:to-green-800 rounded-full transform -translate-y-1/2"></div>
                      
                      {/* Timeline Items */}
                      <div className="relative flex justify-between items-center py-8">
                        {/* Early Action */}
                        {university.academics?.deadline?.early_action && (
                          <div className="flex flex-col items-center group">
                            <div className="w-16 h-16 bg-gradient-to-br from-red-500 to-red-600 rounded-full flex items-center justify-center mb-4 shadow-lg transform transition-transform group-hover:scale-110 z-10">
                              <Calendar className="w-8 h-8 text-white" />
                            </div>
                            <div className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-red-200 dark:border-red-800 shadow-xl min-w-[160px] text-center">
                              <h4 className="font-semibold text-red-700 dark:text-red-300 mb-1">Early Action</h4>
                              <p className="text-lg font-bold text-red-900 dark:text-red-100">{university.academics.deadline.early_action}</p>
                              <p className="text-xs text-red-600 dark:text-red-400 mt-1">Non-binding</p>
                            </div>
                          </div>
                        )}

                        {/* Regular Decision */}
                        {university.academics?.deadline?.regular && (
                          <div className="flex flex-col items-center group">
                            <div className="w-16 h-16 bg-gradient-to-br from-orange-500 to-orange-600 rounded-full flex items-center justify-center mb-4 shadow-lg transform transition-transform group-hover:scale-110 z-10">
                              <GraduationCap className="w-8 h-8 text-white" />
                            </div>
                            <div className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-orange-200 dark:border-orange-800 shadow-xl min-w-[160px] text-center">
                              <h4 className="font-semibold text-orange-700 dark:text-orange-300 mb-1">Regular Decision</h4>
                              <p className="text-lg font-bold text-orange-900 dark:text-orange-100">{university.academics.deadline.regular}</p>
                              <p className="text-xs text-orange-600 dark:text-orange-400 mt-1">Standard deadline</p>
                            </div>
                          </div>
                        )}

                        {/* Transfer */}
                        {university.academics?.deadline?.transfer && (
                          <div className="flex flex-col items-center group">
                            <div className="w-16 h-16 bg-gradient-to-br from-green-500 to-green-600 rounded-full flex items-center justify-center mb-4 shadow-lg transform transition-transform group-hover:scale-110 z-10">
                              <Users className="w-8 h-8 text-white" />
                            </div>
                            <div className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-green-200 dark:border-green-800 shadow-xl min-w-[160px] text-center">
                              <h4 className="font-semibold text-green-700 dark:text-green-300 mb-1">Transfer</h4>
                              <p className="text-lg font-bold text-green-900 dark:text-green-100">{university.academics.deadline.transfer}</p>
                              <p className="text-xs text-green-600 dark:text-green-400 mt-1">For transfers</p>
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
                          <div className="bg-gradient-to-br from-indigo-50 to-blue-100 dark:from-indigo-950/50 dark:to-blue-900/50 rounded-2xl p-6 border border-indigo-200 dark:border-indigo-800 shadow-lg">
                            <div className="flex items-center justify-between">
                              <div>
                                <h5 className="font-semibold text-indigo-900 dark:text-indigo-100 mb-2">Common Application</h5>
                                <p className="text-sm text-indigo-700 dark:text-indigo-300 mb-4">Apply through the Common App platform</p>
                                <Link href={commonAppUrl} target="_blank" rel="noopener noreferrer">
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
                          <div className="bg-gradient-to-br from-purple-50 to-pink-100 dark:from-purple-950/50 dark:to-pink-900/50 rounded-2xl p-6 border border-purple-200 dark:border-purple-800 shadow-lg">
                            <div className="flex items-center justify-between">
                              <div>
                                <h5 className="font-semibold text-purple-900 dark:text-purple-100 mb-2">Direct Application</h5>
                                <p className="text-sm text-purple-700 dark:text-purple-300 mb-4">Apply directly through the university</p>
                                <Link href={institutionUrl} target="_blank" rel="noopener noreferrer">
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
                          <p className="text-muted-foreground">No application methods available</p>
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-12">
                    <Calendar className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
                    <h4 className="font-medium mb-2">No Deadline Information</h4>
                    <p className="text-muted-foreground">
                      Application deadline information is not available for this university.
                    </p>
                  </div>
                )}
              </TabsContent>
            </Tabs>
          </CollapsibleContent>
        </Collapsible>

        {/* Financial Information */}
        {/* <Collapsible
          open={financialOpen}
          onOpenChange={setFinancialOpen}
          className="border rounded-lg shadow-xs hover:shadow-md transition-shadow duration-200"
        >
          <CollapsibleTrigger className="flex items-center justify-between w-full p-4 hover:bg-muted/50">
            <div className="flex items-center gap-2">
              <DollarSign className="w-5 h-5 text-green-500" />
              <span className="font-medium text-lg">Financial Information</span>
            </div>
            <ChevronDown
              className={`w-5 h-5 transition-transform duration-200 ${financialOpen ? "transform rotate-180" : ""
                }`}
            />
          </CollapsibleTrigger>
          <CollapsibleContent className="p-4 border-t bg-card">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <h3 className="font-medium">Tuition & Costs</h3>
                <div className="space-y-4">
                  <div className="bg-linear-to-r from-[hsl(var(--success)/0.08)] to-[hsl(var(--success)/0.16)] dark:from-[hsl(var(--success)/0.2)] dark:to-[hsl(var(--success)/0.3)] p-4 rounded-lg shadow-xs">
                    <p className="text-sm text-muted-foreground">
                      In-State Tuition
                    </p>
                    <p className="text-xl font-semibold">
                      {formatCurrency(inStateTuition)}
                    </p>
                    <div className="mt-2 h-1 bg-muted rounded-full overflow-hidden">
                      <div className="h-full bg-[hsl(var(--success))] w-full"></div>
                    </div>
                  </div>

                  <div className="bg-linear-to-r from-[hsl(var(--primary)/0.08)] to-[hsl(var(--primary)/0.16)] dark:from-[hsl(var(--primary)/0.2)] dark:to-[hsl(var(--primary)/0.3)] p-4 rounded-lg shadow-xs">
                    <p className="text-sm text-muted-foreground">
                      Out-of-State Tuition
                    </p>
                    <p className="text-xl font-semibold">
                      {formatCurrency(outStateTuition)}
                    </p>
                    <div className="mt-2 h-1 bg-muted rounded-full overflow-hidden">
                      <div className="h-full bg-primary w-full"></div>
                    </div>
                  </div>
                </div>

                <div className="mt-6">
                  <h3 className="font-medium mb-3">Cost Comparison</h3>
                  <div className="relative pt-1">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-xs font-semibold inline-block text-primary">
                          In-State
                        </span>
                      </div>
                      <div>
                        <span className="text-xs font-semibold inline-block text-[hsl(var(--success))]">
                          Out-of-State
                        </span>
                      </div>
                    </div>
                    <div className="overflow-hidden h-2 mb-4 text-xs flex rounded bg-muted mt-1">
                      {inStateTuition && outStateTuition && (
                        <>
                          <div
                            style={{
                              width: `${(inStateTuition /
                                (inStateTuition + outStateTuition)) *
                                100
                                }%`,
                            }}
                            className="shadow-none flex flex-col text-center whitespace-nowrap justify-center bg-primary"
                          ></div>
                          <div
                            style={{
                              width: `${(outStateTuition /
                                (inStateTuition + outStateTuition)) *
                                100
                                }%`,
                            }}
                            className="shadow-none flex flex-col text-center whitespace-nowrap justify-center bg-[hsl(var(--success))]"
                          ></div>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <h3 className="font-medium mb-4">Program Costs</h3>
                {university.programs && university.programs.length > 0 ? (
                  <div className="space-y-3">
                    {university.programs.slice(0, 3).map((program, index) => (
                      <div
                        key={index}
                        className="border rounded-lg p-3 hover:bg-muted/10 transition-colors"
                      >
                        <h4 className="font-medium text-sm">{program.title}</h4>
                        {program.cost_per_credit && (
                          <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                            <div>
                              <p className="text-muted-foreground">
                                In-State Cost per Credit
                              </p>
                              <p className="font-medium">
                                {formatCurrency(
                                  program.cost_per_credit.in_state
                                )}
                              </p>
                            </div>
                            <div>
                              <p className="text-muted-foreground">
                                Out-of-State Cost per Credit
                              </p>
                              <p className="font-medium">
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
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full mt-2"
                        onClick={() => setProgramsOpen(true)}
                      >
                        View All Programs ({university.programs.length})
                      </Button>
                    )}
                  </div>
                ) : (
                  <p className="text-muted-foreground">
                    No program cost information available
                  </p>
                )}
              </div>
            </div>
          </CollapsibleContent>
        </Collapsible> */}

        {/* Programs */}
        {validPrograms && validPrograms.length > 0 && (
          <Collapsible
            open={programsOpen}
            onOpenChange={setProgramsOpen}
            className="border border-gray-200 dark:border-gray-700 rounded-2xl shadow-lg hover:shadow-xl transition-all duration-300 bg-white dark:bg-gray-900"
          >
            <CollapsibleTrigger className="flex items-center justify-between w-full p-6 hover:bg-gradient-to-r hover:from-indigo-50 hover:to-blue-50 dark:hover:from-indigo-950 dark:hover:to-blue-950 rounded-2xl transition-all duration-200">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-gradient-to-br from-indigo-500 to-blue-600 rounded-xl flex items-center justify-center">
                  <BookOpen className="w-5 h-5 text-white" />
                </div>
                <div className="text-left">
                  <span className="font-semibold text-xl">Academic Programs</span>
                  <p className="text-sm text-muted-foreground">{validPrograms.length} programs available</p>
                </div>
              </div>
              <div className="w-8 h-8 bg-gray-100 dark:bg-gray-800 rounded-full flex items-center justify-center">
                <ChevronDown
                  className={`w-4 h-4 transition-transform duration-200 ${
                    programsOpen ? "transform rotate-180" : ""
                  }`}
                />
              </div>
            </CollapsibleTrigger>
            <CollapsibleContent className="px-6 pb-6 pt-2 border-t border-gray-100 dark:border-gray-800 bg-gradient-to-b from-gray-50/50 to-white dark:from-gray-800/50 dark:to-gray-900">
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
                  <Select value={selectedLevel} onValueChange={setSelectedLevel}>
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
                {validPrograms
                  .filter(program => {
                    const matchesSearch = program.title.toLowerCase().includes(programSearch.toLowerCase());
                    const matchesLevel = selectedLevel === "all" || program.level.toString() === selectedLevel;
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
                          <h4 className="font-semibold text-sm leading-tight mb-1">{program.title}</h4>
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <span>• {program.duration}</span>
                            {program.pricing_type === "FLAT_FEE" ? (
                              <span className="text-green-700 font-medium">• Flat Fee Program</span>
                            ) : program.credits ? (
                              <span>• {program.credits} credits</span>
                            ) : null}
                          </div>
                        </div>
                        <div className="flex flex-col gap-1 ml-2">
                          <Badge variant="outline" className="text-xs">
                            {program.level === 3 ? "Bachelor's" :
                             program.level === 5 ? "Master's" :
                             program.level === 6 ? "Doctoral" :
                             program.level === 1 ? "Certificate" : "Other"}
                          </Badge>
                        </div>
                      </div>
                      
                      {/* Pricing if available */}
                      {(() => {
                        const flatFeePricing = getFlatFeePricing(program);
                        const hasCreditsWithPricing = program.credits && (defaultPricing || overrideCPC);

                        // Show pricing if it's either credit-based with pricing data OR flat fee program
                        if (!hasCreditsWithPricing && !flatFeePricing) return null;

                        return (
                          <div className="pt-3 border-t border-gray-100 dark:border-gray-700 grid grid-cols-2 gap-3 text-xs">
                            <div>
                              <p className="text-muted-foreground mb-1">In-State Total</p>
                              <p className="font-semibold text-emerald-600 dark:text-emerald-400">
                                {(() => {
                                  // Flat fee pricing takes precedence
                                  if (flatFeePricing) {
                                    return flatFeePricing.inState ? formatCurrency(flatFeePricing.inState) : "N/A";
                                  }

                                  // Credit-based pricing
                                  const inStateCost = calculateTuition(
                                    program.level,
                                    program.credits,
                                    overrideCPC?.results,
                                    defaultPricing?.cost_per_credit_in_state ?? null,
                                    defaultPricing?.cost_per_credit_out_of_state ?? null,
                                    "in"
                                  );
                                  return inStateCost ? formatCurrency(inStateCost) : "N/A";
                                })()}
                              </p>
                            </div>
                            <div>
                              <p className="text-muted-foreground mb-1">Out-of-State Total</p>
                              <p className="font-semibold text-orange-600 dark:text-orange-400">
                                {(() => {
                                  // Flat fee pricing takes precedence
                                  if (flatFeePricing) {
                                    return flatFeePricing.outOfState ? formatCurrency(flatFeePricing.outOfState) : "N/A";
                                  }

                                  // Credit-based pricing
                                  const outOfStateCost = calculateTuition(
                                    program.level,
                                    program.credits,
                                    overrideCPC?.results,
                                    defaultPricing?.cost_per_credit_in_state ?? null,
                                    defaultPricing?.cost_per_credit_out_of_state ?? null,
                                    "out"
                                  );
                                  return outOfStateCost ? formatCurrency(outOfStateCost) : "N/A";
                                })()}
                              </p>
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  ))}
              </div>

              {/* Show more indicator */}
              {validPrograms.filter(program => {
                const matchesSearch = program.title.toLowerCase().includes(programSearch.toLowerCase());
                const matchesLevel = selectedLevel === "all" || program.level.toString() === selectedLevel;
                return matchesSearch && matchesLevel;
              }).length > 12 && (
                <div className="mt-6 text-center">
                  <p className="text-sm text-muted-foreground">
                    Showing 12 of {validPrograms.filter(program => {
                      const matchesSearch = program.title.toLowerCase().includes(programSearch.toLowerCase());
                      const matchesLevel = selectedLevel === "all" || program.level.toString() === selectedLevel;
                      return matchesSearch && matchesLevel;
                    }).length} programs. Use search to find specific programs.
                  </p>
                </div>
              )}

              {/* No results */}
              {validPrograms.filter(program => {
                const matchesSearch = program.title.toLowerCase().includes(programSearch.toLowerCase());
                const matchesLevel = selectedLevel === "all" || program.level.toString() === selectedLevel;
                return matchesSearch && matchesLevel;
              }).length === 0 && (
                <div className="text-center py-8">
                  <BookOpen className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground">No programs match your search criteria.</p>
                </div>
              )}
            </CollapsibleContent>
          </Collapsible>
        )}

        {/* Athletics */}
        {university.athletics && university.athletics.length > 0 && (
          <Collapsible
            open={athleticsOpen}
            onOpenChange={setAthleticsOpen}
            className="border border-gray-200 dark:border-gray-700 rounded-2xl shadow-lg hover:shadow-xl transition-all duration-300 bg-white dark:bg-gray-900"
          >
            <CollapsibleTrigger className="flex items-center justify-between w-full p-6 hover:bg-gradient-to-r hover:from-amber-50 hover:to-orange-50 dark:hover:from-amber-950 dark:hover:to-orange-950 rounded-2xl transition-all duration-200">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-gradient-to-br from-amber-500 to-orange-600 rounded-xl flex items-center justify-center">
                  <Trophy className="w-5 h-5 text-white" />
                </div>
                <div className="text-left">
                  <span className="font-semibold text-xl">Athletics</span>
                  <p className="text-sm text-muted-foreground">{university.athletics.length} sports offered</p>
                </div>
              </div>
              <div className="w-8 h-8 bg-gray-100 dark:bg-gray-800 rounded-full flex items-center justify-center">
                <ChevronDown
                  className={`w-4 h-4 transition-transform duration-200 ${
                    athleticsOpen ? "transform rotate-180" : ""
                  }`}
                />
              </div>
            </CollapsibleTrigger>
            <CollapsibleContent className="px-6 pb-6 pt-2 border-t border-gray-100 dark:border-gray-800 bg-gradient-to-b from-gray-50/50 to-white dark:from-gray-800/50 dark:to-gray-900">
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
                  .filter(sport => sport.title.toLowerCase().includes(sportsSearch.toLowerCase()))
                  .slice(0, 12)
                  .map((sport, index) => (
                    <div
                      key={index}
                      className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-4 hover:shadow-md hover:border-primary/20 transition-all duration-200"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex-1">
                          <h4 className="font-semibold text-sm mb-1">{sport.title}</h4>
                          <p className="text-xs text-muted-foreground">{sport.gender}</p>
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
              {university.athletics.filter(sport => sport.title.toLowerCase().includes(sportsSearch.toLowerCase())).length > 12 && (
                <div className="mt-6 text-center">
                  <p className="text-sm text-muted-foreground">
                    Showing 12 of {university.athletics.filter(sport => sport.title.toLowerCase().includes(sportsSearch.toLowerCase())).length} sports
                  </p>
                </div>
              )}

              {/* No results */}
              {university.athletics.filter(sport => sport.title.toLowerCase().includes(sportsSearch.toLowerCase())).length === 0 && (
                <div className="text-center py-8">
                  <Trophy className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground">No sports match your search criteria.</p>
                </div>
              )}
            </CollapsibleContent>
          </Collapsible>
        )}

        {/* Extracurriculars */}
        {university.extracurriculars &&
          university.extracurriculars.length > 0 && (
            <Collapsible className="border rounded-lg shadow-xs hover:shadow-md transition-shadow duration-200">
              <CollapsibleTrigger className="flex items-center justify-between w-full p-4 hover:bg-muted/50">
                <div className="flex items-center gap-2">
                  <Users className="w-5 h-5 text-primary" />
                  <span className="font-medium text-lg">
                    Extracurricular Activities
                  </span>
                </div>
                <ChevronDown className="w-5 h-5 transition-transform duration-200" />
              </CollapsibleTrigger>
              <CollapsibleContent className="p-4 border-t bg-card">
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
              </CollapsibleContent>
            </Collapsible>
          )}
      </div>
    </div>
  );
}
