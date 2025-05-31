"use client";

import { useState } from "react";
import { Tabs, TabsContent } from "@radix-ui/react-tabs";
import { toast } from "react-hot-toast";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { PreferencesTabs } from "@/components/preferences/preferences-tabs";
import { Card, CardContent } from "@/components/ui/card";
import { universityService } from "@/lib/api/university-service";
import type { University, UniversityFieldSource } from "@/types/admin-universtiy";
import AcademicsTab from "./tabs/academics-tab";
import AdmissionsTab from "./tabs/admissions-tab";
import CampusLifeTab from "./tabs/campus-life-tab";
import DetailsTab from "./tabs/details-tab";
import ProgramsTab from "./tabs/programs-tab";

const isEqual = (obj1: any, obj2: any): boolean => {
  if (obj1 === obj2) return true;

  if (
    typeof obj1 !== "object" ||
    typeof obj2 !== "object" ||
    obj1 === null ||
    obj2 === null
  ) {
    return obj1 === obj2;
  }

  const keys1 = Object.keys(obj1);
  const keys2 = Object.keys(obj2);

  if (keys1.length !== keys2.length) return false;

  return keys1.every((key) => isEqual(obj1[key], obj2[key]));
};

interface UniversityFormProps {
  universityData: University;
  universitySourceData: UniversityFieldSource[];
  onUniversityChange?: (updatedUniversity: University) => void;
  onSaveUniversity?: (data: University) => Promise<boolean>;
  isSaving?: boolean;
}

export function getSources(
  sourceField: string,
  universitySourceData: UniversityFieldSource[]
): string[] {
  const parts = sourceField.split(".");

  // Traverse from the full path to its parent paths
  while (parts.length > 0) {
    const candidate = parts.join(".");
    const match = universitySourceData.find((item) => item.field === candidate);

    if (match) return match.source;

    parts.pop(); // fallback to next upper-level field
  }

  return []; // fallback: no source found
}

