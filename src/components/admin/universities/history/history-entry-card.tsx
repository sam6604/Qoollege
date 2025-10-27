"use client";

import { useState } from "react";
import type { UniversityHistoryEntry } from "@/types/university-history";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ChevronDown, ChevronUp, Plus, Minus, Pencil, Trash2 } from "lucide-react";
import { getRelativeTime, formatValueForDisplay } from "@/lib/utils/history-helpers";
import { getFieldDisplayName, getLevelDisplayName } from "@/lib/utils/field-display-names";

interface HistoryEntryCardProps {
  entry: UniversityHistoryEntry;
}

const getChangeTypeColor = (changeType: string) => {
  switch (changeType) {
    case "STATUS_CHANGE":
      return "bg-blue-100 text-blue-800 border-blue-300";
    case "PROGRAM_ADD":
    case "ATHLETICS_ADD":
    case "EXTRACURRICULARS_ADD":
    case "UNIVERSITY_UPDATE":
      return "bg-green-100 text-green-800 border-green-300";
    case "PROGRAM_UPDATE":
    case "ATHLETICS_UPDATE":
    case "EXTRACURRICULARS_UPDATE":
      return "bg-amber-100 text-amber-800 border-amber-300";
    case "PROGRAM_DELETE":
    case "ATHLETICS_DELETE":
    case "EXTRACURRICULARS_DELETE":
      return "bg-red-100 text-red-800 border-red-300";
    default:
      return "bg-gray-100 text-gray-800 border-gray-300";
  }
};

const getChangeTypeIcon = (changeType: string) => {
  if (changeType.includes("ADD")) return <Plus className="h-4 w-4" />;
  if (changeType.includes("DELETE")) return <Trash2 className="h-4 w-4" />;
  return <Pencil className="h-4 w-4" />;
};

const formatChangeType = (changeType: string) => {
  return changeType
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase());
};

