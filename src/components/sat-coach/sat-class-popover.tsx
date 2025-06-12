"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Check, GraduationCap } from "lucide-react";

const gradeOptions = [
  { value: "10th or Below", label: "10th or Below" },
  { value: "11th", label: "11th" },
  { value: "12th", label: "12th" },
];

interface GradeLevelModalProps {
  onGradeSelect?: (grade: string) => void;
  showOnMount?: boolean;
}

export default function GradeLevelModal({
  onGradeSelect,
  showOnMount = true,
}: GradeLevelModalProps) {
  const [selectedGrade, setSelectedGrade] = useState<string>("");
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (showOnMount) {
      setIsOpen(true);
    }
  }, [showOnMount]);

  const handleGradeSelection = (grade: string) => {
    setSelectedGrade(grade);
  };

  const handleConfirm = () => {
    if (selectedGrade) {
      setIsOpen(false);

      // Call the callback function to send data to backend
      if (onGradeSelect) {
        onGradeSelect(selectedGrade);
      }
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <Card className="w-[400px] max-w-[90vw] shadow-lg">
        <div className="p-6">
          <div className="flex items-center gap-2 mb-2">
            <GraduationCap className="w-5 h-5 text-blue-600" />
            <h2 className="text-xl font-semibold">Select Your Grade Level</h2>
          </div>

          <p className="text-sm text-gray-600 mb-6">
            Please select your current grade level to personalize your SAT
            preparation experience.
          </p>

          <RadioGroup
            value={selectedGrade}
            onValueChange={handleGradeSelection}
            className="space-y-3 mb-6"
          >
            {gradeOptions.map((option) => (
              <div
                key={option.value}
                className="flex items-center space-x-3 p-3 rounded-lg border hover:bg-gray-50 cursor-pointer"
                onClick={() => handleGradeSelection(option.value)}
              >
                <RadioGroupItem
                  className="h-5 w-5"
                  value={option.value}
                  id={option.value}
                />
                <Label htmlFor={option.value} className="flex-1 cursor-pointer">
                  {option.label}
                </Label>
                {selectedGrade === option.value && (
                  <Check className="w-4 h-4 text-green-600" />
                )}
              </div>
            ))}
          </RadioGroup>

          <div className="flex justify-center">
            <Button
              onClick={handleConfirm}
              disabled={!selectedGrade}
              className="bg-blue-500 hover:bg-blue-600 text-white px-6"
            >
              <Check className="w-4 h-4 mr-2" />
              Confirm Selection
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
