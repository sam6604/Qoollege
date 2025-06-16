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
          item.university_name
            .toLowerCase()
            .includes(filterText.toLowerCase()) ||
          item.program_name.toLowerCase().includes(filterText.toLowerCase())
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

  // if (filteredData.length === 0 && !isLoading) {
  //   return (
  //     <div className="text-center py-12">
  //       <BookOpen className="h-12 w-12 text-gray-400 mx-auto mb-4" />
  //       <h3 className="text-lg font-medium text-gray-900 mb-2">
  //         {data.length === 0 ? "No essays yet" : "No matching essays found"}
  //       </h3>
  //       <p className="text-gray-600">
  //         {data.length === 0
  //           ? "Start your first essay by selecting a university and program above."
  //           : "Try adjusting your filter or start a new essay."}
  //       </p>
  //     </div>
  //   );
  // }

  return (
    <div className="space-y-4">
      <div className="mb-4">
        <Input
          type="text"
          placeholder="Filter by university or program..."
          value={filterText}
          onChange={(e) => setFilterText(e.target.value)}
          className="max-w-sm"
        />
      </div>
      {
        filteredData.length === 0 && data.length > 0 ? (
          <div className="text-center py-12">
            <BookOpen className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              No matching essays found
            </h3>
            <p className="text-gray-600">
              Try adjusting your filter or start a new essay.
            </p>
          </div>
        )
        //  : data.length === 0 ? (
        //   <div className="text-center py-12">
        //     <BookOpen className="h-12 w-12 text-gray-400 mx-auto mb-4" />
        //     <h3 className="text-lg font-medium text-gray-900 mb-2">
        //       No matching essays found
        //     </h3>
        //     <p className="text-gray-600">
        //       Try adjusting your filter or start a new essay.
        //     </p>
        //   </div>
        // )
         : (
          <>
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-semibold text-gray-900">
                Your Essay Progress
              </h3>
              <Badge variant="secondary" className="flex items-center gap-1">
                <TrendingUp className="h-3 w-3" />
                {filteredData.length} Program{filteredData.length !== 1 ? "s" : ""}
              </Badge>
            </div>

            <div className="grid gap-4">
              {filteredData.map((item, index) => (
                <Card
                  key={`${item.university_id}-${item.program_id}`}
                  className="border-2 hover:border-blue-200 transition-all duration-200 cursor-pointer group hover:shadow-md"
                  onClick={() =>
                    router.push(
                      `/essay-genie/${item.university_id}/${item.program_id}`
                    )
                  }
                >
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <div className="p-2 bg-blue-100 rounded-lg group-hover:bg-blue-200 transition-colors">
                            <BookOpen className="h-4 w-4 text-blue-600" />
                          </div>
                          <div>
                            <h4 className="font-semibold text-gray-900 group-hover:text-blue-600 transition-colors">
                              {item.university_name}
                            </h4>
                            <p className="text-sm text-gray-600">
                              {item.program_name}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-6 mt-4">
                          <div className="flex items-center gap-2">
                            <CheckCircle className="h-4 w-4 text-green-500" />
                            <span className="text-sm text-gray-600">
                              {item.total_piq_submissions} PIQ
                              {item.total_piq_submissions !== 1 ? "s" : ""} Submitted
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="text-right">
                        <Badge
                          variant={
                            item.total_piq_submissions > 0 ? "default" : "secondary"
                          }
                          className="mb-2"
                        >
                          {item.total_piq_submissions > 0
                            ? "In Progress"
                            : "Not Started"}
                        </Badge>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </>
        )
      }

    </div>
  );
}
