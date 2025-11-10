"use client";

import { useMemo } from "react";
import { Label } from "@/components/ui/label";
import { MultiSelect } from "@/components/ui/multi-select";
import type { MultiSelectOption } from "@/components/ui/multi-select";

interface Interest { id: string; name: string }
interface Sport { value: string; label: string }

interface Props {
  labels: { sectionTitle: string; extracurriculars: string; sports: string };
  interests: Interest[];
  sports: Sport[];
  selectedInterests: string[];
  onChangeSelectedInterests: (v: string[]) => void;
  selectedSports: string[];
  onChangeSelectedSports: (v: string[]) => void;
}

export function ActivitiesSportsSection({
  labels,
  interests,
  sports,
  selectedInterests,
  onChangeSelectedInterests,
  selectedSports,
  onChangeSelectedSports,
}: Props) {
  // Convert interests to MultiSelectOption format
  const interestOptions: MultiSelectOption[] = useMemo(() => {
    return interests.map((interest) => ({
      value: interest.name,
      label: interest.name,
    }));
  }, [interests]);

  // Convert sports to MultiSelectOption format (already in correct format)
  const sportOptions: MultiSelectOption[] = useMemo(() => {
    return sports.map((sport) => ({
      value: sport.value,
      label: sport.label,
    }));
  }, [sports]);

  // Handle interest selection with sorting
  const handleInterestChange = (values: string[]) => {
    const sorted = [...values].sort((a, b) => a.localeCompare(b));
    onChangeSelectedInterests(sorted);
  };

  // Handle sport selection with sorting
  const handleSportChange = (values: string[]) => {
    const sorted = values.sort((a, b) => {
      const sportA = sports.find((s) => s.value === a)?.label || a;
      const sportB = sports.find((s) => s.value === b)?.label || b;
      return sportA.localeCompare(sportB);
    });
    onChangeSelectedSports(sorted);
  };

  return (
    <div className="space-y-3">
      <Label className="text-xs font-medium">{labels.sectionTitle}</Label>
      <div className="border rounded-lg p-3">
        <div className="space-y-3">
          <div>
            <Label className="text-xs">{labels.extracurriculars}</Label>
            <MultiSelect
              options={interestOptions}
              defaultValue={selectedInterests}
              onValueChange={handleInterestChange}
              placeholder="Select interests..."
              className="min-h-7 h-auto text-xs"
              maxCount={2}
            />
          </div>

          <div>
            <Label className="text-xs">{labels.sports}</Label>
            <MultiSelect
              options={sportOptions}
              defaultValue={selectedSports}
              onValueChange={handleSportChange}
              placeholder="Select sports..."
              className="min-h-7 h-auto text-xs"
              maxCount={2}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

export default ActivitiesSportsSection;





