"use client";

import {
  type ColumnDef,
  flexRender,
  getCoreRowModel,
  useReactTable,
  type SortingState,
  getSortedRowModel,
  type ColumnFiltersState,
  getFilteredRowModel,
  type RowSelectionState,
  type OnChangeFn,
} from "@tanstack/react-table";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Search,
  Filter,
  Check,
  X,
  MapPin,
  UserRound,
  Medal,
  GraduationCap,
  University,
  Tags,
  Users,
} from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { UniversityStatesResponse } from "@/types/admin-universtiy";
import { Badge } from "@/components/ui/badge";

// Status option interface
interface StatusOption {
  value: string;
  label: string;
  checked: boolean;
}

interface AssigneeOption {
  value: string;
  label: string;
  email: string;
  universityCount: number;
  checked: boolean;
}

interface StateOption {
  value: string;
  label: string;
  checked: boolean;
  published: number;
  ready: number;
}

interface AdminUniversityTableProps<TData, TValue> {
  columns: ColumnDef<TData, TValue>[];
  data: TData[];
  onSearch?: (value: string) => void;
  searchValue?: string;
  totalCount?: number;
  // New props for status filter
  stateOptions: StateOption[];
  handleStateFilterChange: (value: string, checked: boolean) => void;
  clearStateFilters: () => void;
  groupOptions: StatusOption[];
  handleGroupFilterChange: (value: string) => void;
  clearGroupFilters: () => void;
  internalTagOptions: StatusOption[];
  handleInternalTagFilterChange: (value: string, checked: boolean) => void;
  clearInternalTagFilters: () => void;
  internalTagFilterOpen: boolean;
  setInternalTagFilterOpen: (open: boolean) => void;
  internalTagFilterSearch: string;
  setInternalTagFilterSearch: (search: string) => void;
  assigneeOptions: AssigneeOption[];
  handleAssigneeFilterChange: (value: string, checked: boolean) => void;
  clearAssigneeFilters: () => void;
  assigneeFilterOpen: boolean;
  setAssigneeFilterOpen: (open: boolean) => void;
  stateFilterOpen: boolean;
  setStateFilterOpen: (open: boolean) => void;
  groupFilterOpen: boolean;
  setGroupFilterOpen: (open: boolean) => void;
  programsOptions: StatusOption[];
  programsFilterOpen: boolean;
  setProgramsFilterOpen: (open: boolean) => void;
  handleProgramsFilterChange: (value: string, checked: boolean) => void;
  clearProgramsFilters: () => void;
  athleticsOptions: StatusOption[];
  athleticsFilterOpen: boolean;
  setAthleticsFilterOpen: (open: boolean) => void;
  handleAthleticsFilterChange: (value: string, checked: boolean) => void;
  clearAthleticsFilters: () => void;
  genderOptions: StatusOption[];
  genderFilterOpen: boolean;
  setGenderFilterOpen: (open: boolean) => void;
  handleGenderFilterChange: (value: string, checked: boolean) => void;
  clearGenderFilters: () => void;
  statusOptions: StatusOption[];
  statusFilterOpen: boolean;
  setStatusFilterOpen: (open: boolean) => void;
  statusFilterSearch: string;
  setStatusFilterSearch: (search: string) => void;
  handleStatusFilterChange: (value: string, checked: boolean) => void;
  clearStatusFilters: () => void;
  clearAllFilters: () => void;
  getFilteredStatusOptions: () => StatusOption[];
  getFilteredInternalTagOptions: () => StatusOption[];
  activeFiltersCount: number;
  rowSelection: RowSelectionState;
  setRowSelection: OnChangeFn<RowSelectionState>;
}

