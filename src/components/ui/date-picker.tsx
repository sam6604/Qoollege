"use client";

import { format, getMonth, getYear, setMonth, setYear } from "date-fns";
import * as React from "react";

import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./select";
import { Button } from "./button";

interface DatePickerProps {
  selectedDate?: Date | null;
  startYear?: number;
  endYear?: number;
  setDateFn: (date: Date) => void;
  className?: string;
  disabled?: boolean;
  maxDate?: Date;
}

export function DatePicker({
  selectedDate = null,
  startYear = getYear(new Date()) - 100,
  endYear = getYear(new Date()),
  setDateFn,
  className,
  disabled = false,
  maxDate,
}: DatePickerProps) {
  const [date, setDate] = React.useState<Date | null>(selectedDate);
  const [open, setOpen] = React.useState(false);
  const [selectOpen, setSelectOpen] = React.useState(false);
  // Add a separate state for the current month to ensure navigation works
  const [currentMonth, setCurrentMonth] = React.useState<Date>(
    date && !isNaN(date.getTime())
      ? date
      : new Date(endYear, getMonth(new Date()), 1)
  );

  React.useEffect(() => {
    if (selectedDate && !isNaN(selectedDate.getTime())) {
      setDate(selectedDate);
      setCurrentMonth(selectedDate);
    }
  }, [selectedDate]);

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
  ];
  const years = Array.from(
    { length: endYear - startYear + 1 },
    (_, i) => startYear + i
  ).reverse(); // Display years in descending order

  const handleMonthChange = (month: string) => {
    if (date) {
      const newDate = setMonth(date, months.indexOf(month));
      setDate(newDate);
      setCurrentMonth(newDate);
      setDateFn(newDate);
    } else {
      const newDate = setMonth(
        setYear(new Date(), endYear),
        months.indexOf(month)
      );
      setDate(newDate);
      setCurrentMonth(newDate);
      setDateFn(newDate);
    }
  };

  const handleYearChange = (year: string) => {
    if (date) {
      const newDate = setYear(date, Number.parseInt(year));
      setDate(newDate);
      setCurrentMonth(newDate);
      setDateFn(newDate);
    } else {
      const newDate = setYear(new Date(), Number.parseInt(year));
      setDate(newDate);
      setCurrentMonth(newDate);
      setDateFn(newDate);
    }
  };

  const handleSelect = (selectedDate: Date | undefined) => {
    if (selectedDate) {
      setDate(selectedDate);
      setCurrentMonth(selectedDate);
      setDateFn(selectedDate);
      setOpen(false);
    }
  };

  // Add handler for month navigation
  const handleMonthNavigation = (month: Date) => {
    setCurrentMonth(month);

    // Update select dropdowns to match the navigated month
    if (
      getMonth(month) !== getMonth(date || new Date()) ||
      getYear(month) !== getYear(date || new Date())
    ) {
      // Only update selects, don't change the selected date
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "Enter" || event.key === " ") {
      setOpen(true);
    }
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          className={`w-full justify-start text-left font-normal rounded-md dark:bg-background/40 bg-background ${
            !date && "text-muted-foreground"
          } ${className}`}
          onClick={() => setOpen(true)}
          onKeyDown={handleKeyDown}
          disabled={disabled}
        >
          {date && !isNaN(date.getTime())
            ? format(date, "PPP")
            : disabled
              ? ""
              : "Pick a date"}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0 bg-background" align="start">
        <div className="flex justify-between p-2">
          <Select
            onValueChange={handleMonthChange}
            value={months[getMonth(currentMonth)]}
            open={selectOpen}
            onOpenChange={setSelectOpen}
          >
            <SelectTrigger className="w-[110px]">
              <SelectValue placeholder="Month" />
            </SelectTrigger>
            <SelectContent>
              {months.map((month, index) => {
                const isFutureMonth =
                  maxDate &&
                  getYear(currentMonth) === getYear(maxDate) &&
                  index > getMonth(maxDate);
                return (
                  <SelectItem
                    key={month}
                    value={month}
                    disabled={isFutureMonth}
                  >
                    {month}
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>
          <Select
            onValueChange={handleYearChange}
            value={getYear(currentMonth).toString()}
          >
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
          selected={date || undefined}
          onSelect={handleSelect}
          month={currentMonth}
          onMonthChange={handleMonthNavigation}
          initialFocus
          disabled={maxDate ? (date) => date > maxDate : undefined}
          fromYear={startYear}
          toYear={endYear}
        />
      </PopoverContent>
    </Popover>
  );
}