export default function UniversityForm({
  universityData,
  universitySourceData,
  onUniversityChange,
  onSaveUniversity,
  isSaving: externalIsSaving,
}: UniversityFormProps) {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("details");
  const [internalIsSaving, setInternalIsSaving] = useState(false);
  const [university, setUniversity] = useState<University>({
    id: universityData.id || "",
    version: universityData.version || "0.0.1",
    s_card_id: universityData.s_card_id || 0,
    name: universityData.name || "",
    description: universityData.description || "",
    website: universityData.website || "",
    contact_email: universityData.contact_email || "",
    contact_phone: universityData.contact_phone || "",
    logo_url: universityData.logo_url || null,
    banner_image_url: universityData.banner_image_url || null,
    city: universityData.city || "",
    state: universityData.state || "",
    region: universityData.region || "",
    division: universityData.division || "",
    address: universityData.address || "",
    latitude: universityData.latitude || 0,
    longitude: universityData.longitude || 0,
    ownership: universityData.ownership || "",
    tuition_in_state: universityData.tuition_in_state || 0,
    tuition_out_of_state: universityData.tuition_out_of_state || 0,
    common_app_url: universityData.common_app_url || "",
    institution_url: universityData.institution_url || "",
    admission_rate: universityData.admission_rate || null,
    graduation_rate: universityData.graduation_rate || null,
    early_action_deadline: universityData.early_action_deadline || null,
    regular_deadline: universityData.regular_deadline || null,
    transfer_deadline: universityData.transfer_deadline || null,
    sat_optional: universityData.sat_optional || false,
    sat_min: universityData.sat_min || null,
    sat_max: universityData.sat_max || null,
    sat_avg: universityData.sat_avg || null,
    sat_perc25: universityData.sat_perc25 || null,
    sat_perc50: universityData.sat_perc50 || null,
    sat_perc75: universityData.sat_perc75 || null,
    act_min: universityData.act_min || null,
    act_max: universityData.act_max || null,
    act_avg: universityData.act_avg || null,
    act_perc25: universityData.act_perc25 || null,
    act_perc50: universityData.act_perc50 || null,
    act_perc75: universityData.act_perc75 || null,
    cgpa_min: universityData.cgpa_min || null,
    cgpa_max: universityData.cgpa_max || null,
    cgpa_avg: universityData.cgpa_avg || null,
    cgpa_perc25: universityData.cgpa_perc25 || null,
    cgpa_perc50: universityData.cgpa_perc50 || null,
    cgpa_perc75: universityData.cgpa_perc75 || null,
    weighted_CGPA_min: universityData.weighted_CGPA_min || null,
    weighted_CGPA_max: universityData.weighted_CGPA_max || null,
    weighted_CGPA_avg: universityData.weighted_CGPA_avg || null,
    weighted_CGPA_perc25: universityData.weighted_CGPA_perc25 || null,
    weighted_CGPA_perc50: universityData.weighted_CGPA_perc50 || null,
    weighted_CGPA_perc75: universityData.weighted_CGPA_perc75 || null,
    programs: universityData.programs || [],
    athletics: universityData.athletics || [],
    extracurriculars: universityData.extracurriculars || [],
    cost_per_credit_in_state: universityData.cost_per_credit_in_state || null,
    cost_per_credit_out_of_state: universityData.cost_per_credit_out_of_state || null,
  });

  // Track the original state to detect changes
  const [originalUniversity, setOriginalUniversity] =
    useState<University>(university);

  // Track the last saved state separately from the original state
  const [lastSavedUniversity, setLastSavedUniversity] =
    useState<University>(university);

  // Set up React Query mutation
  const updateUniversityMutation = useMutation({
    mutationFn: (data: University) =>
      universityService.updateUniversity(data.id, data),
    onSuccess: (data) => {
      // Update the cache with the new data
      queryClient.setQueryData(["university", university.id], data);

      // Update the last saved state to the current state
      setLastSavedUniversity({ ...university });

      toast.success("University data saved successfully!");

      // Find the current tab index and move to the next tab
      const currentTabIndex = tabs.findIndex((tab) => tab.value === activeTab);
      if (currentTabIndex < tabs.length - 1) {
        // Move to the next tab if not on the last tab
        setActiveTab(tabs[currentTabIndex + 1].value);
      }
    },
    onError: (error) => {
      console.error("Error saving university data:", error);
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to save university data"
      );
    },
  });

  // Determine if we're saving based on external or internal state
  const isSaving =
    externalIsSaving !== undefined
      ? externalIsSaving
      : internalIsSaving || updateUniversityMutation.isPending;


  // Function to check if current university data differs from last saved state
  const hasChanges = (section?: keyof University): boolean => {
    if (section) {
      return !isEqual(university[section], lastSavedUniversity[section]);
    }
    return !isEqual(university, lastSavedUniversity);
  };



  const updateUniversityData = (
    section: keyof University,
    value: string | number | null
  ) => {
    setUniversity((prev) => {
      const updated = { ...prev, [section]: value };
      onUniversityChange?.(updated); // notify parent
      return updated;
    });
  };

  const updateUniversity = <K extends keyof University>(
    section: K,
    field: keyof University[K],
    value: University[K][keyof University[K]]
  ) => {
    setUniversity((prev) => {
      const updated = {
        ...prev,
        [section]: {
          ...(prev[section] as object),
          [field]: value,
        },
      };
      onUniversityChange?.(updated); // notify parent
      return updated;
    });
  };

  const updateUniversityArrayData = <K extends keyof University>(
    section: K,
    value: University[K][keyof University[K]]
  ) => {
    setUniversity((prev) => {
      const updated = { ...prev, [section]: value };
      onUniversityChange?.(updated); // notify parent
      return updated;
    });
  };

  const saveCurrentTab = async () => {
    try {
      // If external save function is provided, use it
      if (onSaveUniversity) {
        const success = await onSaveUniversity(university);
        if (success) {
          // Update the last saved state to the current state
          setLastSavedUniversity({ ...university });

          // Find the current tab index and move to the next tab
          const currentTabIndex = tabs.findIndex(
            (tab) => tab.value === activeTab
          );
          if (currentTabIndex < tabs.length - 1) {
            // Move to the next tab if not on the last tab
            setActiveTab(tabs[currentTabIndex + 1].value);
          }
        }
        return;
      }

      // Otherwise use internal mutation
      setInternalIsSaving(true);
      await updateUniversityMutation.mutateAsync(university);
    } catch (error) {
      console.error("Error saving university data:", error);
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to save university data"
      );
    } finally {
      setInternalIsSaving(false);
    }
  };

  // Update the TabsContent sections to pass hasChanges to each tab
  const tabs = [
    { value: "details", title: "University Details" },
    { value: "academics", title: "Academics" },
    { value: "admissions", title: "Admissions" },
    { value: "programs", title: "Programs" },
    { value: "campus-life", title: "Campus Life" },
  ];

  // Calculate progress percentage based on current tab
  const currentTabIndex = tabs.findIndex((tab) => tab.value === activeTab);
  const progressPercentage = ((currentTabIndex + 1) / tabs.length) * 100;

  return (
    <div className="w-full">
      <Card className="border-0 shadow-sm">
        <CardContent className="pt-6">
          {/* Progress Bar */}
          {/* <ProgressBar percentage={progressPercentage} /> */}

          <PreferencesTabs
            tabs={tabs}
            activeTab={activeTab}
            onTabChange={setActiveTab}
          />

          <div className="mt-6">
            <Tabs value={activeTab}>
              <TabsContent value="details" className="space-y-4 pt-2">
                <DetailsTab
                  university={university}
                  updateUniversityData={updateUniversityData}
                  universitySourceData={universitySourceData}
                  onSave={saveCurrentTab}
                  hasChanges={
                    hasChanges("name") ||
                    hasChanges("description") ||
                    hasChanges("website") ||
                    hasChanges("contact_phone") ||
                    hasChanges("contact_email") ||
                    hasChanges("logo_url") ||
                    hasChanges("banner_image_url")
                  }
                  isSaving={isSaving}
                />
              </TabsContent>

              <TabsContent value="academics" className="space-y-4 pt-2">
                <AcademicsTab
                  university={university}
                  updateUniversityData={updateUniversityData}
                  universitySourceData={universitySourceData}
                  onSave={saveCurrentTab}
                  hasChanges={
                    hasChanges("ownership") ||
                    hasChanges("tuition_in_state") ||
                    hasChanges("tuition_out_of_state") ||
                    hasChanges("common_app_url") ||
                    hasChanges("institution_url") ||
                    hasChanges("early_action_deadline") ||
                    hasChanges("regular_deadline") ||
                    hasChanges("transfer_deadline") ||
                    hasChanges("admission_rate") ||
                    hasChanges("graduation_rate") ||
                    hasChanges("cost_per_credit_in_state") ||
                    hasChanges("cost_per_credit_out_of_state")
                  }
                  isSaving={isSaving}
                />
              </TabsContent>

              <TabsContent value="admissions" className="space-y-4 pt-2">
                <AdmissionsTab
                  university={university}
                  updateUniversityData={updateUniversityData}
                  universitySourceData={universitySourceData}
                  onSave={saveCurrentTab}
                  hasChanges={
                    hasChanges("sat_optional") ||
                    hasChanges("sat_min") ||
                    hasChanges("sat_max") ||
                    hasChanges("sat_avg") ||
                    hasChanges("sat_perc25") ||
                    hasChanges("sat_perc50") ||
                    hasChanges("sat_perc75") ||
                    hasChanges("act_min") ||
                    hasChanges("act_max") ||
                    hasChanges("act_avg") ||
                    hasChanges("act_perc25") ||
                    hasChanges("act_perc50") ||
                    hasChanges("act_perc75") ||
                    hasChanges("cgpa_min") ||
                    hasChanges("cgpa_max") ||
                    hasChanges("cgpa_avg") ||
                    hasChanges("cgpa_perc25") ||
                    hasChanges("cgpa_perc50") ||
                    hasChanges("cgpa_perc75") ||
                    hasChanges("weighted_CGPA_min") ||
                    hasChanges("weighted_CGPA_max") ||
                    hasChanges("weighted_CGPA_avg") ||
                    hasChanges("weighted_CGPA_perc25") ||
                    hasChanges("weighted_CGPA_perc50") ||
                    hasChanges("weighted_CGPA_perc75")
                  }
                  isSaving={isSaving}
                />
              </TabsContent>

              <TabsContent value="programs" className="space-y-4 pt-2">
                <ProgramsTab
                  university={university}
                  universitySourceData={universitySourceData}
                  updateUniversityArrayData={updateUniversityArrayData}
                  onSave={saveCurrentTab}
                  hasChanges={hasChanges("programs")}
                  isSaving={isSaving}
                />
              </TabsContent>

              <TabsContent value="campus-life" className="space-y-4 pt-2">
                <CampusLifeTab
                  university={university}
                  universitySourceData={universitySourceData}
                  updateUniversityArrayData={updateUniversityArrayData}
                  onSave={saveCurrentTab}
                  hasChanges={
                    hasChanges("athletics") || hasChanges("extracurriculars")
                  }
                  isSaving={isSaving}
                />
              </TabsContent>
            </Tabs>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
