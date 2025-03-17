"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useState } from "react";
import { University } from "@/types/university";
import EnrollmentStats from "./Undergrad-enroll";
type CostType = "inState" | "outState" | "normal";

interface StudentCostsProps {
  university: University;
}
export function StudentCosts({ university }: StudentCostsProps) {
  const [selectedType, setSelectedType] = useState<CostType>("inState");

  return (
    <>
      <Card className="mt-8 h-full">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Students Cost</CardTitle>
          {/* <div className="flex items-center gap-2">
            <span className="text-emerald-500 font-medium">Avg $5000</span>
          </div> */}
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Cost Type Selector */}
          {/* <div className="flex flex-wrap gap-2">
            <Button
              className="rounded-full"
              variant={selectedType === "inState" ? "default" : "outline"}
              onClick={() => setSelectedType("inState")}
            >
              In State
            </Button>
            <Button
              className="rounded-full"
              variant={selectedType === "outState" ? "default" : "outline"}
              onClick={() => setSelectedType("outState")}
            >
              Out State
            </Button>
            <Button className="rounded-full" variant={selectedType === "normal" ? "default" : "outline"} onClick={() => setSelectedType("normal")}>
              Normal
            </Button>
          </div> */}

          {/* Costs Grid */}
          <div className="grid grid-cols-1 md:grid-cols-1 gap-4">
            <CostItem
              label="Instate Tuition"
              value={`$${university.financialData.inStateTuition.toLocaleString()}`}
            />
            <CostItem
              label="Outstate Tution"
              value={`$${university.financialData.outOfStateTuition.toLocaleString()}`}
            />
            <CostItem
              label="Avg Financial Aid"
              value={`$${university.financialData.avgFinancialAid.toLocaleString()}`}
            />
          </div>

          {/* <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <CostItem label="Other Costs" value="$300" />
            <CostItem label="Application Fee" value="null" />
            <CostItem label="Tuition" value="$3000" />
          </div> */}

          {/* Household Income Section */}
          <div>
            <h3 className="font-medium mb-4">Average Cost of Living</h3>
            <div className="grid grid-cols-1 md:grid-cols-1 lg:grid-cols-2 gap-4">
              <CostItem
                label="On Campus"
                value={`$${university.financialData.costOfLiving.onCampus.toLocaleString()}`}
              />
              <CostItem
                label="Off Campus"
                value={`$${university.financialData.costOfLiving.offCampus.toLocaleString()}`}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="mt-8 h-full">
        <CardContent className="pt-4">
          <div>
            <h3 className="font-medium mb-4">Social Economic Diversity</h3>
            {/* <h6 className="font-light mb-4">Race</h6> */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-4">
              <CostItem
                label="White"
                value={`${Math.round(
                  university.diversityCulture.demographics.race.White * 100
                )}%`}
              />
              <CostItem
                label="Asian"
                value={`${Math.round(
                  university.diversityCulture.demographics.race.Asian * 100
                )}%`}
              />
              <CostItem
                label="Hispanic"
                value={`${Math.round(
                  university.diversityCulture.demographics.race.Hispanic * 100
                )}%`}
              />
              <CostItem
                label="Black"
                value={`${Math.round(
                  university.diversityCulture.demographics.race.Black * 100
                )}%`}
              />
              <CostItem
                label="Other"
                value={`${Math.round(
                  university.diversityCulture.demographics.race.Other * 100
                )}%`}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* <ApplicationFee /> */}
      <Card className="mt-8 h-full">
        <CardContent className="pt-4">
          <div>
            <h3 className="font-medium mb-4">Career Outcomes</h3>
            {/* <h6 className="font-light mb-4">Race</h6> */}
            <div className="grid grid-cols-1 gap-4">
              <CostItem
                label="Internship Oppurtunities"
                value={`${university.careerOutcomes.internshipOpportunities}`}
              />
              <CostItem
                label="Job placement rate"
                value={`${Math.round(
                  university.careerOutcomes.jobPlacementRate * 100
                )}%`}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* <div className="mt-8">
           <EnrollmentStats
            title="Undergraduate Enrollments"
            totalStudents={22}
            localStudents={15}
            internationalStudents={7}
            Label1="Local Student"
            Label2="International Student"
          /> 
        </div> */}
      <div className="mt-8">
        <EnrollmentStats
          title="Gender"
          totalStudents={1}
          localStudents={university.diversityCulture.demographics.gender.female}
          internationalStudents={
            university.diversityCulture.demographics.gender.male
          }
          Label1="Male"
          Label2="Female"
        />
      </div>
      <Card className="mt-8 h-full">
        <CardContent className="pt-4">
          <div>
            <h3 className="font-medium mb-4">Scores</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-4">
              <CostItem
                label="SAT Range"
                value={`${university.admissions.satRange}`}
              />
              <CostItem
                label="ACT Range"
                value={`${university.admissions.actRange}`}
              />
              <CostItem
                label="Average GPA"
                value={`${university.admissions.avgGPA}`}
              />
              <CostItem
                label="Acceptance Rate"
                value={`${Math.round(
                  university.admissions.acceptanceRate * 100
                )}%`}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="mt-8 h-full">
        <CardContent className="pt-4">
          <div>
            <h3 className="font-medium mb-4">Extra Curricular</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-4">
              {university.extracurricularAthletics.sportsClubPrograms.map(
                (result, index) => (
                  <CostItem
                    key={index}
                    label={result}
                    value={university.extracurricularAthletics.ncaaDivision}
                  />
                )
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </>
  );
}

interface CostItemProps {
  label: string;
  value?: string;
}

function CostItem({ label, value }: CostItemProps) {
  return (
    <div className="p-4 border rounded-lg">
      <div className="text-sm text-muted-foreground mb-2">{label}</div>
      <div className="text-blue-600 text-xl font-semibold">{value}</div>
    </div>
  );
}
