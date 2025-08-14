"use client";

import type React from "react";

import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { useEffect, useState } from "react";

interface EnrollmentStatsProps {
  title: string;
  totalStudents: number;
  localStudents: number;
  internationalStudents: number;
  Label1: string;
  Label2: string;
}

export default function EnrollmentStats({
  title,
  totalStudents,
  localStudents,
  internationalStudents,
  Label1,
  Label2,
}: EnrollmentStatsProps) {
  const internationalPercentage = (internationalStudents / totalStudents) * 100;
  const localPercentage = (localStudents / totalStudents) * 100;
  const [chartSize, setChartSize] = useState(100);

  // Responsive chart sizing based on screen width
  useEffect(() => {
    const handleResize = () => {
      const width = window.innerWidth;
      if (width < 1170) {
        // Small tablet
        setChartSize(100);
      } else {
        // Desktop
        setChartSize(130);
      }
    };

    handleResize(); // Set initial size
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  return (
    <Card className="w-full mx-auto">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-7">
        <h3 className="font-medium">{title}</h3>
        {/* <div className="flex items-center gap-1 text-emerald-500">
                    <ArrowUpRight className="w-5 h-5" />
                    <span className="font-semibold">{totalStudents}K</span>
                </div> */}
      </CardHeader>
      <CardContent>
        <div className="flex flex-col sm:flex-row md:flex-row lg:flex-row items-center justify-center gap-4 sm:gap-6 md:gap-8 lg:gap-10 mb-6 sm:mb-8">
          <DonutChart
            percentage={internationalPercentage}
            color="hsl(var(--primary))"
            size={chartSize}
            strokeWidth={chartSize > 100 ? 14 : 12}
          >
            <span className="text-xl sm:text-2xl font-semibold">{`${Math.round(internationalPercentage)}%`}</span>
          </DonutChart>
          <DonutChart
            percentage={localPercentage}
            color="hsl(var(--success))"
            size={chartSize}
            strokeWidth={chartSize > 100 ? 14 : 12}
          >
            <span className="text-xl sm:text-2xl font-semibold">{`${Math.round(localPercentage)}%`}</span>
          </DonutChart>
        </div>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 sm:gap-6">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 bg-primary rounded-sm" />
            <span className="text-sm font-medium text-muted-foreground">
              {Label1}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 bg-[hsl(var(--success))] rounded-sm" />
            <span className="text-sm font-medium text-muted-foreground">
              {Label2}
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

interface DonutChartProps {
  percentage: number;
  color: string;
  size?: number;
  strokeWidth?: number;
  children?: React.ReactNode;
}

function DonutChart({
  percentage,
  color,
  size = 120,
  strokeWidth = 12,
  children,
}: DonutChartProps) {
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const strokeDashoffset = circumference - (percentage / 100) * circumference;

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg className="transform -rotate-90 w-full h-full">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="hsl(var(--muted))"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          className="transition-all duration-1000 ease-out rounded-full"
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        {children}
      </div>
    </div>
  );
}
