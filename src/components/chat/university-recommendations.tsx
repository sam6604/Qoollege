"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  MapPin,
  Users,
  DollarSign,
  GraduationCap,
  ChevronRight,
  ExternalLink,
} from "lucide-react";
import Link from "next/link";

interface UniversityRecommendation {
  id?: string;
  slug?: string;
  recommendation_id?: string;
  name: string;
  location?: string;
  website?: string;
  classification: string;
  reasons: string[];
  suggestions?: string[];
  admissionRate?: number;
  graduationRate?: number;
  tuitionInState?: number;
  tuitionOutState?: number;
  gpaMin?: number;
  gpaAvg?: number;
  satMin?: number;
  satAvg?: number;
  actMin?: number;
  actAvg?: number;
  matchData?: {
    majorMatch?: boolean;
    locationMatch?: boolean;
    athleticsMatch?: boolean;
    campusSettingMatch?: boolean;
    extracurricularMatch?: boolean;
    campusSizeMatch?: boolean;
    schoolTypeMatch?: boolean;
    gpaRequirementMet?: boolean;
    satRequirementMet?: boolean;
    actRequirementMet?: boolean;
    courseRigorMatch?: boolean;
  };
  schoolSize?: number;
  campusSetting?: string;
  academicScore?: number;
  universityScore?: number;
  preferencesScore?: number;
  activitiesScore?: number;
  athletics?: string[];
  extracurriculars?: string[];
  userScore?: number;
  applicationMethods?: {
    common_app_url?: string | null;
    institution_url?: string;
  };
  deadlines?: {
    early_action?: string | null;
    regular?: string | null;
    transfer?: string | null;
  };
  ownership?: string;
  // Legacy fields for backward compatibility
  tuition?: number;
  programs?: string[];
  matchScore?: number;
}

interface UniversityRecommendationsProps {
  recommendations: UniversityRecommendation[];
  profileSummary?: {
    name?: string;
    interests?: string[];
  } | null;
}

const formatWebsiteUrl = (url?: string) => {
  if (!url) return "";
  // If URL doesn't start with http:// or https://, add https://
  if (!url.startsWith("http://") && !url.startsWith("https://")) {
    return `https://${url}`;
  }
  return url;
};

const formatTuition = (
  tuitionInState?: number,
  tuitionOutState?: number,
  legacy?: number
) => {
  const tuition = tuitionInState || legacy;
  if (!tuition) return "Not available";

  const formatted = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(tuition);

  if (tuitionOutState && tuitionInState) {
    const outStateFormatted = new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }).format(tuitionOutState);
    return `${formatted} (in-state) / ${outStateFormatted} (out-of-state)`;
  }

  return formatted;
};

const formatAdmissionRate = (rate?: number) => {
  if (!rate) return "Not available";
  if (rate >= 1) return "Open admission";
  return `${Math.round(rate * 100)}%`;
};

const formatGraduationRate = (rate?: number) => {
  if (!rate) return "Not available";
  return `${Math.round(rate * 100)}%`;
};

const formatGPA = (gpaMin?: number, gpaAvg?: number) => {
  if (gpaMin && gpaAvg) {
    return `${gpaMin.toFixed(1)} (min) / ${gpaAvg.toFixed(1)} (avg)`;
  } else if (gpaMin) {
    return `${gpaMin.toFixed(1)} (min)`;
  } else if (gpaAvg) {
    return `${gpaAvg.toFixed(1)} (avg)`;
  }
  return "Not specified";
};

const formatTestScores = (type: "SAT" | "ACT", min?: number, avg?: number) => {
  if (min && avg) {
    return `${min} (min) / ${avg} (avg)`;
  } else if (min) {
    return `${min} (min)`;
  } else if (avg) {
    return `${avg} (avg)`;
  }
  return "Test optional";
};

const formatSchoolSize = (size?: number) => {
  if (!size) return "Not available";
  if (size >= 1000) {
    return `${(size / 1000).toFixed(1)}k students`;
  }
  return `${size} students`;
};

const getMatchIndicatorColor = (isMatch?: boolean) => {
  if (isMatch === true) {
    return "text-green-600 bg-green-50 border-green-200";
  } else if (isMatch === false) {
    return "text-red-600 bg-red-50 border-red-200";
  }
  return "text-gray-500 bg-gray-50 border-gray-200";
};

const getMatchIcon = (isMatch?: boolean) => {
  if (isMatch === true) return "✓";
  if (isMatch === false) return "✗";
  return "—";
};

