"use client";

import Image from "next/image";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Building2,
  MapPin,
  ChevronDown,
  Phone,
  Mail,
  GraduationCap,
  DollarSign,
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
} from "lucide-react";
import { Button } from "@/components/ui/button";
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
import { useQuery } from "@tanstack/react-query";
import { fetchWithAuth } from "@/lib/api";

export default function UniversityProfile({
  university,
}: {
  university: University;
}) {
  const [contactInfoOpen, setContactInfoOpen] = useState(true);
  const [admissionsOpen, setAdmissionsOpen] = useState(true);
  const [financialOpen, setFinancialOpen] = useState(true);
  const [academicOpen, setAcademicOpen] = useState(true);
  const [programsOpen, setProgramsOpen] = useState(false);
  const [athleticsOpen, setAthleticsOpen] = useState(false);

  const [bannerPhotoError, setBannerPhotoError] = useState(false);
  const [logoError, setLogoError] = useState(false);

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
    if (value === undefined || value === null) return "0%";

    // Clamp value to a maximum of 1
    const clampedValue = Math.min(Math.max(value, 0), 1);

    return new Intl.NumberFormat("en-US", {
      style: "percent",
      maximumFractionDigits: 1,
    }).format(clampedValue);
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
  const universityName = university.name || "University";

  // Get university description
  const description = university.description || "";

  const universityGroup = university.university_group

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
  const weightedCgpaScores = university.admissions?.weighted_CGPA;

  // Get test optional information
  const testOptional = safeGet(() => university.admissions?.optional, null);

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

  const commonAppUrl = ensureUrlProtocol(
    university.academics?.application_methods?.common_app_url
  );
  const institutionUrl = ensureUrlProtocol(
    university.academics?.application_methods?.institution_url
  );

  const websiteUrl = ensureUrlProtocol(
    university.website
  )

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
  }), [])

  const [inStateCostPerCredit, setInStateCostPerCredit] = useState<number | null>(null);
  const [outOfStateCostPerCredit, setOutOfStateCostPerCredit] = useState<number | null>(null);
  const [overridePricingData, setOverridePricingData] = useState<PricingOverride[] | null>(null);
  
  // Fetch default pricing
  const {
    data: defaultPricing
  } = useQuery<CPCPricingRules | null>({
    queryKey: ["defaultPricing", university.id],
    queryFn: async () => {
      const response = await fetchWithAuth(
        `${process.env.NEXT_PUBLIC_API_URL}/api/v1/pricing_rules/default?university_id=${university.id}`
      );
      if (response.status === 404) return null;
      if (!response.ok) throw new Error("Failed to fetch default pricing rules");
      return await response.json();
    },
    enabled: !!university.id,
  });

  // Initialize form values when default pricing is loaded
  useEffect(() => {
    if (defaultPricing) {
      setInStateCostPerCredit(defaultPricing.cost_per_credit_in_state || null);
      setOutOfStateCostPerCredit(defaultPricing.cost_per_credit_out_of_state || null);
    }
  }, [defaultPricing]);

  // Fetch override pricing
  const {
    data: overrideCPC
  } = useQuery<{ results: PricingOverride[]; total: number } | null>({
    queryKey: ["overrideCPC", university.id],
    queryFn: async () => {
      const response = await fetchWithAuth(
        `${process.env.NEXT_PUBLIC_API_URL}/api/v1/pricing_rules/overrides?university_id=${university.id}`
      );
      if (response.status === 404) return null;
      if (!response.ok) throw new Error("Failed to fetch overrides pricing rules");
      return await response.json();
    },
    enabled: !!university.id,
  });

  // Update the local state when fetched data changes
  useEffect(() => {
    if (overrideCPC) {
      setOverridePricingData(overrideCPC.results);
    }
  }, [overrideCPC]);

  // Function to calculate tuition based on designation
  const calculateTuition = useCallback((
    level: number,
    credits: number | null,
    overridePricingData: PricingOverride[] | null,
    inStateCostPerCredit: number | null,
    outOfStateCostPerCredit: number | null,
    type: "in" | "out"
  ) => {
    if (credits === null) return null;
    const designation = LEVEL_CPC_API_MAPPING[level as keyof typeof LEVEL_CPC_API_MAPPING];
    if (!designation) return null;

    const override = overridePricingData?.find((item) => item.designation === designation);

    let costPerCredit: number | null = null;
    if (override) {
      costPerCredit = type === "in" ? override.cost_per_credit_in_state : override.cost_per_credit_out_of_state;
    } else {
      costPerCredit = type === "in" ? inStateCostPerCredit : outOfStateCostPerCredit;
    }

    return costPerCredit !== null ? costPerCredit * credits : null;
  }, [LEVEL_CPC_API_MAPPING])

  return (
    <div className="max-w-7xl mx-auto p-4 md:p-6 lg:p-8">
      {/* Back Button */}
      <Button
        variant="ghost"
        size="sm"
        className="mb-4 flex items-center gap-1 hover:bg-muted/50"
        onClick={() => window.history.back()}
      >
        <ChevronLeft className="h-4 w-4" />
        Back
      </Button>

      {/* Hero Section */}
      <div className="relative rounded-2xl overflow-hidden mb-8">
        {/* Banner Photo */}
        {!bannerPhotoError && bannerUrl && isValidUrl(bannerUrl) ? (
          <div className="w-full h-[200px] md:h-[300px] lg:h-[400px] relative">
            <Image
              src={bannerUrl || "/placeholder.svg"}
              alt={`${universityName} campus`}
              fill
              className="object-cover"
              onError={() => setBannerPhotoError(true)}
              priority
            />
          </div>
        ) : (
          <div className="w-full h-[200px] md:h-[300px] lg:h-[400px] bg-gradient-to-r from-blue-500/20 to-indigo-500/20 rounded-2xl"></div>
        )}

        {/* University Logo */}
        <div className="absolute bottom-4 left-4 bg-white rounded-lg p-4 w-24 h-24 md:w-32 md:h-32 opacity-90 flex items-center justify-center shadow-lg">
          {!logoError && logoUrl && isValidUrl(logoUrl) ? (
            <div className="relative w-full h-full">
              <Image
                src={logoUrl || "/placeholder.svg"}
                alt={`${universityName} logo`}
                fill
                className="object-contain"
                onError={() => setLogoError(true)}
              />
            </div>
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-main/10 rounded-lg">
              <GraduationCap className="w-12 h-12 md:w-16 md:h-16 text-main" />
            </div>
          )}
        </div>

        {/* Status Badges */}
        <div className="absolute bottom-4 right-4 flex flex-wrap gap-2">
          {schoolType && (
            <div className="bg-white/90 backdrop-blur rounded-lg px-3 py-1.5 text-sm flex items-center gap-2 shadow-md">
              <Building2 className="w-4 h-4" />
              {schoolType}
            </div>
          )}
          {universityGroup && (
            <div className="bg-white/90 backdrop-blur rounded-lg px-3 py-1.5 text-sm flex items-center gap-2 shadow-md">
              <UniversityIcon className="w-4 h-4" />
              {universityGroup}
            </div>
          )}
          {region && division && (
            <div className="bg-white/90 backdrop-blur rounded-lg px-3 py-1.5 text-sm flex items-center gap-2 shadow-md">
              <Globe className="w-4 h-4" />
              {region}, {division}
            </div>
          )}
        </div>
      </div>

      {/* University Info */}
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl lg:text-4xl font-bold mb-2">
              {universityName}
            </h1>
            <div className="flex items-center text-muted-foreground">
              <MapPin className="w-4 h-4 mr-2" />
              {city && state
                ? `${city}, ${state}`
                : address
                  ? address
                  : "Location not available"}
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            {websiteUrl && (
              <Link
                href={websiteUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Button className="flex items-center gap-2">
                  Visit Website <ExternalLink className="w-4 h-4" />
                </Button>
              </Link>
            )}
          </div>
        </div>

        {/* Description */}
        {description && <p className="text-muted-foreground">{description}</p>}

        {/* Quick Stats */}
        <div className="grid grid-cols-3 md:grid-cols-3 gap-4 my-6">
          <div className="bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-950 dark:to-blue-900 p-4 rounded-lg shadow-sm">
            <p className="text-sm text-muted-foreground">Acceptance Rate</p>
            <p className="text-xl font-semibold">
              {formatPercentage(admissionRate)}
            </p>
            {admissionRate !== null && (
              <Progress
                indicatorClassName="bg-blue-500"
                value={admissionRate * 100}
                max={100}
                className="h-1.5 mt-2"
              />
            )}
          </div>
          <div className="bg-gradient-to-br from-green-50 to-green-100 dark:from-green-950 dark:to-green-900 p-4 rounded-lg shadow-sm">
            <p className="text-sm text-muted-foreground">Graduation Rate</p>
            <p className="text-xl font-semibold">
              {formatPercentage(graduationRate)}
            </p>
            {graduationRate !== null && (
              <Progress
                indicatorClassName="bg-green-500"
                value={graduationRate * 100}
                max={100}
                className="h-1.5 mt-2 bg-green-200 dark:bg-green-800"
              />
            )}
          </div>
          <div className="bg-gradient-to-br from-purple-50 to-purple-100 dark:from-purple-950 dark:to-purple-900 p-4 rounded-lg shadow-sm">
            <p className="text-sm text-muted-foreground">SAT Range</p>
            <p className="text-xl font-semibold">
              {satScores?.min != null
                ? `${satScores.min}`
                : "Not available"}
              -
              {satScores?.max != null
                ? `${satScores.max}`
                : "1600"}
            </p>
            {satScores && (
              <div className="flex items-center justify-between mt-2 text-xs text-muted-foreground">
                <span>Min: {satScores.min}</span>
                <span>Avg: {satScores.avg}</span>
                <span>Max: {satScores?.max != null
                  ? `${satScores.max}`
                  : "1600"}</span>
              </div>
            )}
          </div>
          {/* <div className="bg-gradient-to-br from-amber-50 to-amber-100 dark:from-amber-950 dark:to-amber-900 p-4 rounded-lg shadow-sm">
            <p className="text-sm text-muted-foreground">In-State Tuition</p>
            <p className="text-xl font-semibold">
              {formatCurrency(university.academics?.tuition?.in_state)}
            </p>
            {inStateTuition !== null && outStateTuition !== null && (
              <p className="text-xs text-muted-foreground mt-2">
                Out-of-State: {formatCurrency(outStateTuition)}
              </p>
            )}
          </div> */}
        </div>

        {/* Contact Info Collapsible */}
        <Collapsible
          open={contactInfoOpen}
          onOpenChange={setContactInfoOpen}
          className="border rounded-lg shadow-sm hover:shadow-md transition-shadow duration-200"
        >
          <CollapsibleTrigger className="flex items-center justify-between w-full p-4 hover:bg-muted/50">
            <div className="flex items-center gap-2">
              <Phone className="w-5 h-5 text-blue-500" />
              <span className="font-medium text-lg">Contact Information</span>
            </div>
            <ChevronDown
              className={`w-5 h-5 transition-transform duration-200 ${contactInfoOpen ? "transform rotate-180" : ""
                }`}
            />
          </CollapsibleTrigger>
          <CollapsibleContent className="p-4 border-t bg-white">
            <div className="space-y-4">
              {contactPhone && (
                <div className="flex items-center space-x-3">
                  <p className="text-muted-foreground w-32">Phone Number:</p>
                  <Phone className="w-5 h-5 text-blue-500" />
                  <a
                    href={`tel:${contactPhone}`}
                    className="text-blue-600 hover:underline"
                  >
                    {contactPhone}
                  </a>
                </div>
              )}

              {contactEmail && (
                <div className="flex items-center space-x-3">
                  <p className="text-muted-foreground w-32">Email:</p>
                  <Mail className="w-5 h-5 text-green-500" />
                  <a
                    href={`mailto:${contactEmail}`}
                    className="text-blue-600 hover:underline"
                  >
                    {contactEmail}
                  </a>
                </div>
              )}

              {address && (
                <div className="flex items-start space-x-3">
                  <p className="text-muted-foreground w-32">Address:</p>
                  <MapPin className="w-5 h-5 text-red-500 mt-1 flex-shrink-0" />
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
          className="border rounded-lg shadow-sm hover:shadow-md transition-shadow duration-200"
        >
          <CollapsibleTrigger className="flex items-center justify-between w-full p-4 hover:bg-muted/50">
            <div className="flex items-center gap-2">
              <GraduationCap className="w-5 h-5 text-purple-500" />
              <span className="font-medium text-lg">
                Admissions Information
              </span>
            </div>
            <ChevronDown
              className={`w-5 h-5 transition-transform duration-200 ${admissionsOpen ? "transform rotate-180" : ""
                }`}
            />
          </CollapsibleTrigger>
          <CollapsibleContent className="p-4 border-t bg-white">
            <Tabs defaultValue="stats" className="w-full">
              <TabsList className="grid w-full grid-cols-3 mb-4">
                <TabsTrigger value="stats">Statistics</TabsTrigger>
                <TabsTrigger value="scores">Test Scores</TabsTrigger>
                <TabsTrigger value="deadlines">Deadlines</TabsTrigger>
              </TabsList>

              <TabsContent value="stats" className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-4">
                    <h3 className="font-medium">Admission Statistics</h3>
                    <div className="space-y-2">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">
                          Acceptance Rate
                        </span>
                        <span className="font-medium">
                          {formatPercentage(admissionRate)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">
                          Graduation Rate
                        </span>
                        <span className="font-medium">
                          {formatPercentage(graduationRate)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">
                          Test Optional
                        </span>
                        <span className="font-medium">
                          {testOptional !== null
                            ? testOptional
                              ? "Yes"
                              : "No"
                            : "Not available"}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="scores" className="space-y-6">
                {satScores && (
                  <div className="space-y-4">
                    <h3 className="font-medium flex items-center gap-2">
                      <BarChart3 className="h-4 w-4 text-purple-500" />
                      SAT Score Distribution
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="bg-purple-50 dark:bg-purple-900/20 p-4 rounded-lg">
                        <p className="text-sm text-muted-foreground">
                          25th Percentile
                        </p>
                        <p className="text-xl font-semibold">
                          {satScores.perc25 != null
                            ? satScores.perc25
                            : "Not available"}
                        </p>
                      </div>
                      <div className="bg-purple-100 dark:bg-purple-900/30 p-4 rounded-lg">
                        <p className="text-sm text-muted-foreground">
                          Median (50th)
                        </p>
                        <p className="text-xl font-semibold">
                          {satScores.perc50 != null
                            ? satScores.perc50
                            : "Not available"}
                        </p>
                      </div>
                      <div className="bg-purple-50 dark:bg-purple-900/20 p-4 rounded-lg">
                        <p className="text-sm text-muted-foreground">
                          75th Percentile
                        </p>
                        <p className="text-xl font-semibold">
                          {satScores.perc75 != null
                            ? satScores.perc75
                            : "Not available"}
                        </p>
                      </div>
                    </div>
                    <div className="flex justify-between items-center mt-2">
                      <span className="text-sm text-muted-foreground">
                        Min:{" "}
                        {satScores.min != null
                          ? satScores.min
                          : "Not available"}
                      </span>
                      <span className="text-sm font-medium">
                        Average:{" "}
                        {satScores.avg != null
                          ? satScores.avg
                          : "Not available"}
                      </span>
                      <span className="text-sm text-muted-foreground">
                        Max:{" "}
                        {satScores.max != null
                          ? satScores.max
                          : "Not available"}
                      </span>
                    </div>
                  </div>
                )}

                {actScores && (
                  <div className="space-y-4">
                    <h3 className="font-medium flex items-center gap-2">
                      <BarChart3 className="h-4 w-4 text-blue-500" />
                      ACT Score Distribution
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-lg">
                        <p className="text-sm text-muted-foreground">
                          25th Percentile
                        </p>
                        <p className="text-xl font-semibold">
                          {actScores.perc25 != null
                            ? actScores.perc25
                            : "Not available"}
                        </p>
                      </div>
                      <div className="bg-blue-100 dark:bg-blue-900/30 p-4 rounded-lg">
                        <p className="text-sm text-muted-foreground">
                          Median (50th)
                        </p>
                        <p className="text-xl font-semibold">
                          {actScores.perc50 != null
                            ? actScores.perc50
                            : "Not available"}
                        </p>
                      </div>
                      <div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-lg">
                        <p className="text-sm text-muted-foreground">
                          75th Percentile
                        </p>
                        <p className="text-xl font-semibold">
                          {actScores.perc75 != null
                            ? actScores.perc75
                            : "Not available"}
                        </p>
                      </div>
                    </div>
                    <div className="flex justify-between items-center mt-2">
                      <span className="text-sm text-muted-foreground">
                        Min:{" "}
                        {actScores.min != null
                          ? actScores.min
                          : "Not available"}
                      </span>
                      <span className="text-sm font-medium">
                        Average:{" "}
                        {actScores.avg != null
                          ? actScores.avg
                          : "Not available"}
                      </span>
                      <span className="text-sm text-muted-foreground">
                        Max:{" "}
                        {actScores.max != null
                          ? actScores.max
                          : "Not available"}
                      </span>
                    </div>
                  </div>
                )}

                {cgpaScores && (
                  <div className="space-y-4">
                    <h3 className="font-medium flex items-center gap-2">
                      <School className="h-4 w-4 text-green-500" />
                      GPA Distribution (Unweighted)
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="bg-green-50 dark:bg-green-900/20 p-4 rounded-lg">
                        <p className="text-sm text-muted-foreground">
                          25th Percentile
                        </p>
                        <p className="text-xl font-semibold">
                          {cgpaScores.perc25 != null
                            ? cgpaScores.perc25.toFixed(2)
                            : "Not available"}
                        </p>
                      </div>
                      <div className="bg-green-100 dark:bg-green-900/30 p-4 rounded-lg">
                        <p className="text-sm text-muted-foreground">
                          Median (50th)
                        </p>
                        <p className="text-xl font-semibold">
                          {cgpaScores.perc50 != null
                            ? cgpaScores.perc50.toFixed(2)
                            : "Not available"}
                        </p>
                      </div>
                      <div className="bg-green-50 dark:bg-green-900/20 p-4 rounded-lg">
                        <p className="text-sm text-muted-foreground">
                          75th Percentile
                        </p>
                        <p className="text-xl font-semibold">
                          {cgpaScores.perc75 != null
                            ? cgpaScores.perc75.toFixed(2)
                            : "Not available"}
                        </p>
                      </div>
                    </div>
                    <div className="flex justify-between items-center mt-2">
                      <span className="text-sm text-muted-foreground">
                        Min:{" "}
                        {cgpaScores.min != null
                          ? cgpaScores.min.toFixed(2)
                          : "Not available"}
                      </span>
                      <span className="text-sm font-medium">
                        Average:{" "}
                        {cgpaScores.avg != null
                          ? cgpaScores.avg.toFixed(2)
                          : "Not available"}
                      </span>
                    </div>
                  </div>
                )}

                {weightedCgpaScores && (
                  <div className="space-y-4">
                    <h3 className="font-medium flex items-center gap-2">
                      <School className="h-4 w-4 text-amber-500" />
                      GPA Distribution (Weighted)
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {/* <div className="bg-amber-50 dark:bg-amber-900/20 p-4 rounded-lg">
                        <p className="text-sm text-muted-foreground">
                          25th Percentile
                        </p>
                        <p className="text-xl font-semibold">
                          {weightedCgpaScores.perc25 != null
                            ? weightedCgpaScores.perc25
                            : "Not available"}
                        </p>
                      </div> */}
                      {/* <div className="bg-amber-100 dark:bg-amber-900/30 p-4 rounded-lg">
                        <p className="text-sm text-muted-foreground">
                          Median (50th)
                        </p>
                        <p className="text-xl font-semibold">
                          {weightedCgpaScores.perc50 != null
                            ? weightedCgpaScores.perc50
                            : "Not available"}
                        </p>
                      </div> */}
                      {/* <div className="bg-amber-50 dark:bg-amber-900/20 p-4 rounded-lg">
                        <p className="text-sm text-muted-foreground">
                          75th Percentile
                        </p>
                        <p className="text-xl font-semibold">
                          {weightedCgpaScores.perc75 != null
                            ? weightedCgpaScores.perc75
                            : "Not available"}
                        </p>
                      </div> */}
                    </div>
                    <div className="flex justify-between items-center mt-2">
                      <span className="text-sm text-muted-foreground">
                        Min:{" "}
                        {weightedCgpaScores.min != null
                          ? weightedCgpaScores.min
                          : "Not available"}
                      </span>
                      <span className="text-sm font-medium">
                        Average:{" "}
                        {weightedCgpaScores.avg != null
                          ? weightedCgpaScores.avg
                          : "Not available"}
                      </span>
                    </div>
                  </div>
                )}

                {!satScores &&
                  !actScores &&
                  !cgpaScores &&
                  !weightedCgpaScores && (
                    <p className="text-muted-foreground">
                      No test score information available
                    </p>
                  )}
              </TabsContent>

              <TabsContent value="deadlines" className="space-y-4">
                {safeGet(() => university.academics?.deadline, null) !==
                  null ? (
                  <div className="space-y-4">
                    <h3 className="font-medium flex items-center gap-2">
                      <Calendar className="h-4 w-4 text-red-500" />
                      Application Deadlines
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {university.academics?.deadline?.early_action && (
                        <div className="border p-4 rounded-lg">
                          <p className="text-sm text-muted-foreground">
                            Early Action
                          </p>
                          <p className="text-lg font-semibold">
                            {university.academics?.deadline?.early_action}
                          </p>
                        </div>
                      )}
                      {university.academics?.deadline?.regular && (
                        <div className="border p-4 rounded-lg">
                          <p className="text-sm text-muted-foreground">
                            Regular Decision
                          </p>
                          <p className="text-lg font-semibold">
                            {university.academics?.deadline?.regular}
                          </p>
                        </div>
                      )}
                      {university.academics?.deadline?.transfer && (
                        <div className="border p-4 rounded-lg">
                          <p className="text-sm text-muted-foreground">
                            Transfer
                          </p>
                          <p className="text-lg font-semibold">
                            {university.academics?.deadline?.transfer}
                          </p>
                        </div>
                      )}
                    </div>

                    <h3 className="font-medium mt-6 flex items-center gap-2">
                      <ExternalLink className="h-4 w-4 text-blue-500" />
                      Application Methods
                    </h3>
                    <div className="space-y-2">
                      {commonAppUrl
                        && (
                          <div className="flex justify-between items-center border p-3 rounded-lg">
                            <span className="font-medium">
                              Common Application
                            </span>
                            <Link
                              href={commonAppUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-blue-600 hover:underline flex items-center gap-1"
                            >
                              <Button size="sm" variant="outline">
                                Apply <ExternalLink className="h-3 w-3 ml-1" />
                              </Button>
                            </Link>
                          </div>
                        )}
                      {institutionUrl && (
                        <div className="flex justify-between items-center border p-3 rounded-lg">
                          <span className="font-medium">
                            Institutional Application
                          </span>
                          <Link
                            href={institutionUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-600 hover:underline flex items-center gap-1"
                          >
                            <Button size="sm" variant="outline">
                              Apply <ExternalLink className="h-3 w-3 ml-1" />
                            </Button>
                          </Link>
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <p className="text-muted-foreground">
                    No deadline information available
                  </p>
                )}
              </TabsContent>
            </Tabs>
          </CollapsibleContent>
        </Collapsible>

        {/* Financial Information */}
        {/* <Collapsible
          open={financialOpen}
          onOpenChange={setFinancialOpen}
          className="border rounded-lg shadow-sm hover:shadow-md transition-shadow duration-200"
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
          <CollapsibleContent className="p-4 border-t bg-white">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <h3 className="font-medium">Tuition & Costs</h3>
                <div className="space-y-4">
                  <div className="bg-gradient-to-r from-green-50 to-green-100 dark:from-green-950 dark:to-green-900 p-4 rounded-lg shadow-sm">
                    <p className="text-sm text-muted-foreground">
                      In-State Tuition
                    </p>
                    <p className="text-xl font-semibold">
                      {formatCurrency(inStateTuition)}
                    </p>
                    <div className="mt-2 h-1 bg-green-200 dark:bg-green-800 rounded-full overflow-hidden">
                      <div className="h-full bg-green-500 dark:bg-green-400 w-full"></div>
                    </div>
                  </div>

                  <div className="bg-gradient-to-r from-blue-50 to-blue-100 dark:from-blue-950 dark:to-blue-900 p-4 rounded-lg shadow-sm">
                    <p className="text-sm text-muted-foreground">
                      Out-of-State Tuition
                    </p>
                    <p className="text-xl font-semibold">
                      {formatCurrency(outStateTuition)}
                    </p>
                    <div className="mt-2 h-1 bg-blue-200 dark:bg-blue-800 rounded-full overflow-hidden">
                      <div className="h-full bg-blue-500 dark:bg-blue-400 w-full"></div>
                    </div>
                  </div>
                </div>

                <div className="mt-6">
                  <h3 className="font-medium mb-3">Cost Comparison</h3>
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
                    <div className="overflow-hidden h-2 mb-4 text-xs flex rounded bg-gray-200 mt-1">
                      {inStateTuition && outStateTuition && (
                        <>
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
        {university.programs && university.programs.length > 0 && (
          <Collapsible
            open={programsOpen}
            onOpenChange={setProgramsOpen}
            className="border rounded-lg shadow-sm hover:shadow-md transition-shadow duration-200"
          >
            <CollapsibleTrigger className="flex items-center justify-between w-full p-4 hover:bg-muted/50">
              <div className="flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-indigo-500" />
                <span className="font-medium text-lg">Academic Programs</span>
              </div>
              <ChevronDown
                className={`w-5 h-5 transition-transform duration-200 ${programsOpen ? "transform rotate-180" : ""
                  }`}
              />
            </CollapsibleTrigger>
            <CollapsibleContent className="p-4 border-t bg-white">
              <div className="space-y-4">
                {university.programs.map((program, index) => (
                  <div
                    key={index}
                    className="border rounded-lg p-4 hover:bg-muted/10 transition-colors"
                  >
                    <div className="flex justify-between items-start">
                      <div>
                        <h3 className="font-medium">{program.title}</h3>
                        <p className="text-sm text-muted-foreground">
                          • {program.duration}
                        </p>
                      </div>
                      {
                        program.credits && program.credits !== null && (
                          <Badge variant="outline">{program.credits} Credits</Badge>
                        )
                      }
                    </div>
                    {
                      // inStateCostPerCredit && outOfStateCostPerCredit && program.credits && inStateCostPerCredit !== null && outOfStateCostPerCredit !== null && program.credits !== null &&
                      // (inStateCostPerCredit > 0 ||
                      //   outOfStateCostPerCredit > 0) && (
                        <div className="mt-2 pt-2 border-t grid grid-cols-2 gap-2">
                          <div>
                            <p className="text-xs text-muted-foreground">
                              In-State Tuition
                            </p>
                            <p className="font-medium">
                              {calculateTuition(
                                program.level,
                                program.credits,
                                overridePricingData,
                                inStateCostPerCredit,
                                outOfStateCostPerCredit,
                                "in"
                              )}
                            </p>
                          </div>
                          <div>
                            <p className="text-xs text-muted-foreground">
                              Out-of-State Tuition
                            </p>
                            <p className="font-medium">
                              {calculateTuition(
                                program.level,
                                program.credits,
                                  overridePricingData,
                                  inStateCostPerCredit,
                                  outOfStateCostPerCredit,
                                  "out"
                                )}
                            </p>
                          </div>
                        </div>
                      // )
                      }
                  </div>
                ))}
              </div>
            </CollapsibleContent>
          </Collapsible>
        )}

        {/* Athletics */}
        {university.athletics && university.athletics.length > 0 && (
          <Collapsible
            open={athleticsOpen}
            onOpenChange={setAthleticsOpen}
            className="border rounded-lg shadow-sm hover:shadow-md transition-shadow duration-200"
          >
            <CollapsibleTrigger className="flex items-center justify-between w-full p-4 hover:bg-muted/50">
              <div className="flex items-center gap-2">
                <Trophy className="w-5 h-5 text-amber-500" />
                <span className="font-medium text-lg">Athletics</span>
              </div>
              <ChevronDown
                className={`w-5 h-5 transition-transform duration-200 ${athleticsOpen ? "transform rotate-180" : ""
                  }`}
              />
            </CollapsibleTrigger>
            <CollapsibleContent className="p-4 border-t bg-white">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {university.athletics.map((sport, index) => (
                  <div
                    key={index}
                    className="border rounded-lg p-3 flex justify-between items-center"
                  >
                    <div>
                      <h3 className="font-medium">{sport.title}</h3>
                      <p className="text-sm text-muted-foreground">
                        {sport.division}
                      </p>
                    </div>
                    <Badge
                      variant={sport.div_num === 1 ? "default" : "secondary"}
                    >
                      Division {sport.div_num}
                    </Badge>
                  </div>
                ))}
              </div>
            </CollapsibleContent>
          </Collapsible>
        )}

        {/* Extracurriculars */}
        {university.extracurriculars &&
          university.extracurriculars.length > 0 && (
            <Collapsible className="border rounded-lg shadow-sm hover:shadow-md transition-shadow duration-200">
              <CollapsibleTrigger className="flex items-center justify-between w-full p-4 hover:bg-muted/50">
                <div className="flex items-center gap-2">
                  <Users className="w-5 h-5 text-blue-500" />
                  <span className="font-medium text-lg">
                    Extracurricular Activities
                  </span>
                </div>
                <ChevronDown className="w-5 h-5 transition-transform duration-200" />
              </CollapsibleTrigger>
              <CollapsibleContent className="p-4 border-t bg-white">
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  {university.extracurriculars.map((activity, index) => (
                    <div key={index} className="border rounded-lg p-3">
                      <h3 className="font-medium">{activity.title}</h3>
                      <p className="text-sm text-muted-foreground">
                        {activity.type}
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