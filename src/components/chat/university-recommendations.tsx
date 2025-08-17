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
  name: string;
  location?: string;
  website?: string;
  classification: string;
  reasons: string[];
  admissionRate?: number;
  tuition?: number; // Cost per credit hour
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

const getClassificationColor = (classification: string) => {
  switch (classification.toLowerCase()) {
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

const formatTuition = (tuition?: number) => {
  if (!tuition) return "Not available";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(tuition);
};

const formatAdmissionRate = (rate?: number) => {
  if (!rate) return "Not available";
  return `${Math.round(rate * 100)}%`;
};

const formatWebsiteUrl = (url?: string) => {
  if (!url) return "";
  // If URL doesn't start with http:// or https://, add https://
  if (!url.startsWith("http://") && !url.startsWith("https://")) {
    return `https://${url}`;
  }
  return url;
};

export default function UniversityRecommendations({
  recommendations,
  profileSummary,
}: UniversityRecommendationsProps) {
  return (
    <div className="space-y-4 my-4">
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

      <div className="grid gap-3">
        {recommendations.map((university, index) => (
          <Card
            key={index}
            className="hover:shadow-lg hover:shadow-primary/10 transition-all duration-200 border border-border hover:border-primary/50 hover:scale-[1.01]"
          >
            <CardHeader className="pb-2">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <CardTitle className="text-base font-semibold text-foreground">
                      {university.name}
                    </CardTitle>
                    {university.website && (
                      <a
                        href={formatWebsiteUrl(university.website)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary hover:text-primary/80 transition-colors"
                        title="Visit university website"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    )}
                  </div>
                  <div className="flex items-center gap-3 text-xs text-muted-foreground mb-1">
                    {university.location && (
                      <div className="flex items-center gap-1">
                        <MapPin className="w-3 h-3" />
                        <span>{university.location}</span>
                      </div>
                    )}
                    {/* {university.matchScore && (
                      <div className="flex items-center gap-1">
                        <span className="font-medium text-primary">
                          {Math.round(university.matchScore)}% match
                        </span>
                      </div>
                    )} */}
                  </div>
                </div>

                <Badge
                  className={getClassificationColor(university.classification)}
                >
                  {university.classification}
                </Badge>
              </div>
            </CardHeader>

            <CardContent className="pt-0">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mb-2 text-xs">
                {university.admissionRate && (
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-muted-foreground" />
                    <span className="text-muted-foreground">
                      <span className="font-medium">Acceptance:</span>{" "}
                      {formatAdmissionRate(university.admissionRate)}
                    </span>
                  </div>
                )}
                {university.tuition && (
                  <div className="flex items-center gap-2">
                    <DollarSign className="w-4 h-4 text-muted-foreground" />
                    <span className="text-muted-foreground">
                      <span className="font-medium">Cost/Credit:</span>{" "}
                      {formatTuition(university.tuition)}
                    </span>
                  </div>
                )}
              </div>

              {university.programs && university.programs.length > 0 && (
                <div className="mb-2">
                  <p className="text-xs font-medium text-foreground mb-1">
                    Suggested Areas:
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {university.programs.slice(0, 2).map((program, idx) => (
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

              {university.reasons && university.reasons.length > 0 && (
                <div className="mb-3">
                  <p className="text-xs font-medium text-foreground mb-1">
                    Why it's a great match:
                  </p>
                  <ul className="text-xs text-muted-foreground space-y-1">
                    {university.reasons.slice(0, 1).map((reason, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="text-primary mt-0.5">•</span>
                        <span>{reason}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <Button
                asChild
                variant="default"
                size="sm"
                className="w-full h-8"
              >
                <Link
                  href={`/universities/${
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
                  className="w-full h-8 mt-2"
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
            </CardContent>
          </Card>
        ))}
      </div>

      {profileSummary?.interests && profileSummary.interests.length > 0 && (
        <div className="mt-4 p-3 bg-primary/5 rounded-lg border border-primary/20">
          <p className="text-sm text-primary">
            <span className="font-medium">Based on your interests:</span>{" "}
            {profileSummary.interests.join(", ")}
          </p>
        </div>
      )}
    </div>
  );
}