const getClassificationColor = (classification: string) => {
  switch (classification.toLowerCase()) {
    case "safe":
    case "safety":
      return "bg-green-100 text-green-800 border-green-200 dark:bg-green-900/20 dark:text-green-400 dark:border-green-800";
    case "target":
      return "bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-900/20 dark:text-blue-400 dark:border-blue-800";
    case "reach":
      return "bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-900/20 dark:text-orange-400 dark:border-orange-800";
    case "dream":
      return "bg-purple-100 text-purple-800 border-purple-200 dark:bg-purple-900/20 dark:text-purple-400 dark:border-purple-800";
    default:
      return "bg-muted text-muted-foreground border-border";
  }
};

export default function UniversityRecommendations({
  recommendations,
  profileSummary,
}: UniversityRecommendationsProps) {
  return (
    <div className="space-y-4 my-4 max-w-full overflow-hidden">
      <div className="flex items-center gap-2 mb-3">
        <GraduationCap className="w-5 h-5 text-primary" />
        <h3 className="font-semibold text-foreground">
          Personalized University Recommendations
        </h3>
        {profileSummary?.name && (
          <Badge variant="outline" className="text-xs">
            For {profileSummary.name}
          </Badge>
        )}
      </div>

      <div className="grid gap-4">
        {recommendations.map((university, index) => (
          <Card
            key={university.id || university.recommendation_id || index}
            className="hover:shadow-lg hover:shadow-primary/10 transition-all duration-200 border border-border hover:border-primary/50 overflow-hidden"
          >
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <CardTitle className="text-base font-semibold text-foreground truncate">
                      {university.name}
                    </CardTitle>
                    {university.website && (
                      <a
                        href={formatWebsiteUrl(university.website)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary hover:text-primary/80 transition-colors shrink-0"
                        title="Visit university website"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    )}
                  </div>
                  <div className="flex items-center gap-3 text-xs text-muted-foreground mb-2">
                    {university.location && (
                      <div className="flex items-center gap-1">
                        <MapPin className="w-3 h-3 shrink-0" />
                        <span className="truncate">{university.location}</span>
                      </div>
                    )}
                    {university.campusSetting && (
                      <Badge variant="outline" className="text-xs px-2 py-0">
                        {university.campusSetting}
                      </Badge>
                    )}
                    {university.ownership && (
                      <Badge variant="secondary" className="text-xs px-2 py-0">
                        {university.ownership}
                      </Badge>
                    )}
                  </div>
                </div>

                <Badge
                  className={`${getClassificationColor(university.classification)} shrink-0`}
                >
                  {university.classification}
                </Badge>
              </div>
            </CardHeader>

            <CardContent className="pt-0 space-y-4">
              {/* Academic Statistics */}
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Users className="w-3 h-3 text-muted-foreground" />
                    <span className="text-muted-foreground font-medium">
                      Admission:
                    </span>
                  </div>
                  <p className="text-foreground pl-5">
                    {formatAdmissionRate(university.admissionRate)}
                  </p>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <GraduationCap className="w-3 h-3 text-muted-foreground" />
                    <span className="text-muted-foreground font-medium">
                      Graduation:
                    </span>
                  </div>
                  <p className="text-foreground pl-5">
                    {formatGraduationRate(university.graduationRate)}
                  </p>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <DollarSign className="w-3 h-3 text-muted-foreground" />
                    <span className="text-muted-foreground font-medium">
                      Cost/Credit:
                    </span>
                  </div>
                  <p className="text-foreground pl-5 wrap-break-word">
                    {formatTuition(
                      university.tuitionInState,
                      university.tuitionOutState,
                      university.tuition
                    )}
                  </p>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Users className="w-3 h-3 text-muted-foreground" />
                    <span className="text-muted-foreground font-medium">
                      Size:
                    </span>
                  </div>
                  <p className="text-foreground pl-5">
                    {formatSchoolSize(university.schoolSize)}
                  </p>
                </div>
              </div>

              {/* Academic Requirements */}
              {(university.gpaMin ||
                university.gpaAvg ||
                university.satMin ||
                university.satAvg ||
                university.actMin ||
                university.actAvg) && (
                <div className="bg-muted/30 rounded-lg p-3">
                  <p className="text-xs font-medium text-foreground mb-2">
                    Academic Requirements
                  </p>
                  <div className="grid grid-cols-1 gap-2 text-xs">
                    {(university.gpaMin || university.gpaAvg) && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">GPA:</span>
                        <span className="text-foreground">
                          {formatGPA(university.gpaMin, university.gpaAvg)}
                        </span>
                      </div>
                    )}
                    {(university.satMin || university.satAvg) && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">SAT:</span>
                        <span className="text-foreground">
                          {formatTestScores(
                            "SAT",
                            university.satMin,
                            university.satAvg
                          )}
                        </span>
                      </div>
                    )}
                    {(university.actMin || university.actAvg) && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">ACT:</span>
                        <span className="text-foreground">
                          {formatTestScores(
                            "ACT",
                            university.actMin,
                            university.actAvg
                          )}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Match Indicators */}
              {university.matchData && (
                <div className="bg-muted/30 rounded-lg p-3">
                  <p className="text-xs font-medium text-foreground mb-2">
                    Profile Match
                  </p>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div
                      className={`flex items-center justify-between px-2 py-1 rounded border ${getMatchIndicatorColor(university.matchData.locationMatch)}`}
                    >
                      <span>Location</span>
                      <span>
                        {getMatchIcon(university.matchData.locationMatch)}
                      </span>
                    </div>
                    <div
                      className={`flex items-center justify-between px-2 py-1 rounded border ${getMatchIndicatorColor(university.matchData.majorMatch)}`}
                    >
                      <span>Major</span>
                      <span>
                        {getMatchIcon(university.matchData.majorMatch)}
                      </span>
                    </div>
                    <div
                      className={`flex items-center justify-between px-2 py-1 rounded border ${getMatchIndicatorColor(university.matchData.athleticsMatch)}`}
                    >
                      <span>Athletics</span>
                      <span>
                        {getMatchIcon(university.matchData.athleticsMatch)}
                      </span>
                    </div>
                    <div
                      className={`flex items-center justify-between px-2 py-1 rounded border ${getMatchIndicatorColor(university.matchData.campusSettingMatch)}`}
                    >
                      <span>Campus</span>
                      <span>
                        {getMatchIcon(university.matchData.campusSettingMatch)}
                      </span>
                    </div>
                  </div>

                  <div className="mt-2 pt-2 border-t border-border/50">
                    <p className="text-xs font-medium text-muted-foreground mb-1">
                      Requirements Met
                    </p>
                    <div className="flex flex-wrap gap-1">
                      <div
                        className={`px-2 py-0.5 rounded text-xs ${getMatchIndicatorColor(university.matchData.gpaRequirementMet)}`}
                      >
                        GPA{" "}
                        {getMatchIcon(university.matchData.gpaRequirementMet)}
                      </div>
                      <div
                        className={`px-2 py-0.5 rounded text-xs ${getMatchIndicatorColor(university.matchData.satRequirementMet)}`}
                      >
                        SAT{" "}
                        {getMatchIcon(university.matchData.satRequirementMet)}
                      </div>
                      <div
                        className={`px-2 py-0.5 rounded text-xs ${getMatchIndicatorColor(university.matchData.actRequirementMet)}`}
                      >
                        ACT{" "}
                        {getMatchIcon(university.matchData.actRequirementMet)}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Why it's a match */}
              {university.reasons && university.reasons.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-foreground mb-2">
                    Why it's a great match:
                  </p>
                  <ul className="text-xs text-muted-foreground space-y-1">
                    {university.reasons.slice(0, 2).map((reason, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="text-primary mt-0.5 shrink-0">•</span>
                        <span className="wrap-break-word">{reason}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Suggestions */}
              {university.suggestions && university.suggestions.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-foreground mb-2">
                    Suggestions for you:
                  </p>
                  <ul className="text-xs text-muted-foreground space-y-1">
                    {university.suggestions
                      .slice(0, 2)
                      .map((suggestion, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="text-amber-600 mt-0.5 shrink-0">
                            💡
                          </span>
                          <span className="wrap-break-word">{suggestion}</span>
                        </li>
                      ))}
                  </ul>
                </div>
              )}

              {/* Legacy programs support */}
              {university.programs && university.programs.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-foreground mb-1">
                    Suggested Areas:
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {university.programs.slice(0, 3).map((program, idx) => (
                      <Badge
                        key={idx}
                        variant="secondary"
                        className="text-xs py-0 px-2 h-5"
                      >
                        {program}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex flex-col gap-2">
                <Button
                  asChild
                  variant="default"
                  size="sm"
                  className="w-full h-8"
                >
                  <Link
                    href={`/universities/${
                      university.slug ||
                      university.id ||
                      encodeURIComponent(
                        university.name.toLowerCase().replace(/\s+/g, "-")
                      )
                    }`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    View Details
                    <ChevronRight className="w-3 h-3 ml-1" />
                  </Link>
                </Button>

                {university.website && (
                  <Button
                    asChild
                    variant="outline"
                    size="sm"
                    className="w-full h-8"
                  >
                    <a
                      href={formatWebsiteUrl(university.website)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Visit Website
                      <ExternalLink className="w-3 h-3 ml-1" />
                    </a>
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {profileSummary?.interests && profileSummary.interests.length > 0 && (
        <div className="mt-4 p-3 bg-primary/5 rounded-lg border border-primary/20">
          <p className="text-sm text-primary wrap-break-word">
            <span className="font-medium">Based on your interests:</span>{" "}
            {profileSummary.interests.join(", ")}
          </p>
        </div>
      )}
    </div>
  );
}
