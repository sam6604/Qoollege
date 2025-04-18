"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Pencil, Plus } from 'lucide-react'
import type { University, Program } from "@/types/admin-universtiy"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

interface ProgramsTabProps {
    university: University
    updateUniversityArrayData: <K extends keyof University>(
        section: K,
        value: University[K][keyof University[K]]
    ) => void
    onSave: () => Promise<void>
    hasChanges: boolean
    isSaving: boolean
}

// Default empty program generator
const getEmptyProgram = (): Partial<Program> => ({
    title: "",
    designation: "",
    level: 0,
    field: "",
    duration: null,
    credits: null,
    cost_per_credit: {
        in_state: null,
        out_of_state: null,
    },
})

export default function ProgramsTab({
    university,
    updateUniversityArrayData,
    onSave,
    hasChanges,
    isSaving,
}: ProgramsTabProps) {
    const [newProgram, setNewProgram] = useState<Partial<Program>>(getEmptyProgram())
    const [editingProgramId, setEditingProgramId] = useState<number | null>(null)
    const [showAddForm, setShowAddForm] = useState(false)

    const updatePrograms = (programs: Program[]) => {
        updateUniversityArrayData("programs", programs as any)
    }

    const handleShowAddForm = () => {
        setNewProgram(getEmptyProgram())
        setEditingProgramId(null)
        setShowAddForm(true)
    }

    const loadProgramForEdit = (program: Program) => {
        setNewProgram({ ...program })
        setEditingProgramId(program.id)
        setShowAddForm(true)
    }

    const addOrUpdateProgram = async () => {
        if (!newProgram.title || !newProgram.field) return

        const programs = university.programs ?? []
        let updatedPrograms: Program[]
        if (editingProgramId !== null) {
            updatedPrograms = programs.map((program) =>
                program.id === editingProgramId
                    ? {
                        ...program,
                        ...newProgram,
                        cost_per_credit: {
                            in_state: newProgram.cost_per_credit?.in_state ?? null,
                            out_of_state: newProgram.cost_per_credit?.out_of_state ?? null,
                        },
                    }
                    : program
            );
        } else {
            const newId = Date.now()
            const programToAdd: Program = {
                ...getEmptyProgram(),
                ...newProgram,
                id: newId,
                cost_per_credit: {
                    in_state: newProgram.cost_per_credit?.in_state ?? null,
                    out_of_state: newProgram.cost_per_credit?.out_of_state ?? null,
                },
            } as Program
            updatedPrograms = [...programs, programToAdd]
        }


        updatePrograms(updatedPrograms)

        try {
            await onSave(); // ✅ Save after update
        } catch (error) {
            console.error("Save failed:", error);
        }

        setNewProgram(getEmptyProgram())
        setEditingProgramId(null)
        setShowAddForm(false)
    }

    const handleInputChange = (field: keyof Program, value: any) => {
        setNewProgram(prev => ({ ...prev, [field]: value }))
    }

    const handleCostChange = (
        field: keyof Program["cost_per_credit"],
        value: number | null
    ) => {
        setNewProgram((prev) => ({
            ...prev,
            cost_per_credit: {
                in_state: prev.cost_per_credit?.in_state ?? null,
                out_of_state: prev.cost_per_credit?.out_of_state ?? null,
                [field]: value,
            },
        }));
    };

    const programs = Array.isArray(university.programs) ? university.programs : [];
    console.log("Programs:", programs);


    return (
        <div className="space-y-4">
            <div className="flex w-full gap-5">
                {/* Left side – List of Programs */}
                <div className="w-[30%] space-y-4">
                    <div className="flex w-full justify-between">
                        <h3 className="text-center text-md font-semibold">Programs</h3>
                        <Button size="icon" className="h-6 w-6" onClick={handleShowAddForm}>
                            <Plus className="h-3 w-3" />
                        </Button>
                    </div>
                    <ScrollArea className="h-96 w-full mt-2 rounded-md border pb-4">
                        <div className="flex flex-col gap-2 p-2">
                            {programs.map((program) => (
                                <div key={program.id} className="flex justify-between items-center gap-2 p-1 rounded">
                                    <Tooltip delayDuration={300}>
                                        <TooltipTrigger asChild>
                                            <Button variant="ghost" className="flex-1 w-14 text-xs justify-start truncate">
                                                <span className="truncate w-full text-left">{program.title}</span>
                                            </Button>
                                        </TooltipTrigger>
                                        <TooltipContent>
                                            <p className="text-xs">{program.title}</p>
                                        </TooltipContent>
                                    </Tooltip>
                                    <Tooltip delayDuration={300}>
                                        <TooltipTrigger asChild>
                                            <Button variant="ghost" size="icon" className="h-6 w-6 shrink-0" onClick={() => loadProgramForEdit(program)}>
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

                {/* Right side – Add/Edit Form */}
                {showAddForm && (
                    <Card className="w-[70%]">
                        <CardContent className="pt-4 space-y-4">
                            <h3 className="text-md font-medium">
                                {editingProgramId !== null ? "Edit Program" : "Add New Program"}
                            </h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <InputGroup label="Program Title" id="title" value={newProgram.title} onChange={v => handleInputChange("title", v)} />
                                <InputGroup label="Designation" id="designation" value={newProgram.designation} onChange={v => handleInputChange("designation", v)} />
                                <div className="grid gap-2">
                                    <Label className="text-xs" htmlFor="level">Level</Label>
                                    <Select value={newProgram.level?.toString() || ""} onValueChange={v => handleInputChange("level", parseInt(v))}>
                                        <SelectTrigger className="text-xs h-8" id="level">
                                            <SelectValue placeholder="Select program level" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {[1, 2, 3].map(level => (
                                                <SelectItem key={level} value={level.toString()}>{level}</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                                <InputGroup label="Field" id="field" value={newProgram.field} onChange={v => handleInputChange("field", v)} />
                                <InputGroup label="Duration" id="duration" value={newProgram.duration} onChange={v => handleInputChange("duration", v)} />
                                <InputGroup label="Credits" id="credits" type="number" value={newProgram.credits} onChange={v => handleInputChange("credits", v ? parseInt(v) : null)} />
                                <InputGroup label="In-State Cost Per Credit" id="cost-in-state" type="number" value={newProgram.cost_per_credit?.in_state?.toString() || ""} onChange={v => handleCostChange("in_state", v ? parseInt(v) : null)} />
                                <InputGroup label="Out-of-State Cost Per Credit" id="cost-out-of-state" type="number" value={newProgram.cost_per_credit?.out_of_state?.toString() || ""} onChange={v => handleCostChange("out_of_state", v ? parseInt(v) : null)} />
                            </div>

                            <div className="flex justify-end space-x-2 pt-2">
                                <Button variant="outline" onClick={() => {
                                    setShowAddForm(false)
                                    setEditingProgramId(null)
                                }}>
                                    Cancel
                                </Button>
                                <Button onClick={addOrUpdateProgram} disabled={isSaving || !newProgram.title || !newProgram.field}>
                                    {editingProgramId !== null ? "Update Program" : "Add Program"}
                                </Button>
                            </div>
                        </CardContent>
                    </Card>
                )}
            </div>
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
