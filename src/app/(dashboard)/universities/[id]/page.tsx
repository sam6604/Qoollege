"use client";

import { useState, useEffect } from "react";
import {
  Building2,
  MapPin,
  ChevronDown,
  Phone,
  Mail,
  GraduationCap,
  DollarSign,
  Award,
  Users,
  Briefcase,
  ExternalLink,
  ChevronLeft,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import type { University } from "@/types/university";
import { useParams } from "next/navigation";
import Link from "next/link";

export default function UniversityProfile() {
  const [university, setUniversity] = useState<University | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const params = useParams();
  const universityId = params?.id as string;
  const [contactInfoOpen, setContactInfoOpen] = useState(true);
  const [admissionsOpen, setAdmissionsOpen] = useState(true);
  const [financialOpen, setFinancialOpen] = useState(true);
  const [academicOpen, setAcademicOpen] = useState(true);

  useEffect(() => {
    if (!universityId) {
      setError("University ID not found");
      setLoading(false);
      return;
    }

    async function fetchUniversity() {
      try {
        const response = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/api/v1/universities/${universityId}`
        );

        if (!response.ok) {
          throw new Error(
            `Failed to fetch university data. Status: ${response.status}`
          );
        }

        const data: University = await response.json();
        setUniversity(data);
      } catch (err) {
        console.error("Error fetching university data:", err);
        setError("Failed to load university data. Please try again.");
      } finally {
        setLoading(false);
      }
    }

    fetchUniversity();
  }, [universityId]);

  // Helper function to format currency
  const formatCurrency = (amount: number | undefined) => {
    if (amount === undefined || amount === null) return "Not available";
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }).format(amount);
  };

  // Helper function to format percentage
  const formatPercentage = (value: number | undefined) => {
    if (value === undefined || value === null) return "Not available";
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

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto p-4 md:p-6 lg:p-8 space-y-8">
        <Button
          variant="ghost"
          size="sm"
          className="mb-4 flex items-center gap-1 hover:bg-muted/50"
          onClick={() => window.history.back()}
        >
          <ChevronLeft className="h-4 w-4" />
          Back
        </Button>
        <Skeleton className="w-full h-[300px] rounded-2xl" />
        <div className="space-y-4">
          <Skeleton className="h-10 w-3/4" />
          <Skeleton className="h-4 w-1/4" />
          <Skeleton className="h-24 w-full" />
        </div>
        <Skeleton className="h-64 w-full rounded-lg" />
      </div>
    );
  }

  if (error || !university) {
    return (
      <div className="max-w-7xl mx-auto p-4 md:p-6 lg:p-8">
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
          <p className="font-medium">Error</p>
          <p>{error || "University not found"}</p>
          <Button
            variant="outline"
            className="mt-4"
            onClick={() => window.history.back()}
          >
            Go Back
          </Button>
        </div>
      </div>
    );
  }

  const descriptionString = Array.isArray(university.description)
    ? university.description.join(" ")
    : university.description;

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
        <img
          src={
            university.universityMedia.dashboardPhoto ||
            "/placeholder.svg?height=400&width=800" ||
            "/placeholder.svg"
          }
          alt={`${university.universityName} campus`}
          className="w-full h-[200px] md:h-[300px] lg:h-[400px] object-cover"
        />

        {/* University Logo */}
        <div className="absolute bottom-4 left-4 bg-white rounded-lg p-4 w-24 h-24 md:w-32 md:h-32 opacity-90">
          <img
            src={
              university.universityMedia.logo ||
              "/placeholder.svg?height=100&width=100" ||
              "/placeholder.svg"
            }
            alt={`${university.universityName} logo`}
            className="w-full h-full object-contain"
          />
        </div>

        {/* Status Badges */}
        <div className="absolute bottom-4 right-4 flex flex-wrap gap-2">
          {university.academicData.typeOfSchool && (
            <div className="bg-white/90 backdrop-blur rounded-lg px-3 py-1.5 text-sm flex items-center gap-2">
              <Building2 className="w-4 h-4" />
              {university.academicData.typeOfSchool}
            </div>
          )}
          {university.diversityCulture.specialDesignations &&
            university.diversityCulture.specialDesignations.length > 0 && (
              <div className="bg-white/90 backdrop-blur rounded-lg px-3 py-1.5 text-sm flex items-center gap-2">
                {university.diversityCulture.specialDesignations[0]}
              </div>
            )}
        </div>
      </div>

      {/* University Info */}
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl lg:text-4xl font-bold mb-2">
              {university.universityName}
            </h1>
            <div className="flex items-center text-muted-foreground">
              <MapPin className="w-4 h-4 mr-2" />
              {safeGet(
                () => university.location.address,
                "Location not available"
              )}
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            {university.officialWebsite && (
              <Link
                href={university.officialWebsite}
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
        {descriptionString && (
          <p className="text-muted-foreground">{descriptionString}</p>
        )}

        {/* Quick Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 my-6">
          <div className="bg-muted/30 p-4 rounded-lg">
            <p className="text-sm text-muted-foreground">Acceptance Rate</p>
            <p className="text-xl font-semibold">
              {formatPercentage(
                safeGet(() => university.admissions.acceptanceRate, undefined)
              )}
            </p>
          </div>
          <div className="bg-muted/30 p-4 rounded-lg">
            <p className="text-sm text-muted-foreground">Graduation Rate</p>
            <p className="text-xl font-semibold">
              {formatPercentage(
                safeGet(() => university.academicData.graduationRate, undefined)
              )}
            </p>
          </div>
          <div className="bg-muted/30 p-4 rounded-lg">
            <p className="text-sm text-muted-foreground">Student Population</p>
            <p className="text-xl font-semibold">
              {safeGet(
                () => university.location.studentPopulation,
                0
              ).toLocaleString()}
            </p>
          </div>
          <div className="bg-muted/30 p-4 rounded-lg">
            <p className="text-sm text-muted-foreground">In-State Tuition</p>
            <p className="text-xl font-semibold">
              {formatCurrency(
                safeGet(
                  () => university.financialData.inStateTuition,
                  undefined
                )
              )}
            </p>
          </div>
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
              className={`w-5 h-5 transition-transform duration-200 ${
                contactInfoOpen ? "transform rotate-180" : ""
              }`}
            />
          </CollapsibleTrigger>
          <CollapsibleContent className="p-4 border-t bg-white">
            <div className="space-y-4">
              {safeGet(() => university.contactInformation.phone, "") && (
                <div className="flex items-center space-x-3">
                  <p className="text-muted-foreground w-32">Phone Number:</p>
                  <Phone className="w-5 h-5 text-blue-500" />
                  <a
                    href={`tel:${university.contactInformation.phone}`}
                    className="text-blue-600 hover:underline"
                  >
                    {university.contactInformation.phone}
                  </a>
                </div>
              )}

              {safeGet(() => university.contactInformation.email, "") && (
                <div className="flex items-center space-x-3">
                  <p className="text-muted-foreground w-32">Email:</p>
                  <Mail className="w-5 h-5 text-green-500" />
                  <a
                    href={`mailto:${university.contactInformation.email}`}
                    className="text-blue-600 hover:underline"
                  >
                    {university.contactInformation.email}
                  </a>
                </div>
              )}

              {safeGet(() => university.contactInformation.address, "") && (
                <div className="flex items-start space-x-3">
                  <p className="text-muted-foreground w-32">Address:</p>
                  <MapPin className="w-5 h-5 text-red-500 mt-1" />
                  <address className="not-italic">
                    {university.contactInformation.address}
                  </address>
                </div>
              )}

              {!university.contactInformation.phone &&
                !university.contactInformation.email &&
                !university.contactInformation.address && (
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
              className={`w-5 h-5 transition-transform duration-200 ${
                admissionsOpen ? "transform rotate-180" : ""
              }`}
            />
          </CollapsibleTrigger>
          <CollapsibleContent className="p-4 border-t bg-white">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <h3 className="font-medium">Admission Statistics</h3>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">
                      Acceptance Rate
                    </span>
                    <span className="font-medium">
                      {formatPercentage(
                        safeGet(
                          () => university.admissions.acceptanceRate,
                          undefined
                        )
                      )}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">SAT Range</span>
                    <span className="font-medium">
                      {safeGet(
                        () => university.admissions.satRange,
                        "Not available"
                      )}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">ACT Range</span>
                    <span className="font-medium">
                      {safeGet(
                        () => university.admissions.actRange,
                        "Not available"
                      )}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Average GPA</span>
                    <span className="font-medium">
                      {safeGet(
                        () => university.admissions.avgGPA,
                        undefined
                      ) !== undefined
                        ? university.admissions.avgGPA.toFixed(1)
                        : "Not available"}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Test Optional</span>
                    <span className="font-medium">
                      {safeGet(
                        () => university.admissions.testOptional,
                        undefined
                      ) !== undefined
                        ? university.admissions.testOptional
                          ? "Yes"
                          : "No"
                        : "Not available"}
                    </span>
                  </div>
                </div>
              </div>

              <div>
                <h3 className="font-medium mb-4">Major Offerings</h3>
                {safeGet(() => university.admissions.majorOfferings, [])
                  .length > 0 ? (
                  <div className="border rounded-lg divide-y max-h-60 overflow-y-auto">
                    {university.admissions.majorOfferings.map(
                      (major, index) => (
                        <div key={index} className="p-3">
                          <h4 className="font-medium">{major}</h4>
                        </div>
                      )
                    )}
                  </div>
                ) : (
                  <p className="text-muted-foreground">
                    No major offerings data available
                  </p>
                )}
              </div>
            </div>
          </CollapsibleContent>
        </Collapsible>

        {/* Financial Information */}
        <Collapsible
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
              className={`w-5 h-5 transition-transform duration-200 ${
                financialOpen ? "transform rotate-180" : ""
              }`}
            />
          </CollapsibleTrigger>
          <CollapsibleContent className="p-4 border-t bg-white">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <h3 className="font-medium">Tuition & Costs</h3>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">
                      In-State Tuition
                    </span>
                    <span className="font-medium">
                      {formatCurrency(
                        safeGet(
                          () => university.financialData.inStateTuition,
                          undefined
                        )
                      )}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">
                      Out-of-State Tuition
                    </span>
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
                    <span className="text-muted-foreground">
                      Average Financial Aid
                    </span>
                    <span className="font-medium">
                      {formatCurrency(
                        safeGet(
                          () => university.financialData.avgFinancialAid,
                          undefined
                        )
                      )}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">
                      On-Campus Living
                    </span>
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
                    <span className="text-muted-foreground">
                      Off-Campus Living
                    </span>
                    <span className="font-medium">
                      {formatCurrency(
                        safeGet(
                          () =>
                            university.financialData.costOfLiving?.offCampus,
                          undefined
                        )
                      )}
                    </span>
                  </div>
                </div>
              </div>

              <div>
                <h3 className="font-medium mb-4">Notable Scholarships</h3>
                {safeGet(() => university.financialData.notableScholarships, [])
                  .length > 0 ? (
                  <div className="space-y-2">
                    {university.financialData.notableScholarships.map(
                      (scholarship, index) => (
                        <div key={index} className="p-2 border rounded-md">
                          <p>{scholarship}</p>
                        </div>
                      )
                    )}
                  </div>
                ) : (
                  <p className="text-muted-foreground">
                    No scholarship information available
                  </p>
                )}
              </div>
            </div>
          </CollapsibleContent>
        </Collapsible>

        {/* Academic & Campus Life */}
        <Collapsible
          open={academicOpen}
          onOpenChange={setAcademicOpen}
          className="border rounded-lg shadow-sm hover:shadow-md transition-shadow duration-200"
        >
          <CollapsibleTrigger className="flex items-center justify-between w-full p-4 hover:bg-muted/50">
            <div className="flex items-center gap-2">
              <Award className="w-5 h-5 text-amber-500" />
              <span className="font-medium text-lg">
                Academic & Campus Life
              </span>
            </div>
            <ChevronDown
              className={`w-5 h-5 transition-transform duration-200 ${
                academicOpen ? "transform rotate-180" : ""
              }`}
            />
          </CollapsibleTrigger>
          <CollapsibleContent className="p-4 border-t bg-white">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <Users className="w-5 h-5 text-blue-500" />
                  <h3 className="font-medium">Student Demographics</h3>
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">
                      Student Population
                    </span>
                    <span className="font-medium">
                      {safeGet(
                        () => university.location.studentPopulation,
                        0
                      ).toLocaleString()}
                    </span>
                  </div>

                  <div className="flex justify-between">
                    <span className="text-muted-foreground">
                      International Students
                    </span>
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

                  {safeGet(
                    () =>
                      Object.entries(
                        university.diversityCulture.demographics.gender
                      ).length,
                    0
                  ) > 0 && (
                    <div>
                      <span className="text-muted-foreground block mb-2">
                        Gender Distribution
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {Object.entries(
                          university.diversityCulture.demographics.gender
                        ).map(([gender, percentage]) => (
                          <Badge key={gender} variant="outline">
                            {gender}: {formatPercentage(percentage)}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="pt-4">
                  <div className="flex items-center gap-2">
                    <Briefcase className="w-5 h-5 text-purple-500" />
                    <h3 className="font-medium">Career Outcomes</h3>
                  </div>

                  <div className="space-y-2 mt-2">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">
                        Job Placement Rate
                      </span>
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
                      () => university.careerOutcomes.internshipOpportunities,
                      ""
                    ) && (
                      <div>
                        <span className="text-muted-foreground block">
                          Internship Opportunities
                        </span>
                        <p className="mt-1">
                          {university.careerOutcomes.internshipOpportunities}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <h3 className="font-medium">Campus Information</h3>

                <div className="space-y-2">
                  {safeGet(() => university.location.urbanRural, "") && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">
                        Location Type
                      </span>
                      <span className="font-medium capitalize">
                        {university.location.urbanRural}
                      </span>
                    </div>
                  )}

                  {safeGet(() => university.location.localAmenities, [])
                    .length > 0 && (
                    <div>
                      <span className="text-muted-foreground block mb-2">
                        Local Amenities
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {university.location.localAmenities.map(
                          (amenity, index) => (
                            <Badge key={index} variant="outline">
                              {amenity}
                            </Badge>
                          )
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <div className="pt-4">
                  <h3 className="font-medium mb-2">Athletics</h3>

                  {safeGet(
                    () => university.extracurricularAthletics.ncaaDivision,
                    ""
                  ) && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">
                        NCAA Division
                      </span>
                      <span className="font-medium">
                        {university.extracurricularAthletics.ncaaDivision}
                      </span>
                    </div>
                  )}

                  {safeGet(
                    () =>
                      university.extracurricularAthletics.sportsClubPrograms,
                    []
                  ).length > 0 && (
                    <div className="mt-2">
                      <span className="text-muted-foreground block mb-2">
                        Sports Programs
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {university.extracurricularAthletics.sportsClubPrograms.map(
                          (sport, index) => (
                            <Badge key={index} variant="outline">
                              {sport}
                            </Badge>
                          )
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </CollapsibleContent>
        </Collapsible>
      </div>
    </div>
  );
}
