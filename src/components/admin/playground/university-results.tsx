"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Search, ChevronDown, ChevronUp } from "lucide-react";

import type { UniversityData } from "@/types/playground";

interface UniversityResultsProps {
  universities: UniversityData[];
}

export default function UniversityResults({ universities }: UniversityResultsProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [expandedUniversities, setExpandedUniversities] = useState<Set<string>>(new Set());

  const toggleExpanded = (universityId: string) => {
    const newExpanded = new Set(expandedUniversities);
    if (newExpanded.has(universityId)) {
      newExpanded.delete(universityId);
    } else {
      newExpanded.add(universityId);
    }
    setExpandedUniversities(newExpanded);
  };

  const filteredUniversities = universities.filter(university =>
    university.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    university.state?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    university.city?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (!universities.length) {
    return (
      <div className="text-center text-gray-500 py-8">
        No universities to display.
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {/* Search Bar */}
      <div className="relative">
        <Search className="absolute left-2 top-2 h-3 w-3 text-gray-400" />
        <Input
          type="text"
          placeholder="Search universities..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="pl-7 h-7 text-xs"
        />
      </div>

      {/* Results Count */}
      <div className="text-xs text-gray-600">
        Showing {filteredUniversities.length} of {universities.length} universities
      </div>

      {/* University List */}
      <div className="space-y-2">
        {filteredUniversities.map((university) => {
          const isExpanded = expandedUniversities.has(university.id);

          // Debug logging for status field
          console.log(`University ${university.name}:`, {
            id: university.id,
            status: university.status,
            statusType: typeof university.status,
            statusTruthy: !!university.status
          });

          return (
            <div
              key={university.id}
              className="bg-white border rounded-lg overflow-hidden"
            >
              {/* Main University Card */}
              <div className="grid grid-cols-4 gap-3 p-3 hover:bg-gray-50">
                {/* Column 1: Basic Info */}
                <div className="space-y-1">
                  <div className="font-medium text-sm">
                    {university.name}
                  </div>

                  <div className="text-xs text-gray-500">
                    {university.city}, {university.state}
                  </div>

                  {university.classification && (
                    <Badge variant="outline" className="text-xs">
                      {university.classification}
                    </Badge>
                  )}

                  <Badge
                    variant={university.status === 'active' ? 'default' : 'secondary'}
                    className="text-xs"
                  >
                    Status: {university.status ?
                      university.status.charAt(0).toUpperCase() + university.status.slice(1) :
                      `Unknown (${typeof university.status}: ${JSON.stringify(university.status)})`
                    }
                  </Badge>

                  {university.enrollment > 0 && (
                    <div className="text-xs text-gray-500">
                      Enrollment: {university.enrollment.toLocaleString()}
                    </div>
                  )}

                  {university.website && (
                    <a
                      href={university.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-blue-600 hover:underline"
                    >
                      Visit Website
                    </a>
                  )}
                </div>

                {/* Column 2: Academic Stats */}
                <div className="space-y-1">
                  <div className="text-xs font-medium text-gray-700">Academic Stats</div>

                  {university.admission_rate !== null && university.admission_rate !== undefined && (
                    <div className="text-xs">
                      <span className="text-gray-600">Admission:</span>{" "}
                      <span className="font-medium">
                        {(university.admission_rate * 100).toFixed(1)}%
                      </span>
                    </div>
                  )}

                  {university.graduation_rate !== null && university.graduation_rate !== undefined && (
                    <div className="text-xs">
                      <span className="text-gray-600">Graduation:</span>{" "}
                      <span className="font-medium">
                        {(university.graduation_rate * 100).toFixed(1)}%
                      </span>
                    </div>
                  )}

                  {university.avg_gpa !== null && university.avg_gpa !== undefined && (
                    <div className="text-xs">
                      <span className="text-gray-600">Avg GPA:</span>{" "}
                      <span className="font-medium">{university.avg_gpa.toFixed(2)}</span>
                    </div>
                  )}

                  {university.avg_sat !== null && university.avg_sat !== undefined && (
                    <div className="text-xs">
                      <span className="text-gray-600">Avg SAT:</span>{" "}
                      <span className="font-medium">{university.avg_sat}</span>
                    </div>
                  )}
                </div>

                {/* Column 3: Requirements */}
                <div className="space-y-1">
                  <div className="text-xs font-medium text-gray-700">Requirements</div>

                  {university.sat_optional && (
                    <Badge className="text-xs bg-blue-100 text-blue-800">Test Optional</Badge>
                  )}

                  <div className="text-xs">
                    <span className="text-gray-600">Min GPA:</span>{" "}
                    <span className="font-medium">
                      {university.min_gpa !== null && university.min_gpa !== undefined
                        ? university.min_gpa.toFixed(2)
                        : "N/A"}
                    </span>
                  </div>

                  <div className="text-xs">
                    <span className="text-gray-600">Min SAT:</span>{" "}
                    <span className="font-medium">
                      {university.sat_optional
                        ? "Optional"
                        : (university.min_sat || "N/A")}
                    </span>
                  </div>

                  <div className="text-xs">
                    <span className="text-gray-600">Min ACT:</span>{" "}
                    <span className="font-medium">
                      {university.sat_optional
                        ? "Optional"
                        : (university.min_act || "N/A")}
                    </span>
                  </div>
                </div>

                {/* Column 4: Additional Info & Expand Toggle */}
                <div className="space-y-1">
                  <div className="text-xs font-medium text-gray-700">Additional Info</div>

                  <div className="text-xs text-gray-600">
                    Programs: {university.programs?.length || 0}
                  </div>
                  <div className="text-xs text-gray-600">
                    Athletics: {university.athletics?.length || 0}
                  </div>
                  <div className="text-xs text-gray-600">
                    Activities: {university.extracurriculars?.length || 0}
                  </div>

                  <button
                    onClick={() => toggleExpanded(university.id)}
                    className="flex items-center text-xs text-blue-600 hover:text-blue-800 mt-2"
                  >
                    {isExpanded ? (
                      <>
                        <ChevronUp className="h-3 w-3 mr-1" />
                        Show Less
                      </>
                    ) : (
                      <>
                        <ChevronDown className="h-3 w-3 mr-1" />
                        Show More
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Expanded Content */}
              {isExpanded && (
                <div className="border-t bg-gray-50 p-3">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">

                    {/* Programs Section */}
                    <div className="space-y-2">
                      <div className="text-sm font-medium text-gray-700 flex items-center">
                        Programs ({university.programs?.length || 0})
                      </div>
                      {university.programs && university.programs.length > 0 ? (
                        <div className="space-y-1 max-h-40 overflow-y-auto">
                          {university.programs.slice(0, 10).map((program) => (
                            <div key={program.id} className="text-xs bg-white p-2 rounded border">
                              <div className="font-medium">{program.title}</div>
                              {program.level && (
                                <div className="text-gray-600">Level: {program.level}</div>
                              )}
                              {program.cip_code && (
                                <div className="text-gray-600">CIP: {program.cip_code}</div>
                              )}
                            </div>
                          ))}
                          {university.programs.length > 10 && (
                            <div className="text-xs text-gray-500 italic">
                              +{university.programs.length - 10} more programs
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="text-xs text-gray-500 italic">No programs data</div>
                      )}
                    </div>

                    {/* Athletics Section */}
                    <div className="space-y-2">
                      <div className="text-sm font-medium text-gray-700 flex items-center">
                        Athletics ({university.athletics?.length || 0})
                      </div>
                      {university.athletics && university.athletics.length > 0 ? (
                        <div className="space-y-1 max-h-40 overflow-y-auto">
                          {university.athletics.slice(0, 10).map((sport) => (
                            <div key={sport.id} className="text-xs bg-white p-2 rounded border">
                              <div className="font-medium">{sport.title}</div>
                              {sport.gender && (
                                <div className="text-gray-600">Gender: {sport.gender}</div>
                              )}
                              {sport.division && (
                                <div className="text-gray-600">Division: {sport.division}</div>
                              )}
                            </div>
                          ))}
                          {university.athletics.length > 10 && (
                            <div className="text-xs text-gray-500 italic">
                              +{university.athletics.length - 10} more athletics
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="text-xs text-gray-500 italic">No athletics data</div>
                      )}
                    </div>

                    {/* Extracurriculars Section */}
                    <div className="space-y-2">
                      <div className="text-sm font-medium text-gray-700 flex items-center">
                        Activities ({university.extracurriculars?.length || 0})
                      </div>
                      {university.extracurriculars && university.extracurriculars.length > 0 ? (
                        <div className="space-y-1 max-h-40 overflow-y-auto">
                          {university.extracurriculars.slice(0, 10).map((activity) => (
                            <div key={activity.id} className="text-xs bg-white p-2 rounded border">
                              <div className="font-medium">{activity.title}</div>
                            </div>
                          ))}
                          {university.extracurriculars.length > 10 && (
                            <div className="text-xs text-gray-500 italic">
                              +{university.extracurriculars.length - 10} more activities
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="text-xs text-gray-500 italic">No activities data</div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {filteredUniversities.length === 0 && (
        <div className="text-center text-gray-500 py-8">
          No universities found matching your search.
        </div>
      )}
    </div>
  );
}