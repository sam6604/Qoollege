"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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

interface UniversityInfo {
  id?: string;
  slug?: string;
  name: string;
  location?: string;
  description?: string;
  admissionRate?: number;
  tuitionInState?: number;
  tuitionOutOfState?: number;
  website?: string;
  keyPrograms?: string;
  studentBody?: number;
}

interface UniversityInfoCardProps {
  university: UniversityInfo;
}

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

const formatStudentBody = (size?: number) => {
  if (!size) return "Not available";
  if (size >= 1000) {
    return `${(size / 1000).toFixed(1)}k students`;
  }
  return `${size} students`;
};

const formatWebsiteUrl = (url?: string) => {
  if (!url || url === "Not available") return url;

  // If the URL already has a protocol, return it as is
  if (url.startsWith("http://") || url.startsWith("https://")) {
    return url;
  }

  // Add https:// as the default protocol
  return `https://${url}`;
};

export default function UniversityInfoCard({
  university,
}: UniversityInfoCardProps) {
  return (
    <div className="my-4">
      <Card className="hover:shadow-lg hover:shadow-primary/10 transition-all duration-200 border border-border hover:border-primary/50 hover:scale-[1.01] max-w-2xl">
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1">
                <GraduationCap className="w-5 h-5 text-primary" />
                <CardTitle className="text-lg font-semibold text-foreground">
                  {university.name}
                </CardTitle>
              </div>
              {university.location && (
                <div className="flex items-center gap-1 text-sm text-muted-foreground">
                  <MapPin className="w-3 h-3" />
                  <span>{university.location}</span>
                </div>
              )}
            </div>
            {university.website && university.website !== "Not available" && (
              <Button
                asChild
                variant="ghost"
                size="sm"
                className="text-primary hover:text-primary/80"
              >
                <a
                  href={formatWebsiteUrl(university.website)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <ExternalLink className="w-4 h-4" />
                </a>
              </Button>
            )}
          </div>
        </CardHeader>

        <CardContent className="pt-0">
          {university.description && (
            <p className="text-sm text-foreground mb-3 leading-relaxed">
              {university.description}
            </p>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-3 text-sm">
            {university.admissionRate && (
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-muted-foreground" />
                <div>
                  <div className="font-medium text-foreground">
                    Acceptance Rate
                  </div>
                  <div className="text-muted-foreground">
                    {formatAdmissionRate(university.admissionRate)}
                  </div>
                </div>
              </div>
            )}
            {university.tuitionInState && (
              <div className="flex items-center gap-2">
                <DollarSign className="w-4 h-4 text-muted-foreground" />
                <div>
                  <div className="font-medium text-foreground">
                    In-State Tuition
                  </div>
                  <div className="text-muted-foreground">
                    {formatTuition(university.tuitionInState)}
                  </div>
                </div>
              </div>
            )}
            {university.studentBody && (
              <div className="flex items-center gap-2">
                <GraduationCap className="w-4 h-4 text-muted-foreground" />
                <div>
                  <div className="font-medium text-foreground">
                    Student Body
                  </div>
                  <div className="text-muted-foreground">
                    {formatStudentBody(university.studentBody)}
                  </div>
                </div>
              </div>
            )}
          </div>

          {university.keyPrograms &&
            university.keyPrograms !== "Not specified" && (
              <div className="mb-3">
                <p className="text-sm font-medium text-foreground mb-1">
                  Popular Programs:
                </p>
                <p className="text-sm text-muted-foreground">
                  {university.keyPrograms}
                </p>
              </div>
            )}

          <Button asChild variant="default" size="sm" className="w-full">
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
              View Full Details
              <ChevronRight className="w-4 h-4 ml-1" />
            </Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
