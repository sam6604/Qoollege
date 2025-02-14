"use client"

import { Search } from "lucide-react"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Slider } from "@/components/ui/slider"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"

interface UniversityFiltersProps {
  filters: {
    search: string
    degreeTypes: string[]
    gradRate: { min: number; max: number }
    testScores: {
      act: { min: number; max: number }
      sat: { min: number; max: number }
    }
  }
  onChange: (newFilters: UniversityFiltersProps["filters"]) => void
}

export function UniversityFilters({ filters, onChange }: UniversityFiltersProps) {
  return (
    <div className="w-80 space-y-4">
      <div>
        <h3 className="flex items-center justify-between text-lg font-medium">
          Filters
          <button
            className="text-sm text-primary hover:underline"
            onClick={() =>
              onChange({
                search: "",
                degreeTypes: [],
                gradRate: { min: 0, max: 200 },
                testScores: {
                  act: { min: 0, max: 36 },
                  sat: { min: 400, max: 1600 },
                },
              })
            }
          >
            Clear Filters
          </button>
        </h3>
      </div>

      <div className="relative">
        <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search"
          className="pl-8"
          value={filters.search}
          onChange={(e) => onChange({ ...filters, search: e.target.value })}
        />
      </div>

      <Accordion type="multiple" defaultValue={["degree-type", "scores"]}>
        <AccordionItem value="degree-type">
          <AccordionTrigger>Degree Type</AccordionTrigger>
          <AccordionContent>
            <div className="space-y-2">
              {["Computer Science", "Software Engineering", "Arts & Media", "Business Administration"].map((degree) => (
                <div key={degree} className="flex items-center space-x-2">
                  <Checkbox
                    id={degree}
                    checked={filters.degreeTypes.includes(degree)}
                    onCheckedChange={(checked) => {
                      const newDegreeTypes = checked
                        ? [...filters.degreeTypes, degree]
                        : filters.degreeTypes.filter((d) => d !== degree)
                      onChange({ ...filters, degreeTypes: newDegreeTypes })
                    }}
                  />
                  <Label htmlFor={degree}>{degree}</Label>
                </div>
              ))}
            </div>
          </AccordionContent>
        </AccordionItem>

        <AccordionItem value="graduation-rate">
          <AccordionTrigger>Graduation Rate</AccordionTrigger>
          <AccordionContent>
            <div className="space-y-4">
              <Slider
                defaultValue={[filters.gradRate.min, filters.gradRate.max]}
                max={200}
                step={1}
                className="py-4"
                onValueChange={([min, max]) => onChange({ ...filters, gradRate: { min, max } })}
              />
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>0%</span>
                <span>200%</span>
              </div>
            </div>
          </AccordionContent>
        </AccordionItem>

        <AccordionItem value="scores">
          <AccordionTrigger>Test Scores</AccordionTrigger>
          <AccordionContent>
            <div className="space-y-4">
              <div>
                <Label>ACT Scores</Label>
                <Slider
                  defaultValue={[filters.testScores.act.min, filters.testScores.act.max]}
                  max={36}
                  step={1}
                  className="py-4"
                  onValueChange={([min, max]) =>
                    onChange({
                      ...filters,
                      testScores: { ...filters.testScores, act: { min, max } },
                    })
                  }
                />
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>0</span>
                  <span>36</span>
                </div>
              </div>
              <div>
                <Label>SAT Scores</Label>
                <Slider
                  defaultValue={[filters.testScores.sat.min, filters.testScores.sat.max]}
                  max={1600}
                  step={10}
                  className="py-4"
                  onValueChange={([min, max]) =>
                    onChange({
                      ...filters,
                      testScores: { ...filters.testScores, sat: { min, max } },
                    })
                  }
                />
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>400</span>
                  <span>1600</span>
                </div>
              </div>
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* Add similar accordion items for other filters */}
      </Accordion>
    </div>
  )
}

