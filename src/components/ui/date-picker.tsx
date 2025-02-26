"use client"

import { format, getMonth, getYear, setMonth, setYear } from "date-fns"
import * as React from "react"

import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./select"
import { Button } from "./button"

interface DatePickerProps {
  selectedDate?: Date | null
  startYear?: number
  endYear?: number
  setDateFn: (date: Date) => void
  className?: string
  disabled?: boolean
}

export function DatePicker({
  selectedDate = null,
  startYear = getYear(new Date()) - 100,
  endYear = getYear(new Date()),
  setDateFn,
  className,
  disabled = false,
}: DatePickerProps) {
  const [date, setDate] = React.useState<Date | null>(selectedDate)
  const [open, setOpen] = React.useState(false)
  const [selectOpen, setSelectOpen] = React.useState(false)

  React.useEffect(() => {
    if (selectedDate) {
      setDate(selectedDate)
    }
  }, [selectedDate])

  const months = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ]
  const years = Array.from({ length: endYear - startYear + 1 }, (_, i) => startYear + i)

  const handleMonthChange = (month: string) => {
    if (date) {
      const newDate = setMonth(date, months.indexOf(month))
      setDate(newDate)
      setDateFn(newDate)
    } else {
      const newDate = setMonth(setYear(new Date(), endYear), months.indexOf(month))
      setDate(newDate)
      setDateFn(newDate)
    }
  }

  const handleYearChange = (year: string) => {
    if (date) {
      const newDate = setYear(date, Number.parseInt(year))
      setDate(newDate)
      setDateFn(newDate)
    } else {
      const newDate = setYear(setYear(new Date(), endYear), Number.parseInt(year))
      setDate(newDate)
      setDateFn(newDate)
    }
  }

  const handleSelect = (selectedData: Date | undefined) => {
    if (selectedData) {
      setDate(selectedData)
      setDateFn(selectedData)
      setOpen(false)
    }
  }

  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "Enter" || event.key === " ") {
      setOpen(true)
    }
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          className={`w-full justify-start text-left font-normal ${!date && "text-muted-foreground"} ${className}`}
          onClick={() => setOpen(true)}
          onKeyDown={handleKeyDown}
          disabled={disabled}
        >
          {date ? format(date, "PPP") : "Pick a date"}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <div className="flex justify-between p-2">
          <Select
            onValueChange={handleMonthChange}
            value={months[getMonth(date ?? setYear(new Date(), endYear))]}
            open={selectOpen}
            onOpenChange={setSelectOpen}
          >
            <SelectTrigger className="w-[110px]">
              <SelectValue placeholder="Month" />
            </SelectTrigger>
            <SelectContent>
              {months.map((month) => (
                <SelectItem key={month} value={month}>
                  {month}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select onValueChange={handleYearChange} value={getYear(date ?? setYear(new Date(), endYear)).toString()}>
            <SelectTrigger className="w-[110px]">
              <SelectValue placeholder="Year" />
            </SelectTrigger>
            <SelectContent>
              {years.map((year) => (
                <SelectItem key={year} value={year.toString()}>
                  {year}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Calendar
          mode="single"
          selected={date ?? setYear(new Date(), endYear)}
          onSelect={handleSelect}
          month={date ?? setYear(new Date(), endYear)}
          initialFocus
          disabled={{ after: new Date(endYear, 11, 31) }}
          fromYear={startYear}
          toYear={endYear}
        />
      </PopoverContent>
    </Popover>
  )
}