export default function AdminUniversityTable<TData, TValue>({
  columns,
  data,
  onSearch,
  searchValue,
  totalCount = 0,
  stateOptions,
  handleStateFilterChange,
  clearStateFilters,
  groupOptions,
  handleGroupFilterChange,
  clearGroupFilters,
  internalTagOptions,
  handleInternalTagFilterChange,
  clearInternalTagFilters,
  internalTagFilterOpen,
  setInternalTagFilterOpen,
  internalTagFilterSearch,
  setInternalTagFilterSearch,
  assigneeOptions,
  statusOptions,
  athleticsOptions,
  genderOptions,
  programsOptions,
  handleAssigneeFilterChange,
  clearAssigneeFilters,
  statusFilterOpen,
  programsFilterOpen,
  athleticsFilterOpen,
  setStatusFilterOpen,
  setProgramsFilterOpen,
  setAthleticsFilterOpen,
  genderFilterOpen,
  setGenderFilterOpen,
  stateFilterOpen,
  setStateFilterOpen,
  groupFilterOpen,
  setGroupFilterOpen,
  assigneeFilterOpen,
  setAssigneeFilterOpen,
  statusFilterSearch,
  setStatusFilterSearch,
  handleStatusFilterChange,
  handleProgramsFilterChange,
  handleAthleticsFilterChange,
  handleGenderFilterChange,
  clearStatusFilters,
  clearProgramsFilters,
  clearAthleticsFilters,
  clearGenderFilters,
  clearAllFilters,
  getFilteredStatusOptions,
  getFilteredInternalTagOptions,
  activeFiltersCount,
  rowSelection,
  setRowSelection,
}: AdminUniversityTableProps<TData, TValue>) {
  const [sorting, setSorting] = useState<SortingState>([
    { id: "name", desc: false },
  ]);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const [stateFilterSearch, setStateFilterSearch] = useState("");
  const [assigneeFilterSearch, setAssigneeFilterSearch] = useState("");
  const [internalTagsDisplayCount, setInternalTagsDisplayCount] = useState(7);

  const getFilteredStateOptions = () => {
    if (!stateFilterSearch) return stateOptions;
    return stateOptions.filter((option) =>
      option.label.toLowerCase().includes(stateFilterSearch.toLowerCase())
    );
  };

  const getFilteredAssigneeOptions = () => {
    if (!assigneeFilterSearch) return assigneeOptions;
    return assigneeOptions.filter((option) =>
      option.label.toLowerCase().includes(assigneeFilterSearch.toLowerCase())
    );
  };

  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
    onSortingChange: setSorting,
    getSortedRowModel: getSortedRowModel(),
    onColumnFiltersChange: setColumnFilters,
    getFilteredRowModel: getFilteredRowModel(),
    state: {
      sorting,
      columnFilters,
      rowSelection,
    },
    enableRowSelection: true,
    onRowSelectionChange: setRowSelection,
    // Remove pagination from the table since we're handling it at the server level
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap lg:flex-nowrap w-full">
          <div className="relative w-full sm:w-auto sm:min-w-[200px] lg:w-96">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search colleges..."
              value={searchValue || ""}
              onChange={(event) => onSearch?.(event.target.value)}
              className="w-full pl-9 pr-4"
            />
          </div>
          {/* Filter buttons container */}
          <div className="flex flex-wrap gap-2">
            <Popover open={statusFilterOpen} onOpenChange={setStatusFilterOpen}>
              <PopoverTrigger asChild>
                <Button variant="outline" size="sm" className="h-8 gap-1">
                  <Filter className="h-3.5 w-3.5" />
                  {statusOptions.find((opt) => opt.checked)?.label || "Status"}
                  {statusOptions.some((opt) => opt.checked) && (
                    <span className="ml-1 rounded-full bg-primary w-5 h-5 text-[10px] flex items-center justify-center text-primary-foreground">
                      ✓
                    </span>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-56 p-0" align="start">
                <div className="p-2">
                  <Input
                    placeholder="Status"
                    value={statusFilterSearch}
                    onChange={(e) => setStatusFilterSearch(e.target.value)}
                    className="h-8 text-sm"
                  />
                </div>
                <div className="max-h-[200px] overflow-auto">
                  {getFilteredStatusOptions().map((option) => (
                    <div
                      key={option.value}
                      className="flex items-center justify-between px-3 py-2 hover:bg-muted cursor-pointer"
                      onClick={() =>
                        handleStatusFilterChange(option.value, !option.checked)
                      }
                    >
                      <div className="flex items-center gap-2">
                        <Checkbox
                          checked={option.checked}
                          onCheckedChange={(checked) =>
                            handleStatusFilterChange(
                              option.value,
                              checked as boolean
                            )
                          }
                          id={`status-${option.value}`}
                        />
                        <div className="flex items-center gap-1.5">
                          <label
                            htmlFor={`status-${option.value}`}
                            className="text-sm cursor-pointer"
                          >
                            {option.label}
                          </label>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                {statusOptions.some((opt) => opt.checked) && (
                  <div className="p-2 border-t">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="w-full text-xs h-8"
                      onClick={clearStatusFilters}
                    >
                      Clear filters
                    </Button>
                  </div>
                )}
              </PopoverContent>
            </Popover>

            <Popover open={stateFilterOpen} onOpenChange={setStateFilterOpen}>
              <PopoverTrigger asChild>
                <Button variant="outline" size="sm" className="h-8 gap-1">
                  <MapPin className="h-3.5 w-3.5" />
                  {stateOptions.find((opt) => opt.checked)?.label || "State"}
                  {stateOptions.filter((opt) => opt.checked).length > 0 && (
                    <span className="ml-1 rounded-full bg-primary w-5 h-5 text-[10px] flex items-center justify-center text-primary-foreground">
                      ✓
                    </span>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <div className="p-2">
                  <Input
                    placeholder="Search states..."
                    value={stateFilterSearch}
                    onChange={(e) => setStateFilterSearch(e.target.value)}
                    className="h-8 text-sm"
                  />
                </div>
                <div className="max-h-[200px] overflow-auto scrollbar-thin scrollbar-thumb-muted scrollbar-track-transparent">
                  <div className="p-2 space-y-2">
                    {getFilteredStateOptions().map((option) => (
                      <div
                        key={option.value}
                        className="flex items-center justify-between w-full px-2 py-1 gap-2 rounded-md hover:bg-muted transition"
                      >
                        <div className="flex items-center gap-2">
                          <Checkbox
                            checked={option.checked}
                            onCheckedChange={(checked) =>
                              handleStateFilterChange(
                                option.value,
                                checked as boolean
                              )
                            }
                            id={`state-${option.value}`}
                          />
                          <label
                            htmlFor={`state-${option.value}`}
                            className="text-sm cursor-pointer"
                          >
                            {option.label}
                          </label>
                        </div>
                        <div className="flex gap-1 shrink-0">
                          <Badge
                            variant="outline"
                            className="text-xs whitespace-nowrap"
                          >
                            Ready: {option.ready}
                          </Badge>
                          <Badge
                            variant="outline"
                            className="text-xs whitespace-nowrap"
                          >
                            Published: {option.published}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                {stateOptions.filter((opt) => opt.checked).length > 0 && (
                  <div className="p-2 border-t">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="w-full text-xs h-8"
                      onClick={clearStateFilters}
                    >
                      Clear filters
                    </Button>
                  </div>
                )}
              </PopoverContent>
            </Popover>

            <Popover
              open={assigneeFilterOpen}
              onOpenChange={setAssigneeFilterOpen}
            >
              <PopoverTrigger asChild>
                <Button variant="outline" size="sm" className="h-8 gap-1">
                  <UserRound className="h-3.5 w-3.5" />
                  {assigneeOptions.find((opt) => opt.checked)?.label ||
                    "Assignee"}
                  {assigneeOptions.filter((opt) => opt.checked).length > 0 && (
                    <span className="ml-1 rounded-full bg-primary w-5 h-5 text-[10px] flex items-center justify-center text-primary-foreground">
                      ✓
                    </span>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent
                className="w-80 max-h-[400px] overflow-y-auto p-0"
                align="start"
              >
                <div className="p-2">
                  <Input
                    placeholder="Search assignees..."
                    value={assigneeFilterSearch}
                    onChange={(e) => setAssigneeFilterSearch(e.target.value)}
                    className="h-8 text-sm"
                  />
                </div>
                <div className="max-h-[350px] overflow-auto">
                  <RadioGroup
                    value={
                      assigneeOptions.find((option) => option.checked)?.value ||
                      ""
                    }
                    onValueChange={(value) => {
                      assigneeOptions.forEach((option) =>
                        handleAssigneeFilterChange(
                          option.value,
                          option.value === value
                        )
                      );
                    }}
                    className="p-2 space-y-1"
                  >
                    {getFilteredAssigneeOptions().map((option) => (
                      <div
                        key={option.value}
                        className="flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-muted"
                      >
                        <div className="flex items-center space-x-2 flex-1 min-w-0">
                          <RadioGroupItem
                            value={option.value}
                            id={`assignee-${option.value}`}
                          />
                          <div className="flex-1 min-w-0">
                            <label
                              htmlFor={`assignee-${option.value}`}
                              className="text-sm cursor-pointer truncate block"
                            >
                              {option.label}
                            </label>
                            <div className="text-xs text-muted-foreground truncate">
                              {option.email}
                            </div>
                          </div>
                        </div>
                        <Badge
                          variant="outline"
                          className="text-xs whitespace-nowrap ml-2"
                        >
                          {option.universityCount}
                        </Badge>
                      </div>
                    ))}
                  </RadioGroup>
                </div>
                {assigneeOptions.filter((opt) => opt.checked).length > 0 && (
                  <div className="p-2 border-t">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="w-full text-xs h-8"
                      onClick={clearAssigneeFilters}
                    >
                      Clear filters
                    </Button>
                  </div>
                )}
              </PopoverContent>
            </Popover>

            <Popover
              open={programsFilterOpen}
              onOpenChange={setProgramsFilterOpen}
            >
              <PopoverTrigger asChild>
                <Button variant="outline" size="sm" className="h-8 gap-1">
                  <GraduationCap className="h-3.5 w-3.5" />
                  {programsOptions.find((opt) => opt.checked)?.label ||
                    "Programs"}
                  {programsOptions.filter((opt) => opt.checked).length > 0 && (
                    <span className="ml-1 rounded-full bg-primary w-5 h-5 text-[10px] flex items-center justify-center text-primary-foreground">
                      ✓
                    </span>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-56 p-0" align="start">
                <div className="max-h-[200px] overflow-auto">
                  <RadioGroup
                    value={
                      programsOptions.find((option) => option.checked)?.value ||
                      ""
                    }
                    onValueChange={(value) => {
                      programsOptions.forEach((option) =>
                        handleProgramsFilterChange(
                          option.value,
                          option.value === value
                        )
                      );
                    }}
                    className="max-h-[200px] overflow-auto p-2 space-y-2"
                  >
                    {programsOptions.map((option) => (
                      <div
                        key={option.value}
                        className="flex items-center space-x-2"
                      >
                        <RadioGroupItem
                          value={option.value}
                          id={`state-${option.value}`}
                        />
                        <label
                          htmlFor={`state-${option.value}`}
                          className="text-sm cursor-pointer"
                        >
                          {option.label}
                        </label>
                      </div>
                    ))}
                  </RadioGroup>
                </div>
                {programsOptions.filter((opt) => opt.checked).length > 0 && (
                  <div className="p-2 border-t">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="w-full text-xs h-8"
                      onClick={clearProgramsFilters}
                    >
                      Clear filters
                    </Button>
                  </div>
                )}
              </PopoverContent>
            </Popover>

            <Popover
              open={athleticsFilterOpen}
              onOpenChange={setAthleticsFilterOpen}
            >
              <PopoverTrigger asChild>
                <Button variant="outline" size="sm" className="h-8 gap-1">
                  <Medal className="h-3.5 w-3.5" />
                  {athleticsOptions.find((opt) => opt.checked)?.label ||
                    "Athletics"}
                  {athleticsOptions.filter((opt) => opt.checked).length > 0 && (
                    <span className="ml-1 rounded-full bg-primary w-5 h-5 text-[10px] flex items-center justify-center text-primary-foreground">
                      ✓
                    </span>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-56 p-0" align="start">
                <div className="max-h-[200px] overflow-auto">
                  <RadioGroup
                    value={
                      athleticsOptions.find((option) => option.checked)
                        ?.value || ""
                    }
                    onValueChange={(value) => {
                      athleticsOptions.forEach((option) =>
                        handleAthleticsFilterChange(
                          option.value,
                          option.value === value
                        )
                      );
                    }}
                    className="max-h-[200px] overflow-auto p-2 space-y-2"
                  >
                    {athleticsOptions.map((option) => (
                      <div
                        key={option.value}
                        className="flex items-center space-x-2"
                      >
                        <RadioGroupItem
                          value={option.value}
                          id={`state-${option.value}`}
                        />
                        <label
                          htmlFor={`state-${option.value}`}
                          className="text-sm cursor-pointer"
                        >
                          {option.label}
                        </label>
                      </div>
                    ))}
                  </RadioGroup>
                </div>
                {athleticsOptions.filter((opt) => opt.checked).length > 0 && (
                  <div className="p-2 border-t">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="w-full text-xs h-8"
                      onClick={clearAthleticsFilters}
                    >
                      Clear filters
                    </Button>
                  </div>
                )}
              </PopoverContent>
            </Popover>

            <Popover open={genderFilterOpen} onOpenChange={setGenderFilterOpen}>
              <PopoverTrigger asChild>
                <Button variant="outline" size="sm" className="h-8 gap-1">
                  <Users className="h-3.5 w-3.5" />
                  {genderOptions.find((opt) => opt.checked)?.label || "Gender"}
                  {genderOptions.filter((opt) => opt.checked).length > 0 && (
                    <span className="ml-1 rounded-full bg-primary w-5 h-5 text-[10px] flex items-center justify-center text-primary-foreground">
                      ✓
                    </span>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-56 p-0" align="start">
                <div className="max-h-[200px] overflow-auto">
                  <RadioGroup
                    value={
                      genderOptions.find((option) => option.checked)?.value ||
                      ""
                    }
                    onValueChange={(value) => {
                      genderOptions.forEach((option) =>
                        handleGenderFilterChange(
                          option.value,
                          option.value === value
                        )
                      );
                    }}
                    className="max-h-[200px] overflow-auto p-2 space-y-2"
                  >
                    {genderOptions.map((option) => (
                      <div
                        key={option.value}
                        className="flex items-center space-x-2"
                      >
                        <RadioGroupItem
                          value={option.value}
                          id={`gender-${option.value}`}
                        />
                        <label
                          htmlFor={`gender-${option.value}`}
                          className="text-sm cursor-pointer"
                        >
                          {option.label}
                        </label>
                      </div>
                    ))}
                  </RadioGroup>
                </div>
                {genderOptions.filter((opt) => opt.checked).length > 0 && (
                  <div className="p-2 border-t">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="w-full text-xs h-8"
                      onClick={clearGenderFilters}
                    >
                      Clear filters
                    </Button>
                  </div>
                )}
              </PopoverContent>
            </Popover>

            <Popover open={groupFilterOpen} onOpenChange={setGroupFilterOpen}>
              <PopoverTrigger asChild>
                <Button variant="outline" size="sm" className="h-8 gap-1">
                  <University className="h-3.5 w-3.5" />
                  {groupOptions.find((opt) => opt.checked)?.label || "Group"}
                  {groupOptions.filter((opt) => opt.checked).length > 0 && (
                    <span className="ml-1 rounded-full bg-primary w-5 h-5 text-[10px] flex items-center justify-center text-primary-foreground">
                      ✓
                    </span>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-56 p-0" align="start">
                <div className="max-h-[200px] overflow-auto scrollbar-thin scrollbar-thumb-muted scrollbar-track-transparent">
                  <RadioGroup
                    value={
                      groupOptions.find((option) => option.checked)?.value || ""
                    }
                    onValueChange={handleGroupFilterChange}
                    className="max-h-[200px] overflow-auto p-2 space-y-2"
                  >
                    {groupOptions.length === 0 && (
                      <div className="p-3 text-sm text-muted-foreground">
                        No groups available. As you assign them to universities,
                        they will show up here!
                      </div>
                    )}
                    {groupOptions.map((option) => (
                      <div
                        key={option.value}
                        className="flex items-center space-x-2"
                      >
                        <RadioGroupItem
                          value={option.value}
                          id={`group-${option.value}`}
                        />
                        <label
                          htmlFor={`group-${option.value}`}
                          className="text-sm cursor-pointer"
                        >
                          {option.label}
                        </label>
                      </div>
                    ))}
                  </RadioGroup>
                </div>
                {groupOptions.filter((opt) => opt.checked).length > 0 && (
                  <div className="p-2 border-t">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="w-full text-xs h-8"
                      onClick={clearGroupFilters}
                    >
                      Clear filters
                    </Button>
                  </div>
                )}
              </PopoverContent>
            </Popover>

            <Popover
              open={internalTagFilterOpen}
              onOpenChange={(open) => {
                setInternalTagFilterOpen(open);
                if (!open) {
                  setInternalTagsDisplayCount(7);
                }
              }}
            >
              <PopoverTrigger asChild>
                <Button variant="outline" size="sm" className="h-8 gap-1">
                  <Tags className="h-3.5 w-3.5" />
                  Internal Tags
                  {internalTagOptions.filter((opt) => opt.checked).length >
                    0 && (
                    <span className="ml-1 rounded-full bg-primary w-5 h-5 text-[10px] flex items-center justify-center text-primary-foreground">
                      {internalTagOptions.filter((opt) => opt.checked).length}
                    </span>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-64 p-0" align="start">
                <div className="p-2 border-b">
                  <div className="relative">
                    <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search tags..."
                      value={internalTagFilterSearch}
                      onChange={(e) => {
                        setInternalTagFilterSearch(e.target.value);
                        setInternalTagsDisplayCount(7);
                      }}
                      className="pl-8 h-9"
                    />
                  </div>
                </div>
                <div className="max-h-[300px] overflow-auto scrollbar-thin scrollbar-thumb-muted scrollbar-track-transparent">
                  {getFilteredInternalTagOptions().length === 0 ? (
                    <div className="p-3 text-sm text-muted-foreground">
                      {internalTagFilterSearch
                        ? "No tags match your search"
                        : "No internal tags available yet"}
                    </div>
                  ) : (
                    <>
                      <div className="p-2 space-y-2">
                        {getFilteredInternalTagOptions()
                          .slice(0, internalTagsDisplayCount)
                          .map((option) => (
                            <div
                              key={option.value}
                              className="flex items-center space-x-2"
                            >
                              <Checkbox
                                id={`internal-tag-${option.value}`}
                                checked={option.checked}
                                onCheckedChange={(checked) =>
                                  handleInternalTagFilterChange(
                                    option.value,
                                    checked as boolean
                                  )
                                }
                              />
                              <label
                                htmlFor={`internal-tag-${option.value}`}
                                className="text-sm cursor-pointer flex-1"
                              >
                                {option.label}
                              </label>
                            </div>
                          ))}
                      </div>
                      {getFilteredInternalTagOptions().length >
                        internalTagsDisplayCount && (
                        <div className="p-2 border-t bg-muted/30">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="w-full text-xs h-8"
                            onClick={() =>
                              setInternalTagsDisplayCount((prev) => prev + 7)
                            }
                          >
                            Load More (
                            {getFilteredInternalTagOptions().length -
                              internalTagsDisplayCount}{" "}
                            more)
                          </Button>
                        </div>
                      )}
                    </>
                  )}
                </div>
                {internalTagOptions.filter((opt) => opt.checked).length > 0 && (
                  <div className="p-2 border-t">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="w-full text-xs h-8"
                      onClick={clearInternalTagFilters}
                    >
                      Clear filters
                    </Button>
                  </div>
                )}
              </PopoverContent>
            </Popover>
          </div>

          {/* Clear All Filters Button */}
          {activeFiltersCount > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={clearAllFilters}
              className="h-8 text-xs text-muted-foreground hover:text-destructive"
            >
              <X className="h-3 w-3 mr-1" />
              Clear All ({activeFiltersCount})
            </Button>
          )}
        </div>

        <div className="text-xs text-muted-foreground whitespace-nowrap">
          {totalCount} colleges found
        </div>
      </div>

      <div className="rounded-md border">
        <div className="w-full overflow-x-auto">
          <Table className="w-full min-w-[640px]">
            <TableHeader className="bg-muted/50">
              {table.getHeaderGroups().map((headerGroup) => (
                <TableRow key={headerGroup.id} className="hover:bg-muted/50">
                  {headerGroup.headers.map((header) => {
                    return (
                      <TableHead
                        key={header.id}
                        className={`py-3 px-4 text-left font-medium text-muted-foreground ${getColumnClasses(header.id)}`}
                        style={{
                          width: getColumnWidth(header.id),
                        }}
                      >
                        {header.isPlaceholder ? null : (
                          <div
                            className={
                              header.column.getCanSort()
                                ? "flex items-center gap-1 cursor-pointer select-none"
                                : undefined
                            }
                            onClick={header.column.getToggleSortingHandler()}
                          >
                            {flexRender(
                              header.column.columnDef.header,
                              header.getContext()
                            )}
                            {header.column.getCanSort() && (
                              <div className="flex flex-col">
                                <ChevronUp
                                  className={`h-3 w-3 ${
                                    header.column.getIsSorted() === "asc"
                                      ? "text-primary"
                                      : "text-muted-foreground/30"
                                  }`}
                                />
                                <ChevronDown
                                  className={`h-3 w-3 -mt-1 ${
                                    header.column.getIsSorted() === "desc"
                                      ? "text-primary"
                                      : "text-muted-foreground/30"
                                  }`}
                                />
                              </div>
                            )}
                          </div>
                        )}
                      </TableHead>
                    );
                  })}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {table.getRowModel().rows?.length ? (
                table.getRowModel().rows.map((row, index) => (
                  <TableRow
                    key={row.id}
                    data-state={row.getIsSelected() && "selected"}
                    className={`hover:bg-muted/50 ${
                      index % 2 === 0 ? "bg-white" : "bg-muted/20"
                    }`}
                  >
                    {row.getVisibleCells().map((cell) => (
                      <TableCell
                        key={cell.id}
                        className={`py-3 px-4 overflow-hidden ${getColumnClasses(cell.column.id)}`}
                        style={{
                          width: getColumnWidth(cell.column.id),
                        }}
                      >
                        {flexRender(
                          cell.column.columnDef.cell,
                          cell.getContext()
                        )}
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell
                    colSpan={columns.length}
                    className="h-24 text-center"
                  >
                    No results found. You may not have any colleges assigned.
                    Please clear the filter and try again.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  );
}

// Helper function to determine column widths
function getColumnWidth(columnId: string): string | undefined {
  switch (columnId) {
    case "select":
      return "40px";
    case "name":
      return undefined; // Let it take remaining space naturally
    case "state":
      return "80px";
    case "status":
      return "140px";
    case "updated_at":
      return "160px";
    case "assigned_to":
      return "140px";
    case "actions":
      return "100px";
    default:
      return undefined;
  }
}

// Helper function to determine column visibility classes
function getColumnClasses(columnId: string): string {
  switch (columnId) {
    case "select":
    case "name":
    case "status":
      return ""; // Always visible
    case "state":
      return "hidden sm:table-cell";
    case "updated_at":
      return "hidden lg:table-cell";
    case "assigned_to":
      return "hidden md:table-cell";
    case "actions":
      return "hidden xl:table-cell";
    default:
      return "";
  }
}
