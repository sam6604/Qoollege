"use client"

import * as React from "react"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { cn } from "@/lib/utils"
import { Calendar as CalendarIcon } from "lucide-react"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

const months = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
]

interface DayMonthPickerProps {
  date?: Date
  onChange?: (date: Date) => void
}

export function DayMonthPicker({ date = new Date(), onChange }: DayMonthPickerProps) {
  const [open, setOpen] = React.useState(false)
  const [month, setMonth] = React.useState<number>(date.getMonth())
  const [day, setDay] = React.useState<number>(date.getDate())

  // Update internal state when date prop changes
  React.useEffect(() => {
    setMonth(date.getMonth())
    setDay(date.getDate())
  }, [date])

  // Get number of days in the selected month, considering leap years
  const getDaysInMonth = (month: number, date: Date) => {
    // Use the actual year from the date to properly handle leap years
    return new Date(date.getFullYear(), month + 1, 0).getDate()
  }

  const daysInMonth = getDaysInMonth(month, date)

  const handleMonthChange = (newMonth: number) => {
    setMonth(newMonth)
    // Adjust day if exceeds new month's days
    const maxDays = getDaysInMonth(newMonth, date)
    const newDay = day > maxDays ? maxDays : day
    setDay(newDay)
    
    // Notify parent of date change
    const newDate = new Date(date)
    newDate.setMonth(newMonth)
    newDate.setDate(newDay)
    onChange?.(newDate)
  }

  const handleDayChange = (newDay: number) => {
    setDay(newDay)
    // Notify parent of date change
    const newDate = new Date(date)
    newDate.setMonth(month)
    newDate.setDate(newDay)
    onChange?.(newDate)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" className={cn("w-[280px] justify-start text-left font-normal")}>
          <CalendarIcon className="mr-2 h-4 w-4" />
          {`${months[month]} ${day}`}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-4 flex flex-row gap-4 items-center">
        <div className="flex flex-col gap-2">
          <label className="text-sm font-medium leading-none">
            Month
          </label>
          <Select
            value={month.toString()}
            onValueChange={(value) => handleMonthChange(parseInt(value))}
          >
            <SelectTrigger className="w-[140px]">
              <SelectValue placeholder="Select month" />
            </SelectTrigger>
            <SelectContent>
              {months.map((m, i) => (
                <SelectItem key={i} value={i.toString()}>
                  {m}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-2">
          <label className="text-sm font-medium leading-none">
            Day
          </label>
          <Select
            value={day.toString()}
            onValueChange={(value) => handleDayChange(parseInt(value))}
          >
            <SelectTrigger className="w-[140px]">
              <SelectValue placeholder="Select day" />
            </SelectTrigger>
            <SelectContent>
              {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((d) => (
                <SelectItem key={d} value={d.toString()}>
                  {d}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </PopoverContent>
    </Popover>
  )
}
