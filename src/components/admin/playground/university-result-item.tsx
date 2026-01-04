import { Badge } from "@/components/ui/badge";
import { Plus } from "lucide-react";
import type { UniversityData } from "@/types/playground";
import {
  type ProfileConfiguration,
  calculateUniversityScore,
  isProgramMatching,
  isSportMatching,
  isActivityMatching,
  getSchoolSizeCategory,
  getClassificationColor,
  SCORING_WEIGHTS,
} from "@/utils/university-scoring";

interface UniversityResultItemProps {
  university: UniversityData;
  profileConfig: ProfileConfiguration;
  onAddSport?: (sport: string) => void;
  onAddInterest?: (interest: string) => void;
}

export function UniversityResultItem({
  university,
  profileConfig,
  onAddSport,
  onAddInterest,
}: UniversityResultItemProps) {
  // Calculate all scores and classification using utility functions
  const scoringResult = calculateUniversityScore(university, profileConfig);

  // Format school size with commas
  const formatNumber = (num: number | null | undefined): string => {
    if (!num) return "N/A";
    return num.toLocaleString();
  };

  return (
    <div className="bg-white border rounded-lg shadow-sm hover:shadow-md transition-shadow p-4 mb-4">
      {/* Header Section */}
      <div className="flex items-start justify-between mb-4">
        <div className="flex-1">
          <h3 className="font-semibold text-lg text-gray-900 mb-1">
            <a
              href={`/admin/universities/${university.slug || university.id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-blue-600 hover:underline cursor-pointer"
            >
              {university.name}
            </a>
          </h3>
          <div className="flex items-center gap-3 text-sm text-gray-600">
            <span>
              {university.city && university.state
                ? `${university.city}, ${university.state}`
                : university.state || "Location N/A"}
            </span>
            <span className="text-gray-400">•</span>
            <span className="font-medium text-gray-700">
              {formatNumber(university.school_size)} students
            </span>
          </div>
        </div>
        <div className="flex-1 mx-4">
          <div className="flex gap-2 mt-1">
            <Badge
              variant={university.status === "active" ? "default" : "secondary"}
              className="text-xs"
            >
              {university.status || "N/A"}
            </Badge>
            <Badge
              className={`text-xs ${getClassificationColor(scoringResult.classification)}`}
            >
              {scoringResult.classification}
            </Badge>
          </div>
        </div>
        <div className="text-right">
          <div
            className={`text-xl font-bold mb-1 ${
              scoringResult.overallMatchPercentage >= 70
                ? "text-green-600"
                : scoringResult.overallMatchPercentage >= 50
                  ? "text-yellow-600"
                  : "text-red-600"
            }`}
          >
            {scoringResult.overallMatchPercentage}%
          </div>
        </div>
      </div>

      {/* Score Breakdown Cards */}
      <div className="grid grid-cols-3 gap-4 mb-4">
        {/* Academic Score Card */}
        <div className="bg-blue-50 rounded-lg p-3">
          <div className="flex items-center justify-between mb-2">
            <h4 className="font-medium text-blue-900 text-sm">
              Academic ({SCORING_WEIGHTS.ACADEMIC}%)
            </h4>
            <span className="text-blue-700 font-semibold">
              {Math.round(scoringResult.academicScore)}/
              {SCORING_WEIGHTS.ACADEMIC}
            </span>
          </div>
          <div className="space-y-1 text-xs">
            <div className="flex justify-between">
              <span>
                GPA: {university.min_gpa?.toFixed(1) || "N/A"}{" "}
                {scoringResult.gpaMatch ? "✓" : "✗"}
              </span>
              <span className="text-gray-600">
                {scoringResult.gpaMatch ? SCORING_WEIGHTS.GPA : 0}/
                {SCORING_WEIGHTS.GPA}
              </span>
            </div>
            <div className="flex justify-between">
              <span>
                {scoringResult.isTestOptional
                  ? "Test: Optional"
                  : `SAT: ${university.min_sat || "N/A"} | ACT: ${university.min_act || "N/A"}`}{" "}
                {scoringResult.satMatch || scoringResult.actMatch ? "✓" : "✗"}
              </span>
              <span className="text-gray-600">
                {scoringResult.satMatch || scoringResult.actMatch
                  ? SCORING_WEIGHTS.TEST
                  : 0}
                /{SCORING_WEIGHTS.TEST}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Major {scoringResult.majorMatch ? "✓" : "✗"}</span>
              <span className="text-gray-600">
                {scoringResult.majorMatch ? SCORING_WEIGHTS.MAJOR : 0}/
                {SCORING_WEIGHTS.MAJOR}
              </span>
            </div>
            <div className="flex justify-between">
              <span>
                Rigor: {university.is_rigor ? "High" : "Standard"}{" "}
                {scoringResult.rigorMatch ? "✓" : "✗"}
              </span>
              <span className="text-gray-600">
                {scoringResult.rigorMatch ? SCORING_WEIGHTS.RIGOR : 0}/
                {SCORING_WEIGHTS.RIGOR}
              </span>
            </div>
          </div>
          <div className="mt-2 bg-blue-200 rounded-full h-2">
            <div
              className="bg-blue-600 rounded-full h-2 transition-all"
              style={{
                width: `${(scoringResult.academicScore / SCORING_WEIGHTS.ACADEMIC) * 100}%`,
              }}
            />
          </div>
        </div>

        {/* Institutional Score Card */}
        <div className="bg-green-50 rounded-lg p-3">
          <div className="flex items-center justify-between mb-2">
            <h4 className="font-medium text-green-900 text-sm">
              Preferences ({SCORING_WEIGHTS.INSTITUTIONAL}%)
            </h4>
            <span className="text-green-700 font-semibold">
              {Math.round(scoringResult.institutionalScore)}/
              {SCORING_WEIGHTS.INSTITUTIONAL}
            </span>
          </div>
          <div className="space-y-1 text-xs">
            <div className="flex justify-between">
              <span>
                State: {university.state || "N/A"}{" "}
                {scoringResult.stateMatch ? "✓" : "✗"}
              </span>
              <span className="text-gray-600">
                {scoringResult.stateMatch ? SCORING_WEIGHTS.STATE : 0}/
                {SCORING_WEIGHTS.STATE}
              </span>
            </div>
            <div className="flex justify-between">
              <span>
                Campus: {university.campus_setting || "N/A"}{" "}
                {scoringResult.campusMatch ? "✓" : "✗"}
              </span>
              <span className="text-gray-600">
                {scoringResult.campusMatch ? SCORING_WEIGHTS.CAMPUS : 0}/
                {SCORING_WEIGHTS.CAMPUS}
              </span>
            </div>
            <div className="flex justify-between">
              <span>
                Type: {university.ownership || "N/A"}{" "}
                {scoringResult.typeMatch ? "✓" : "✗"}
              </span>
              <span className="text-gray-600">
                {scoringResult.typeMatch ? SCORING_WEIGHTS.TYPE : 0}/
                {SCORING_WEIGHTS.TYPE}
              </span>
            </div>
            <div className="flex justify-between">
              <span>
                Size: {getSchoolSizeCategory(university.school_size)}{" "}
                {scoringResult.sizeMatch ? "✓" : "✗"}
              </span>
              <span className="text-gray-600">
                {scoringResult.sizeMatch ? SCORING_WEIGHTS.SIZE : 0}/
                {SCORING_WEIGHTS.SIZE}
              </span>
            </div>
          </div>
          <div className="mt-2 bg-green-200 rounded-full h-2">
            <div
              className="bg-green-600 rounded-full h-2 transition-all"
              style={{
                width: `${(scoringResult.institutionalScore / SCORING_WEIGHTS.INSTITUTIONAL) * 100}%`,
              }}
            />
          </div>
        </div>

        {/* Activities Score Card */}
        <div className="bg-purple-50 rounded-lg p-3">
          <div className="flex items-center justify-between mb-2">
            <h4 className="font-medium text-purple-900 text-sm">
              Activities ({SCORING_WEIGHTS.ACTIVITIES}%)
            </h4>
            <span className="text-purple-700 font-semibold">
              {Math.round(scoringResult.sportsExtracurricularScore)}/
              {SCORING_WEIGHTS.ACTIVITIES}
            </span>
          </div>
          <div className="space-y-1 text-xs">
            <div className="flex justify-between">
              <span>Athletics {scoringResult.athleteMatch ? "✓" : "✗"}</span>
              <span className="text-gray-600">
                {scoringResult.athleteMatch ? SCORING_WEIGHTS.ATHLETICS : 0}/
                {SCORING_WEIGHTS.ATHLETICS}
              </span>
            </div>
            <div className="flex justify-between">
              <span>
                Activities {scoringResult.extracurricularMatch ? "✓" : "✗"}
              </span>
              <span className="text-gray-600">
                {scoringResult.extracurricularMatch
                  ? SCORING_WEIGHTS.EXTRACURRICULAR
                  : 0}
                /{SCORING_WEIGHTS.EXTRACURRICULAR}
              </span>
            </div>
          </div>
          <div className="mt-2 bg-purple-200 rounded-full h-2">
            <div
              className="bg-purple-600 rounded-full h-2 transition-all"
              style={{
                width: `${(scoringResult.sportsExtracurricularScore / SCORING_WEIGHTS.ACTIVITIES) * 100}%`,
              }}
            />
          </div>
        </div>
      </div>

      {/* Detailed Information - Collapsible */}
      <details className="group">
        <summary className="cursor-pointer text-sm font-medium text-gray-700 hover:text-gray-900 flex items-center gap-2 mb-3">
          <span className="group-open:rotate-90 transition-transform">▶</span>
          View Details ({university.programs?.length || 0} programs,{" "}
          {university.athletics?.length || 0} sports,{" "}
          {university.extracurriculars?.length || 0} activities)
        </summary>

        <div className="grid grid-cols-3 gap-4 pt-3 border-t">
          {/* Programs */}
          <div>
            <h4 className="font-medium text-sm mb-2">Academic Programs</h4>
            <div className="text-xs space-y-1 max-h-32 overflow-y-auto">
              {university.programs && university.programs.length > 0 ? (
                [...university.programs]
                  .sort((a, b) => {
                    // Sort by CIP code first, then by title
                    if (a.cip_code && b.cip_code) {
                      return String(a.cip_code).localeCompare(
                        String(b.cip_code)
                      );
                    }
                    if (a.cip_code && !b.cip_code) return -1;
                    if (!a.cip_code && b.cip_code) return 1;
                    return a.title.localeCompare(b.title);
                  })
                  .map((program, index) => {
                    const isMatching = isProgramMatching(
                      program,
                      profileConfig.selectedMajorCipPrefixes
                    );
                    return (
                      <div
                        key={program.id || index}
                        className="text-gray-700 flex items-center justify-between"
                      >
                        <span>
                          • {program.title}
                          {program.cip_code ? ` (${program.cip_code})` : ""}
                        </span>
                        {isMatching && (
                          <span className="text-green-600 font-bold">✓</span>
                        )}
                      </div>
                    );
                  })
              ) : (
                <div className="text-gray-400">No programs listed</div>
              )}
            </div>
          </div>

          {/* Athletics */}
          <div>
            <h4 className="font-medium text-sm mb-2">Athletics Programs</h4>
            <div className="text-xs space-y-1 max-h-32 overflow-y-auto">
              {university.athletics && university.athletics.length > 0 ? (
                [...university.athletics]
                  .sort((a, b) => a.title.localeCompare(b.title))
                  .map((sport, index) => {
                    const isMatching = isSportMatching(
                      sport,
                      profileConfig.selectedSports
                    );
                    return (
                      <div
                        key={sport.id || index}
                        className="text-gray-700 flex items-center justify-between group"
                      >
                        <span>• {sport.title}</span>
                        <div className="flex items-center gap-1">
                          {isMatching && (
                            <span className="text-green-600 font-bold">✓</span>
                          )}
                          {onAddSport && !isMatching && (
                            <button
                              onClick={() => onAddSport(sport.title)}
                              className="opacity-0 group-hover:opacity-100 p-1 hover:bg-gray-100 rounded transition-all"
                              title={`Add "${sport.title}" to sports preferences`}
                            >
                              <Plus className="h-3 w-3 text-green-600" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
              ) : (
                <div className="text-gray-400">No athletics programs</div>
              )}
            </div>
          </div>

          {/* Extracurriculars */}
          <div>
            <h4 className="font-medium text-sm mb-2">
              Extracurricular Activities
            </h4>
            <div className="text-xs space-y-1 max-h-32 overflow-y-auto">
              {university.extracurriculars &&
              university.extracurriculars.length > 0 ? (
                [...university.extracurriculars]
                  .sort((a, b) => a.title.localeCompare(b.title))
                  .map((activity, index) => {
                    const isMatching = isActivityMatching(
                      activity,
                      profileConfig.selectedInterests
                    );
                    return (
                      <div
                        key={activity.id || index}
                        className="text-gray-700 flex items-center justify-between group"
                      >
                        <span>• {activity.title}</span>
                        <div className="flex items-center gap-1">
                          {isMatching && (
                            <span className="text-green-600 font-bold">✓</span>
                          )}
                          {onAddInterest && !isMatching && (
                            <button
                              onClick={() => onAddInterest(activity.title)}
                              className="opacity-0 group-hover:opacity-100 p-1 hover:bg-gray-100 rounded transition-all"
                              title={`Add "${activity.title}" to extracurricular preferences`}
                            >
                              <Plus className="h-3 w-3 text-purple-600" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
              ) : (
                <div className="text-gray-400">
                  No extracurricular activities
                </div>
              )}
            </div>
          </div>
        </div>
      </details>
    </div>
  );
}
