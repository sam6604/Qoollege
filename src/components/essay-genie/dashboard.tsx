"use client";

import { useRouter } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { BookOpen, TrendingUp, CheckCircle } from "lucide-react";
import type { UniversityProgramStats } from "@/types/essay-genie";
import LoadingAnimation from "./loading-animation";
import { Input } from "@/components/ui/input";
import { useState } from "react";

interface EssayGenieDashboardProps {
  data: UniversityProgramStats[];
  isLoading: boolean;
}

export default function EssayGenieDashboard({
  data,
  isLoading,
}: EssayGenieDashboardProps) {
  const router = useRouter();
  const [filterText, setFilterText] = useState("");

  const filteredData = data.length
    ? data.filter(
        (item) =>
          (item.university_name || "General PIQs")
            .toLowerCase()
            .includes(filterText.toLowerCase()) ||
          (item.program_name || "Standalone Questions").toLowerCase().includes(filterText.toLowerCase())
      )
    : [];

  if (isLoading) {
    return (
      <div className="flex justify-center py-12">
        <LoadingAnimation
          size="md"
          messages={["Loading your essay history..."]}
        />
      </div>
    );
  }

  // Simple list view without any headers or extra UI elements
  return (
    <div className="space-y-1">
      {filteredData.map((item, index) => (
        <div
          key={`${item.university_id || 'standalone'}-${item.program_id || 'standalone'}`}
          className="flex items-center justify-between p-3 rounded-lg border hover:bg-muted/50 transition-colors cursor-pointer group"
          onClick={() => {
            if (item.university_id && item.program_id) {
              router.push(`/essay-genie/${item.university_id}/${item.program_id}`);
            } else {
              router.push('/essay-genie/standalone');
            }
          }}
        >
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <span className="font-medium text-sm truncate group-hover:text-primary transition-colors">
                {item.university_name || "General"}
              </span>
              {item.program_name && item.program_name !== "Standalone Questions" && (
                <>
                  <span className="text-muted-foreground">·</span>
                  <span className="text-xs text-muted-foreground truncate">
                    {item.program_name}
                  </span>
                </>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <div className={`px-2 py-1 rounded-full text-xs ${
                item.university_id && item.program_id 
                  ? 'bg-blue-100 text-blue-700' 
                  : 'bg-green-100 text-green-700'
              }`}>
                {item.university_id && item.program_id ? 'Specific' : 'General'}
              </div>
              <span className="text-xs text-muted-foreground">
                {item.total_piq_submissions} PIQ{item.total_piq_submissions !== 1 ? 's' : ''}
              </span>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
