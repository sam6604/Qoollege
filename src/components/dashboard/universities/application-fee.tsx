"use client";

import { ArrowUpRight } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

interface ProgressBarProps {
  value: number;
  maxValue: number;
  color: string;
  label: string;
  amount: string;
}

function ProgressBar({
  value,
  maxValue,
  color,
  label,
  amount,
}: ProgressBarProps) {
  const percentage = (value / maxValue) * 100;

  return (
    <div className="flex flex-col items-center">
      <span className="text-base font-medium mb-2">{amount}</span>
      <div className="h-32 sm:h-40 w-8 sm:w-12 bg-muted rounded-md relative mb-2">
        <div
          className="absolute bottom-0 w-full rounded-md transition-all duration-700 ease-out"
          style={{
            height: `${percentage}%`,
            backgroundColor: color,
          }}
        />
      </div>
    </div>
  );
}

export function ApplicationFee() {
  return (
    <Card className="w-full max-w-3xl mx-auto">
      <CardContent className="p-6">
        <div className="flex flex-col space-y-6">
          {/* Header */}
          <div className="flex justify-between items-center">
            <h3 className="text-lg font-medium">Application Fee</h3>
            <div className="flex items-center gap-1 text-[hsl(var(--success))]">
              <ArrowUpRight className="w-5 h-5" />
              <span className="font-semibold">22K</span>
            </div>
          </div>

          {/* Content */}
          <div className="flex flex-col md:flex-row gap-6">
            {/* Left column */}
            <div className="flex flex-col space-y-4 md:w-1/2">
              <p className="text-muted-foreground text-sm leading-relaxed">
                Maecenas vehicula ornare hendrerit. Duis venenatis faucibus
                semper. Duis viverra non nunc quis bibendum. Fusce ac sapien
                leo. Quisque
              </p>

              {/* Legend */}
              <div className="flex flex-wrap gap-4">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 bg-[hsl(var(--success))] rounded-sm" />
                  <span className="text-sm font-medium">LOCAL STUDENTS</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 bg-primary rounded-sm" />
                  <span className="text-sm font-medium">
                    INTERNATIONAL STUDENTS
                  </span>
                </div>
              </div>
            </div>

            {/* Right column */}
            <div className="flex justify-center md:justify-end gap-8 md:w-1/2">
              <ProgressBar
                value={10000}
                maxValue={14000}
                color="hsl(var(--success))"
                label="LOCAL STUDENTS"
                amount="$10,000"
              />
              <ProgressBar
                value={14000}
                maxValue={14000}
                color="hsl(var(--primary))"
                label="INTERNATIONAL STUDENTS"
                amount="$14,000"
              />
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
