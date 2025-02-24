"use client"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { useState } from "react"
import { University } from "@/types/university";
import { ApplicationFee } from "./application-fee";
import { UndergraduateEnrollments } from "./Undergrad-enroll";
type CostType = "inState" | "outState" | "normal"

interface StudentCostsProps {
  university: University
}
export function StudentCosts({ university }: StudentCostsProps) {
  const [selectedType, setSelectedType] = useState<CostType>("inState")

  return (
    <>
      <Card className="mt-8">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Students Cost</CardTitle>
          <div className="flex items-center gap-2">
            <span className="text-emerald-500 font-medium">Avg $5000</span>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Cost Type Selector */}
          <div className="flex flex-wrap gap-2">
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
          </div>

          {/* Costs Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <CostItem label="Typical Annual Income" value="-" />
            <CostItem label="Avg Cost Before Aid" value="$5466" />
            <CostItem label="Avg Cost After Aid" value="$3506" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <CostItem label="Other Costs" value="$300" />
            <CostItem label="Application Fee" value="null" />
            <CostItem label="Tuition" value="$3000" />
          </div>

          {/* Household Income Section */}
          <div>
            <h3 className="font-medium mb-4">Average Household Income</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <CostItem label="Less than 30000$" value="$4000" />
              <CostItem label="$30000-$48000" value="$5000" />
              <CostItem label="$75000-$110000" value="$2500" />
              <CostItem label="$48001-$75000" value="$6000" />
              <CostItem label="More than $110001" value="$2300" />
              <CostItem label="Less than $5000" value="$1500" />
            </div>
          </div>
        </CardContent>
      </Card>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
      <Card className="mt-8">
        <CardContent className="pt-4">
          <div>
            <h3 className="font-medium mb-4">Social Economic Diversity</h3>
            {/* <h6 className="font-light mb-4">Race</h6> */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <CostItem label="White" value={`${university.diversityCulture.demographics.race.White}`} />
              <CostItem label="Asian" value={`${university.diversityCulture.demographics.race.Asian}`} />
              <CostItem label="Hispanic" value={`${university.diversityCulture.demographics.race.Hispanic}`} />
              <CostItem label="Black" value={`${university.diversityCulture.demographics.race.Black}`} />
              <CostItem label="Other" value={`${university.diversityCulture.demographics.race.Other}`} />
              
            </div>
          </div>
        </CardContent>
      </Card>
      
       <div className="mt-8">  
          <ApplicationFee/>
          </div>
      
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
      <div className="mt-8">
        <UndergraduateEnrollments/>
      </div>
      <Card className="mt-8">
        <CardContent className="pt-4">
          <div>
            <h3 className="font-medium mb-4">Scores</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <CostItem label="SAT Range" value={`${university.admissions.satRange}`} />
              <CostItem label="ACT Range" value={`${university.admissions.actRange}`} />
              <CostItem label="Average GPA" value={`${university.admissions.avgGPA}`} />
              <CostItem label="Acceptance Rate" value={`${university.admissions.acceptanceRate}`} />
              
            </div>
          </div>
        </CardContent>
      </Card>
      </div>
    </>
  )
}

interface CostItemProps {
  label: string
  value: string
}

function CostItem({ label, value }: CostItemProps) {
  return (
    <div className="p-4 border rounded-lg">
      <div className="text-sm text-muted-foreground mb-2">{label}</div>
      <div className="text-blue-600 text-xl font-semibold">{value}</div>
    </div>
  )
}

