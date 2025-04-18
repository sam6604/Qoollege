"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Pencil, Plus, Trash } from 'lucide-react'
import type { University, Athletic, Extracurricular } from "@/types/admin-universtiy"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

interface CampusLifeTabProps {
  university: University
  updateUniversityArrayData: <K extends keyof University>(
    section: K,
    value: University[K][keyof University[K]]
  ) => void
  onSave: () => Promise<void>
  hasChanges: boolean
  isSaving: boolean
}

const getEmptyAthletic = (): Partial<Athletic> => ({
  title: "",
  gender: "",
  division: "",
  div_num: 0,
})
const getEmptyExtraCurricular = (): Partial<Extracurricular> => ({
  title: "",
  type: "",
})

export default function CampusLifeTab({
  university,
  updateUniversityArrayData,
  onSave,
  hasChanges,
  isSaving,
}: CampusLifeTabProps) {

  const [activeSubTab, setActiveSubTab] = useState("athletics")
  const [newAthletic, setNewAthletic] = useState<Partial<Athletic>>(getEmptyAthletic())
  const [newExtracurricular, setNewExtracurricular] = useState<Partial<Extracurricular>>(getEmptyExtraCurricular())
  const [editingAthleticId, setEditingAthleticId] = useState<number | null>(null)
  const [editingExtraCurricularId, setEditingExtraCurricularId] = useState<number | null>(null)
  const [showAddForm, setShowAddForm] = useState(false)

  // Helper functions to update athletics and extracurriculars
  const updateAthletics = (athletics: Athletic[]) => {
    updateUniversityArrayData("athletics", athletics as any)
  }

  const updateExtracurriculars = (extracurriculars: Extracurricular[]) => {
    updateUniversityArrayData("extracurriculars", extracurriculars as any)
  }

  const handleShowAddSport = () => {
    setShowAddForm(true)
    setNewAthletic(getEmptyAthletic())
    setEditingAthleticId(null)
  }

  const handleShowAddExtraCurricular = () => {
    setShowAddForm(true)
    setNewExtracurricular(getEmptyExtraCurricular())
    setEditingExtraCurricularId(null)
  }

  const loadSportForEdit = (sport: Athletic) => {
    setNewAthletic(sport)
    setEditingAthleticId(sport.id)
    setShowAddForm(true)
  }

  const loadCurricularForEdit = (curricular: Extracurricular) => {
    setNewExtracurricular(curricular)
    setEditingExtraCurricularId(curricular.id)
    setShowAddForm(true)
  }

  // Add a new athletic program
  const addOrUpdateAthletic = async () => {
    if (!newAthletic.title || !newAthletic.division) return

    const sports = university.athletics ?? []
    let updatedSports: Athletic[]
    if (editingAthleticId !== null) {
      updatedSports = sports.map((sport) =>
        sport.id === editingAthleticId ?
          {
            ...sport,
            ...newAthletic,
          } : sport
      )
    } else {
      const newId = Date.now()
      const SportsToAdd: Athletic = {
        ...getEmptyAthletic(),
        ...newAthletic,
        id: newId,
      } as Athletic
      updatedSports = [...sports, SportsToAdd]
    }

    updateAthletics(updatedSports)

    try {
      await onSave(); // ✅ Save after update
    } catch (error) {
      console.error("Save failed:", error);
    }

    setNewAthletic(getEmptyAthletic())
    setEditingAthleticId(null)
    setShowAddForm(false)
  }

  const addOrUpdateExtraCurriculars = async () => {
    if (!newExtracurricular.title || !newExtracurricular.type) return

    const extraCurricular = university.extracurriculars ?? []
    let updatedExtracurriculars: Extracurricular[]
    if (editingExtraCurricularId !== null) {
      updatedExtracurriculars = extraCurricular.map((extCurricular) =>
        extCurricular.id === editingAthleticId ?
          {
            ...extCurricular,
            ...newAthletic,
          } : extCurricular
      )
    } else {
      const newId = Date.now()
      const ExtraCurricularToAdd: Extracurricular = {
        ...getEmptyExtraCurricular(),
        ...newExtracurricular,
        id: newId,
      } as Extracurricular
      updatedExtracurriculars = [...extraCurricular, ExtraCurricularToAdd]
    }

    updateExtracurriculars(updatedExtracurriculars)

    try {
      await onSave(); // ✅ Save after update
    } catch (error) {
      console.error("Save failed:", error);
    }

    setNewExtracurricular(getEmptyExtraCurricular())
    setEditingExtraCurricularId(null)
    setShowAddForm(false)
  }

  // Add a new extracurricular activity
  const addExtracurricular = () => {
    if (!newExtracurricular.title || !newExtracurricular.type) return

    const extracurricularToAdd: Extracurricular = {
      id: Date.now(), // Generate a temporary ID
      title: newExtracurricular.title || "",
      type: newExtracurricular.type || "",
    }

    const updatedExtracurriculars = [...university.extracurriculars, extracurricularToAdd]
    updateExtracurriculars(updatedExtracurriculars)

    // Reset the form
    setNewExtracurricular({
      title: "",
      type: "",
    })
  }

  const handleAthleticInputChange = (field: keyof Athletic, value: any) => {
    setNewAthletic(prev => ({ ...prev, [field]: value }))
  }
  const handleExtracurricularInputChange = (field: keyof Extracurricular, value: any) => {
    setNewExtracurricular(prev => ({ ...prev, [field]: value }))
  }

  const athletics = Array.isArray(university.athletics) ? university.athletics : [];
  console.log("Athletics:", athletics);

  const extracurriculars = Array.isArray(university.extracurriculars) ? university.extracurriculars : [];
  console.log("extracurriculars:", extracurriculars);

  return (
    <div className="space-y-4">
      <Tabs value={activeSubTab} onValueChange={setActiveSubTab}>
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="athletics">Athletics</TabsTrigger>
          <TabsTrigger value="extracurriculars">Extracurriculars</TabsTrigger>
        </TabsList>

        <TabsContent value="athletics" className="space-y-4 pt-4">

          <div className="flex w-full gap-5">
            <div className="w-[30%] space-y-4">
              <div className="flex w-full justify-between">
                <h3 className="text-center text-md font-semibold">Athletics</h3>
                <Button size="icon" className="h-6 w-6" onClick={handleShowAddSport}>
                  <Plus className="h-3 w-3" />
                </Button>
              </div>
              <ScrollArea className="h-96 mt-2 w-full rounded-md border pb-4">
                <div className="flex flex-col gap-2 p-2">
                  {athletics.map((sport: Athletic) => (
                    <div key={sport.id} className="flex items-center gap-3">
                      <Tooltip delayDuration={300}>
                        <TooltipTrigger asChild>
                          <Button variant="ghost" className="w-5/6 text-xs justify-start">
                            <span className="truncate w-full text-left">{sport.title}</span>
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>
                          <p className="text-xs">{sport.title}</p>
                        </TooltipContent>
                      </Tooltip>
                      <Tooltip delayDuration={300}>
                        <TooltipTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => loadSportForEdit(sport)}>
                            <Pencil className="h-3 w-3" />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>
                          <p className="text-xs">Edit program</p>
                        </TooltipContent>
                      </Tooltip>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </div>

            {
              showAddForm && (
                <Card className="w-[70%]">
                  <CardContent className="pt-4">
                    <div className="space-y-4">
                      <h3 className="text-md font-medium">
                        {editingAthleticId !== null ? "Edit Athletic Program" : "Add Athletic Program"}
                      </h3>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <InputGroup label="Program Title" id="athletic-title" value={(newAthletic.title || "")} onChange={v => handleAthleticInputChange("title", v)} />

                        <div className="grid gap-2">
                          <Label className="text-xs" htmlFor="athletic-gender">Gender</Label>
                          <Select
                            value={newAthletic.gender || "male"}
                            onValueChange={(value) => setNewAthletic({ ...newAthletic, gender: value })}
                          >
                            <SelectTrigger className="text-xs h-8" id="athletic-gender">
                              <SelectValue placeholder="Select gender" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="Male">Male</SelectItem>
                              <SelectItem value="Female">Female</SelectItem>
                              <SelectItem value="Coed">Co-ed</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        <InputGroup label="Division" id="athletic-division" value={newAthletic.division} onChange={v => handleAthleticInputChange("division", v)} />

                        <div className="grid gap-2">
                          <Label className="text-xs" htmlFor="athletic-div-num">Division Number</Label>
                          <Select
                            value={newAthletic.div_num?.toString() || "1"}
                            onValueChange={(value) => setNewAthletic({ ...newAthletic, div_num: parseInt(value) })}
                          >
                            <SelectTrigger className="text-xs h-8" id="athletic-div-num">
                              <SelectValue placeholder="Select division number" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="1">1</SelectItem>
                              <SelectItem value="2">2</SelectItem>
                              <SelectItem value="3">3</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>

                      <div className="flex justify-end space-x-2 pt-2">
                        <Button variant="outline" onClick={() => {
                          setShowAddForm(false)
                          setEditingAthleticId(null)
                        }}>
                          Cancel
                        </Button>
                        <Button
                          onClick={addOrUpdateAthletic}
                          disabled={isSaving || !newAthletic.title || !newAthletic.division}
                        >
                          {editingAthleticId !== null ? "Update Athletic Program" : "Add Athletic Program"}
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )
            }
          </div>
        </TabsContent>

        <TabsContent value="extracurriculars" className="space-y-4 pt-4">
          <div className="flex w-full gap-5">
            <div className="w-[30%] space-y-4">
              <div className="flex w-full justify-between">
                <h3 className="text-center text-md font-semibold">Extra Curriculars</h3>
                <Button size="icon" className="h-6 w-6" onClick={handleShowAddExtraCurricular}>
                  <Plus className="h-3 w-3" />
                </Button>
              </div>
              <ScrollArea className="h-96 mt-2 w-full rounded-md border pb-4">
                <div className="flex flex-col gap-2 p-2">
                  {extracurriculars.map((curricular: Extracurricular) => (
                    <div key={curricular.id} className="flex items-center gap-3">
                      <Tooltip delayDuration={300}>
                        <TooltipTrigger asChild>
                          <Button variant="ghost" className="flex-1 w-14 text-xs justify-start">
                            <span className="truncate w-full  text-left">{curricular.title}</span>
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>
                          <p className="text-xs">{curricular.title}</p>
                        </TooltipContent>
                      </Tooltip>
                      <Tooltip delayDuration={300}>
                        <TooltipTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => loadCurricularForEdit(curricular)}>
                            <Pencil className="h-3 w-3" />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>
                          <p className="text-xs">Edit program</p>
                        </TooltipContent>
                      </Tooltip>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </div>

            {
              showAddForm && (
                <Card className="w-[70%]">
                  <CardContent className="pt-4">
                    <div className="space-y-4">
                      <h3 className="text-md font-medium">
                        {editingExtraCurricularId !== null ? "Edit Extracurricular" : "Add Extracurricular"}
                      </h3>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <InputGroup label="Activity Title" id="extracurricular-title" value={(newExtracurricular.title || "")} onChange={v => handleExtracurricularInputChange("title", v)} />

                        <div className="grid gap-2">
                          <Label className="text-xs" htmlFor="extracurricular-type">Activity Type</Label>
                          <Select
                            value={newExtracurricular.type || ""}
                            onValueChange={(value) => setNewExtracurricular({ ...newExtracurricular, type: value })}
                          >
                            <SelectTrigger className="text-xs h-8" id="extracurricular-type">
                              <SelectValue placeholder="Select activity type" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="Club">Club</SelectItem>
                              <SelectItem value="Organization">Organization</SelectItem>
                              <SelectItem value="Greek">Greek Life</SelectItem>
                              <SelectItem value="aArts">Arts & Culture</SelectItem>
                              <SelectItem value="Service">Community Service</SelectItem>
                              <SelectItem value="Academic">Academic</SelectItem>
                              <SelectItem value="Other">Other</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>

                      <div className="flex justify-end space-x-2 pt-2">
                        <Button variant="outline" onClick={() => {
                          setShowAddForm(false)
                          setEditingExtraCurricularId(null)
                        }}>
                          Cancel
                        </Button>
                        <Button
                          onClick={addOrUpdateExtraCurriculars}
                          disabled={isSaving || !newExtracurricular.title || !newExtracurricular.type}
                        >
                          {editingExtraCurricularId !== null ? "Edit Extracurricular" : "Add Extracurricular"}
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )
            }
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}


// Reusable input group component
function InputGroup({ label, id, value, onChange, type = "text" }: {
  label: string,
  id: string,
  value: string | number | null | undefined,
  onChange: (val: string) => void,
  type?: string
}) {
  return (
    <div className="grid gap-2">
      <Label className="text-xs" htmlFor={id}>{label}</Label>
      <Input
        id={id}
        className="text-xs h-8"
        type={type}
        value={value?.toString() || ""}
        onChange={(e) => onChange(e.target.value)}
        placeholder={`Enter ${label.toLowerCase()}`}
      />
    </div>
  )
}