export function HistoryEntryCard({ entry }: HistoryEntryCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const fieldCount = Object.keys(entry.fieldChanges).length;
  
  // Format date in client's timezone and locale
  const formatDateTime = (dateString: string) => {
    // PostgreSQL timestamp without timezone is returned as a string without 'Z'
    // We need to explicitly tell JavaScript to treat it as UTC
    const date = new Date(dateString.endsWith('Z') ? dateString : dateString + 'Z');
    return date.toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
  };

  return (
    <Card className="w-full border">
      <CardContent className="p-0">
        {/* Header */}
        <div
          className="flex items-center justify-between p-4 cursor-pointer hover:bg-gray-50 transition-colors"
          onClick={() => setIsExpanded(!isExpanded)}
        >
          <div className="flex items-center gap-4 flex-1 min-w-0">
            {/* Icon and Badge */}
            <div className="flex items-center gap-2">
              <Badge
                variant="outline"
                className={`${getChangeTypeColor(entry.changeType)} flex items-center gap-1`}
              >
                {getChangeTypeIcon(entry.changeType)}
                {formatChangeType(entry.changeType)}
              </Badge>
            </div>

            {/* Summary */}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-gray-900 truncate">
                {(() => {
                  // Special handling for program DELETE operations
                  if (entry.changeType === "PROGRAM_DELETE") {
                    return `Deleted program: ${entry.metadata?.title || "Unknown"}`;
                  }
                  
                  // Special handling for program ADD operations
                  if (entry.changeType === "PROGRAM_ADD") {
                    return `Added program: ${entry.metadata?.title || "Unknown"}`;
                  }
                  
                  // Special handling for athletics operations
                  if (entry.changeType === "ATHLETICS_DELETE") {
                    return `Deleted athletic: ${entry.metadata?.title || "Unknown"}`;
                  }
                  if (entry.changeType === "ATHLETICS_ADD") {
                    return `Added athletic: ${entry.metadata?.title || "Unknown"}`;
                  }
                  if (entry.changeType === "ATHLETICS_UPDATE") {
                    const changedFields = Object.keys(entry.fieldChanges);
                    if (changedFields.length === 1) {
                      return `Updated athletic: ${entry.metadata?.title || "Unknown"} - ${getFieldDisplayName(changedFields[0])} changed`;
                    }
                    return `Updated athletic: ${entry.metadata?.title || "Unknown"} - ${changedFields.length} fields`;
                  }
                  
                  // Special handling for extracurriculars operations
                  if (entry.changeType === "EXTRACURRICULARS_DELETE") {
                    return `Deleted extracurricular: ${entry.metadata?.title || "Unknown"}`;
                  }
                  if (entry.changeType === "EXTRACURRICULARS_ADD") {
                    return `Added extracurricular: ${entry.metadata?.title || "Unknown"}`;
                  }
                  if (entry.changeType === "EXTRACURRICULARS_UPDATE") {
                    return `Updated extracurricular: ${entry.metadata?.title || "Unknown"} - Title changed`;
                  }
                  
                  // Special handling for pricing rule changes
                  if (entry.changeType === "PRICING_RULE_DELETE") {
                    const pricingType = entry.metadata?.pricingType || "CPC";
                    const degreeType = entry.metadata?.designationDisplay;
                    const isDefault = entry.metadata?.isDefault === true;
                    
                    if (isDefault) {
                      return `Deleted default ${pricingType === "FLAT_FEE" ? "flat fee" : "cost per credit"} pricing`;
                    } else if (degreeType) {
                      return `Deleted ${degreeType} ${pricingType === "FLAT_FEE" ? "flat fee" : "cost per credit"} override`;
                    }
                    return `Deleted pricing rule`;
                  }
                  
                  if (entry.changeType === "PRICING_RULE_ADD") {
                    const pricingType = entry.metadata?.pricingType || "CPC";
                    const degreeType = entry.metadata?.designationDisplay;
                    
                    if (degreeType) {
                      return `Added ${degreeType} ${pricingType === "FLAT_FEE" ? "flat fee" : "cost per credit"} override`;
                    }
                    return `Added pricing rule`;
                  }
                  
                  if (entry.changeType === "PRICING_RULE_UPDATE") {
                    const pricingType = entry.metadata?.pricingType || "CPC";
                    const isDefault = entry.metadata?.isDefault === true;
                    const degreeType = entry.metadata?.designationDisplay || entry.metadata?.designation;
                    const pricingTypeName = pricingType === "FLAT_FEE" ? "flat fee" : "cost per credit";
                    
                    if (isDefault) {
                      const fieldCount = Object.keys(entry.fieldChanges).length;
                      return `Updated default ${pricingTypeName} pricing${fieldCount > 0 ? ` - ${fieldCount} field${fieldCount > 1 ? 's' : ''}` : ''}`;
                    } else if (degreeType) {
                      const fieldCount = Object.keys(entry.fieldChanges).length;
                      return `Updated ${degreeType} ${pricingTypeName} override${fieldCount > 0 ? ` - ${fieldCount} field${fieldCount > 1 ? 's' : ''}` : ''}`;
                    }
                    
                    return `Updated pricing rule`;
                  }
                  
                  const fieldName = Object.keys(entry.fieldChanges)[0];
                  
                  return fieldCount === 1
                    ? `Changed ${getFieldDisplayName(fieldName)}`
                    : `Updated ${fieldCount} fields`;
                })()}
              </p>
              <div className="flex items-center gap-4 text-xs text-gray-500 mt-1">
                <span>
                  {entry.userName || entry.userEmail || "Unknown user"}
                </span>
                <span>•</span>
                <span>{getRelativeTime(entry.createdAt)}</span>
                <span>•</span>
                <span>{formatDateTime(entry.createdAt)}</span>
              </div>
            </div>
          </div>

          {/* Expand/Collapse Button */}
          <Button variant="ghost" size="sm" className="shrink-0">
            {isExpanded ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </Button>
        </div>

        {/* Expandable Content */}
        {isExpanded && (
          <div className="border-t bg-gray-50">
            <div className="p-4">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[30%]">Field</TableHead>
                    <TableHead className="w-[35%]">Old Value</TableHead>
                    <TableHead className="w-[35%]">New Value</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {Object.entries(entry.fieldChanges).map(([field, change]) => {
                    // Special formatting for program level field
                    const formatValue = (value: any) => {
                      if (field === "level" && typeof value === "number") {
                        return getLevelDisplayName(value);
                      }
                      return formatValueForDisplay(value);
                    };

                    return (
                      <TableRow key={field}>
                        <TableCell className="font-medium">
                          {getFieldDisplayName(field)}
                        </TableCell>
                        <TableCell className="font-mono text-sm">
                          <div className="max-w-md truncate">
                            {formatValue(change.old)}
                          </div>
                        </TableCell>
                        <TableCell className="font-mono text-sm">
                          <div className="max-w-md truncate">
                            {formatValue(change.new)}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

