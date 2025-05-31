"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Input } from "./input";
import { DollarSign } from "lucide-react";

interface CurrencyInputProps
  extends Omit<
    React.InputHTMLAttributes<HTMLInputElement>,
    "value" | "onChange"
  > {
  value?: number | null;
  onChange?: (value: number | null) => void;
  className?: string;
}

export function CurrencyInput({
  value,
  onChange,
  className,
  disabled,
  ...props
}: CurrencyInputProps) {
  const formattedValue =
    value !== null && value !== undefined
      ? value.toLocaleString("en-US", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })
      : "";

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputValue = e.target.value.replace(/[^0-9.]/g, "");
    const numericValue = inputValue ? parseFloat(inputValue) : null;
    onChange?.(numericValue);
  };

  return (
    <div className="relative">
      <Input
        type="text"
        value={formattedValue}
        onChange={handleChange}
        className={cn("pr-8", className)}
        disabled={disabled}
        {...props}
      />
      <div className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">
        <DollarSign className="h-4 w-4" />
      </div>
    </div>
  );
}
