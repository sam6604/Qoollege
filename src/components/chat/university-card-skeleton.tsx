"use client";

import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { GraduationCap } from "lucide-react";

interface UniversityCardSkeletonProps {
  count?: number;
}

export default function UniversityCardSkeleton({
  count = 1,
}: UniversityCardSkeletonProps) {
  return (
    <div className="space-y-2 my-3">
      <div className="flex items-center gap-2 mb-2">
        <GraduationCap className="w-4 h-4 text-blue-600" />
        <h3 className="text-sm font-medium text-gray-700">
          Finding your perfect matches...
        </h3>
      </div>

      <div className="grid gap-2">
        {Array.from({ length: count }, (_, index) => (
          <Card key={index} className="border border-gray-200 animate-pulse">
            <CardHeader className="pb-2">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="h-4 bg-gray-200 rounded w-2/3 mb-1"></div>
                  <div className="flex items-center gap-3">
                    <div className="h-3 bg-gray-200 rounded w-24"></div>
                    <div className="h-3 bg-gray-200 rounded w-16"></div>
                  </div>
                </div>
                <div className="h-4 bg-gray-200 rounded w-12"></div>
              </div>
            </CardHeader>

            <CardContent className="pt-0">
              <div className="grid grid-cols-2 gap-2 mb-2">
                <div className="h-3 bg-gray-200 rounded w-20"></div>
                <div className="h-3 bg-gray-200 rounded w-16"></div>
              </div>

              <div className="mb-2">
                <div className="h-3 bg-gray-200 rounded w-24 mb-1"></div>
                <div className="flex flex-wrap gap-1">
                  <div className="h-4 bg-gray-200 rounded w-16"></div>
                  <div className="h-4 bg-gray-200 rounded w-20"></div>
                </div>
              </div>

              <div className="mb-2">
                <div className="h-3 bg-gray-200 rounded w-28 mb-1"></div>
                <div className="h-2 bg-gray-200 rounded w-full"></div>
              </div>

              <div className="h-6 bg-gray-200 rounded w-full"></div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
