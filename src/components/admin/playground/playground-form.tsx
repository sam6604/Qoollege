"use client";

import { useState, forwardRef, useImperativeHandle } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useQuery } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Badge } from "@/components/ui/badge";
import { X, Plus, RotateCcw, Search } from "lucide-react";

import type { PlaygroundRequest } from "@/types/playground";
import { playgroundDataService } from "@/lib/api/playground-data-service";

const formSchema = z.object({
  academic_profile: z.object({
    gpa: z.number().min(0).max(4).optional(),
    sat_composite: z.number().min(400).max(1600).optional(),
    sat_math: z.number().min(200).max(800).optional(),
    sat_verbal: z.number().min(200).max(800).optional(),
    act_composite: z.number().min(1).max(36).optional(),
    class_rank_percentile: z.number().min(0).max(100).optional(),
  }),
  preferences: z.object({
    majors: z.array(z.string()).default([]),
    preferred_states: z.array(z.string()).default([]),
    school_size_preferences: z.array(z.string()).default([]),
    athletics_interests: z.array(z.string()).default([]),
    extracurricular_interests: z.array(z.string()).default([]),
  }),
  dataset_filter: z.object({
    type: z.enum(["state", "group", "wildcard"]),
    value: z.string(),
  }),
  max_universities: z.number().min(1).max(500).default(50),
});

interface PlaygroundFormProps {
  onAnalyze: (data: PlaygroundRequest) => void;
  onReset: () => void;
  loading?: boolean;
}

export interface PlaygroundFormRef {
  handlePresetSelect: (config: any) => void;
}

const PlaygroundForm = forwardRef<PlaygroundFormRef, PlaygroundFormProps>(
  ({ onAnalyze, onReset, loading = false }, ref) => {
    const form = useForm<z.infer<typeof formSchema>>({
      resolver: zodResolver(formSchema),
      defaultValues: {
        academic_profile: {},
        preferences: {
          majors: [],
          preferred_states: [],
          school_size_preferences: [],
          athletics_interests: [],
          extracurricular_interests: [],
        },
        dataset_filter: {
          type: "state",
          value: "FL",
        },
        max_universities: 50,
      },
    });

    // State for multi-select inputs
    const [currentMajor, setCurrentMajor] = useState("");
    const [currentState, setCurrentState] = useState("");
    const [currentAthletic, setCurrentAthletic] = useState("");
    const [currentExtracurricular, setCurrentExtracurricular] = useState("");

    // Data queries
    const { data: themes = [], isLoading: themesLoading } = useQuery({
      queryKey: ["themes"],
      queryFn: playgroundDataService.getThemes,
    });

    const { data: states = [], isLoading: statesLoading } = useQuery({
      queryKey: ["states"],
      queryFn: playgroundDataService.getStates,
    });

    const { data: universityGroups = [], isLoading: groupsLoading } = useQuery({
      queryKey: ["universityGroups"],
      queryFn: playgroundDataService.getUniversityGroups,
    });

    const { data: schoolSizes = [], isLoading: sizesLoading } = useQuery({
      queryKey: ["schoolSizes"],
      queryFn: playgroundDataService.getSchoolSizes,
    });

    const { data: athleticsPrograms = [], isLoading: athleticsLoading } = useQuery({
      queryKey: ["athleticsPrograms"],
      queryFn: playgroundDataService.getAthleticsPrograms,
    });

    const { data: extracurricularActivities = [], isLoading: extracurricularsLoading } = useQuery({
      queryKey: ["extracurricularActivities"],
      queryFn: playgroundDataService.getExtracurricularActivities,
    });

    // Expose handlePresetSelect via ref
    useImperativeHandle(ref, () => ({
      handlePresetSelect: (config: any) => {
        form.setValue("academic_profile", config.academic_profile || {});
        form.setValue("preferences", {
          majors: config.preferences?.majors || [],
          preferred_states: config.preferences?.preferred_states || [],
          school_size_preferences: config.preferences?.school_size_preferences || [],
          athletics_interests: config.preferences?.athletics_interests || [],
          extracurricular_interests: config.preferences?.extracurricular_interests || [],
        });
        form.setValue("dataset_filter", config.dataset_filter || { type: "state", value: "FL" });
        form.setValue("max_universities", config.max_universities || 50);

        // Reset dropdown state variables
        setCurrentMajor("");
        setCurrentState("");
        setCurrentAthletic("");
        setCurrentExtracurricular("");
      },
    }));

    const onSubmit = (data: z.infer<typeof formSchema>) => {
      onAnalyze(data as PlaygroundRequest);
    };

    // Helper functions for multi-select
    type PreferencesFieldName = 'majors' | 'preferred_states' | 'school_size_preferences' | 'athletics_interests' | 'extracurricular_interests';

    const addToArray = (fieldName: PreferencesFieldName, value: string) => {
      if (!value) return;

      const fieldPath = `preferences.${fieldName}` as const;
      const currentValues = form.getValues(fieldPath) as string[];
      if (!currentValues.includes(value)) {
        form.setValue(fieldPath, [...currentValues, value]);
      }
    };

    const removeFromArray = (fieldName: PreferencesFieldName, value: string) => {
      const fieldPath = `preferences.${fieldName}` as const;
      const currentValues = form.getValues(fieldPath) as string[];
      form.setValue(fieldPath, currentValues.filter(v => v !== value));
    };

    // Get dynamic filter options based on type
    const getFilterOptions = () => {
      const filterType = form.watch("dataset_filter.type");

      switch (filterType) {
        case "state":
          return states.map(state => ({ value: state.value, label: state.label }));
        case "group":
          return universityGroups.map(group => ({ value: group.value, label: group.label }));
        case "wildcard":
          return []; // For wildcard, we just use text input
        default:
          return [];
      }
    };

    const getFilterPlaceholder = () => {
      const filterType = form.watch("dataset_filter.type");

      switch (filterType) {
        case "state":
          return "Select a state";
        case "group":
          return "Select university group";
        case "wildcard":
          return "Enter search term (e.g., 'Harvard', 'Tech', 'California')";
        default:
          return "Select value";
      }
    };

    const getFilterDescription = () => {
      const filterType = form.watch("dataset_filter.type");

      switch (filterType) {
        case "state":
          return "Filter universities by state";
        case "group":
          return "Filter by university classification";
        case "wildcard":
          return "Search by university name or keywords";
        default:
          return "";
      }
    };

    return (
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-2">
          {/* 4 Column Layout */}
          <div className="grid grid-cols-4 gap-1">

            {/* Column 1: Academic/Tests */}
            <div className="space-y-1">
              <h3 className="text-xs font-semibold"></h3>

              <FormField
                control={form.control}
                name="academic_profile.gpa"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs">GPA</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        step="0.1"
                        min="0"
                        max="4.0"
                        placeholder="3.5"
                        className="h-6 text-xs"
                        {...field}
                        onChange={e => field.onChange(e.target.value ? parseFloat(e.target.value) : undefined)}
                        value={field.value || ""}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="academic_profile.sat_composite"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs">SAT</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        min="400"
                        max="1600"
                        placeholder="1200"
                        className="h-6 text-xs"
                        {...field}
                        onChange={e => field.onChange(e.target.value ? parseInt(e.target.value) : undefined)}
                        value={field.value || ""}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="academic_profile.act_composite"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs">ACT</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        min="1"
                        max="36"
                        placeholder="24"
                        className="h-6 text-xs"
                        {...field}
                        onChange={e => field.onChange(e.target.value ? parseInt(e.target.value) : undefined)}
                        value={field.value || ""}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Majors */}
              <FormField
                control={form.control}
                name="preferences.majors"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel id="preferred-majors-label" className="text-xs">Majors</FormLabel>
                    <div className="flex space-x-1">
                      <Select value={currentMajor} onValueChange={setCurrentMajor} disabled={themesLoading}>
                        <SelectTrigger className="flex-1 h-6 text-xs" aria-labelledby="preferred-majors-label">
                          <SelectValue placeholder={themesLoading ? "Loading..." : "Major"} />
                        </SelectTrigger>
                        <SelectContent>
                          {themes.map(theme => (
                            <SelectItem key={theme.theme} value={theme.theme}>
                              {theme.theme}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-6 w-6 p-0"
                        onClick={() => {
                          addToArray("majors", currentMajor);
                          setCurrentMajor("");
                        }}
                        disabled={!currentMajor}
                      >
                        <Plus className="h-3 w-3" />
                      </Button>
                    </div>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {field.value.map(major => (
                        <Badge key={major} variant="secondary" className="flex items-center gap-1 text-xs h-5 px-1">
                          {major}
                          <button
                            type="button"
                            className="ml-1 text-current hover:text-red-500"
                            onClick={() => removeFromArray("majors", major)}
                            aria-label={`Remove ${major}`}
                          >
                            <X className="h-2 w-2" />
                          </button>
                        </Badge>
                      ))}
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Column 2: States/Size */}
            <div className="space-y-1">

              {/* States */}
              <FormField
                control={form.control}
                name="preferences.preferred_states"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel id="preferred-states-label" className="text-xs">States</FormLabel>
                    <div className="flex space-x-1">
                      <Select value={currentState} onValueChange={setCurrentState} disabled={statesLoading}>
                        <SelectTrigger className="flex-1 h-6 text-xs" aria-labelledby="preferred-states-label">
                          <SelectValue placeholder={statesLoading ? "Loading..." : "State"} />
                        </SelectTrigger>
                        <SelectContent>
                          {states.map(state => (
                            <SelectItem key={state.value} value={state.value}>
                              {state.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-6 w-6 p-0"
                        onClick={() => {
                          addToArray("preferred_states", currentState);
                          setCurrentState("");
                        }}
                        disabled={!currentState}
                      >
                        <Plus className="h-3 w-3" />
                      </Button>
                    </div>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {field.value.map(state => (
                        <Badge key={state} variant="secondary" className="flex items-center gap-1 text-xs h-5 px-1">
                          {state}
                          <button
                            type="button"
                            className="ml-1 text-current hover:text-red-500"
                            onClick={() => removeFromArray("preferred_states", state)}
                            aria-label={`Remove ${state}`}
                          >
                            <X className="h-2 w-2" />
                          </button>
                        </Badge>
                      ))}
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* School Sizes */}
              <FormField
                control={form.control}
                name="preferences.school_size_preferences"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs">Size</FormLabel>
                    <div className="grid grid-cols-1 gap-1">
                      {schoolSizes.map(size => (
                        <div key={size} className="flex items-center space-x-1">
                          <input
                            type="checkbox"
                            id={`size-${size}`}
                            checked={field.value.includes(size)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                field.onChange([...field.value, size]);
                              } else {
                                field.onChange(field.value.filter(s => s !== size));
                              }
                            }}
                            disabled={sizesLoading}
                            className="h-3 w-3"
                          />
                          <label htmlFor={`size-${size}`} className="text-xs">{size}</label>
                        </div>
                      ))}
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Column 3: Activities/Other */}
            <div className="space-y-1">

              {/* Athletics */}
              <FormField
                control={form.control}
                name="preferences.athletics_interests"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel id="athletics-interests-label" className="text-xs">Athletics</FormLabel>
                    <div className="flex space-x-1 mb-1">
                      <Select value={currentAthletic} onValueChange={setCurrentAthletic} disabled={athleticsLoading}>
                        <SelectTrigger className="flex-1 h-6 text-xs" aria-labelledby="athletics-interests-label">
                          <SelectValue placeholder={athleticsLoading ? "Loading..." : "Sport"} />
                        </SelectTrigger>
                        <SelectContent>
                          {athleticsPrograms.map(sport => (
                            <SelectItem key={sport} value={sport}>
                              {sport}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-6 w-6 p-0"
                        onClick={() => {
                          addToArray("athletics_interests", currentAthletic);
                          setCurrentAthletic("");
                        }}
                        disabled={!currentAthletic}
                      >
                        <Plus className="h-3 w-3" />
                      </Button>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {field.value.map(sport => (
                        <Badge key={sport} variant="secondary" className="flex items-center gap-1 text-xs h-5 px-1">
                          {sport}
                          <button
                            type="button"
                            className="ml-1 text-current hover:text-red-500"
                            onClick={() => removeFromArray("athletics_interests", sport)}
                            aria-label={`Remove ${sport}`}
                          >
                            <X className="h-2 w-2" />
                          </button>
                        </Badge>
                      ))}
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Extracurriculars */}
              <FormField
                control={form.control}
                name="preferences.extracurricular_interests"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel id="extracurricular-interests-label" className="text-xs">Activities</FormLabel>
                    <div className="flex space-x-1 mb-1">
                      <Select value={currentExtracurricular} onValueChange={setCurrentExtracurricular} disabled={extracurricularsLoading}>
                        <SelectTrigger className="flex-1 h-6 text-xs" aria-labelledby="extracurricular-interests-label">
                          <SelectValue placeholder={extracurricularsLoading ? "Loading..." : "Activity"} />
                        </SelectTrigger>
                        <SelectContent>
                          {extracurricularActivities.map(activity => (
                            <SelectItem key={activity} value={activity}>
                              {activity}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-6 w-6 p-0"
                        onClick={() => {
                          addToArray("extracurricular_interests", currentExtracurricular);
                          setCurrentExtracurricular("");
                        }}
                        disabled={!currentExtracurricular}
                      >
                        <Plus className="h-3 w-3" />
                      </Button>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {field.value.map(activity => (
                        <Badge key={activity} variant="secondary" className="flex items-center gap-1 text-xs h-5 px-1">
                          {activity}
                          <button
                            type="button"
                            className="ml-1 text-current hover:text-red-500"
                            onClick={() => removeFromArray("extracurricular_interests", activity)}
                            aria-label={`Remove ${activity}`}
                          >
                            <X className="h-2 w-2" />
                          </button>
                        </Badge>
                      ))}
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Column 4: Dataset Filters */}
            <div className="space-y-1">

              <FormField
                control={form.control}
                name="dataset_filter.type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs">Type</FormLabel>
                    <Select onValueChange={(value) => {
                      field.onChange(value);
                      // Reset filter value when type changes
                      form.setValue("dataset_filter.value", "");
                    }} value={field.value}>
                      <FormControl>
                        <SelectTrigger className="h-6 text-xs">
                          <SelectValue placeholder="Type" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="state">By State</SelectItem>
                        <SelectItem value="group">By University Group</SelectItem>
                        <SelectItem value="wildcard">Search by Name</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="dataset_filter.value"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs">Value</FormLabel>
                    {form.watch("dataset_filter.type") === "wildcard" ? (
                      <FormControl>
                        <Input
                          placeholder={getFilterPlaceholder()}
                          className="h-6 text-xs"
                          {...field}
                        />
                      </FormControl>
                    ) : (
                      <Select onValueChange={field.onChange} value={field.value} disabled={groupsLoading && form.watch("dataset_filter.type") === "group"}>
                        <FormControl>
                          <SelectTrigger className="h-6 text-xs">
                            <SelectValue placeholder={getFilterPlaceholder()} />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {getFilterOptions().map(option => (
                            <SelectItem key={option.value} value={option.value}>
                              {option.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="max_universities"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs">Max</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        min="1"
                        max="500"
                        className="h-6 text-xs"
                        {...field}
                        onChange={e => field.onChange(e.target.value ? parseInt(e.target.value) : 50)}
                        value={field.value || ""}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

          </div>

          {/* Action Buttons */}
          <div className="flex space-x-2 pt-1">
            <Button type="submit" disabled={loading} className="flex-1 h-6 text-xs">
              <Search className="h-3 w-3 mr-1" />
              Analyze
            </Button>
            <Button type="button" variant="outline" size="sm" className="h-6" onClick={() => {
              form.reset();
              onReset();
            }} disabled={loading}>
              <RotateCcw className="h-3 w-3" />
            </Button>
          </div>

        </form>
      </Form>
    );
  }
);

PlaygroundForm.displayName = "PlaygroundForm";

export default PlaygroundForm;
