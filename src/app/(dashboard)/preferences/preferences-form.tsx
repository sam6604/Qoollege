"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import toast from "react-hot-toast";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import type { PreferencesData, PreferencesState } from "@/types/preferences";
import type { Theme } from "@/lib/actions/preferences/get-themes";
import GeographyTab from "./tabs/geography-tab";
import AcademicsTab from "./tabs/academics-tab";
import FinancialTab from "./tabs/financial-tab";
import FacilitiesTab from "./tabs/facilities-tab";
import DemographicsTab from "./tabs/demographics-tab";
import AthleticsTab from "./tabs/athletics-tab";
import { PreferencesTabs } from "@/components/preferences/preferences-tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { updateUserPreferences } from "@/lib/actions/user/update-preferences";

// Add a function to check for deep equality between objects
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

// Progress Bar Component
// const ProgressBar = ({ percentage }: { percentage: number }) => {
//   return (
//     <div className="w-full mb-6">
//       <div className="flex justify-between mb-1 text-sm text-gray-500">
//         <span>Progress</span>
//         <span>{Math.round(percentage)}%</span>
//       </div>
//       <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden">
//         <div
//           className="h-full bg-primary transition-all duration-300 ease-in-out rounded-full"
//           style={{ width: `${percentage}%` }}
//         />
//       </div>
//     </div>
//   )
// }

// Add originalPreferences state and hasChanges function
interface PreferencesFormProps {
  initialPreferences: PreferencesData;
  userGender?: string;
  themes: Theme[];
  sports: string[];
  isReadOnly?: boolean;
}

export default function PreferencesForm({
  initialPreferences,
  userGender = "male",
  themes,
  sports,
  isReadOnly = false,
}: PreferencesFormProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Get active tab from URL params, default to 'geography'
  const [activeTab, setActiveTab] = useState(
    searchParams.get("tab") || "geography"
  );
  const [isSaving, setIsSaving] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [pendingTab, setPendingTab] = useState<string | null>(null);
  const [preferences, setPreferences] = useState<PreferencesState>({
    geography: initialPreferences?.geography || {
      state: [],
      urbanRural: "",
      localAmenities: [],
      campusSize: "",
      campusSetting: "",
      schoolSize: "",
      schoolType: "",
    },
    academics: initialPreferences?.academics || {
      major: [],
    },
    financialData: initialPreferences?.financialData || {
      budget: null,
      scholarships: false,
    },
    campusFacilities: initialPreferences?.campusFacilities || {
      dormFacilities: false,
      cafeteria: false,
      library: false,
      commuteServices: false,
      labfacilities: [],
    },
    demographic: initialPreferences?.demographic ||
      initialPreferences?.Demographic || {
        genderParticipation: "",
      },
    athletics: initialPreferences?.athletics || {
      collegiate: [],
    },
    is_rigor: initialPreferences?.is_rigor || false,
  });

  // Track the original state to detect changes
  const [originalPreferences, setOriginalPreferences] =
    useState<PreferencesState>(preferences);

  const checkChanges = useCallback(
    (section?: keyof PreferencesState): boolean => {
      if (section) {
        return !isEqual(preferences[section], originalPreferences[section]);
      }
      return !isEqual(preferences, originalPreferences);
    },
    [preferences, originalPreferences]
  );

  useEffect(() => {
    setHasUnsavedChanges(checkChanges());
  }, [preferences, originalPreferences, checkChanges]);

  // Function to update preferences
  const updatePreferences = <K extends keyof PreferencesState>(
    section: K,
    field: keyof PreferencesState[K],
    value: PreferencesState[K][keyof PreferencesState[K]]
  ) => {
    setPreferences((prev) => ({
      ...prev,
      [section]: {
        ...(typeof prev[section] === "object" && prev[section] !== null
          ? prev[section]
          : {}),
        [field]: value,
      },
    }));
  };

  const handleTabChange = (newTab: string) => {
    if (checkChanges(activeTab as keyof PreferencesState)) {
      setPendingTab(newTab);
      setShowConfirmDialog(true);
    } else {
      setActiveTab(newTab);
      router.push(`/preferences?tab=${newTab}`);
    }
  };

  const handleProceedWithoutSaving = () => {
    if (pendingTab) {
      setPreferences((prev) => ({
        ...prev,
        [activeTab as keyof PreferencesState]:
          originalPreferences[activeTab as keyof PreferencesState],
      }));
      setActiveTab(pendingTab);
      router.push(`/preferences?tab=${pendingTab}`);
      setPendingTab(null);
      setShowConfirmDialog(false);
    }
  };

  const handleSaveAndProceed = async () => {
    await saveCurrentTab();
    setOriginalPreferences(JSON.parse(JSON.stringify(preferences))); // Manually set after save

    if (pendingTab) {
      setActiveTab(pendingTab);
      router.push(`/preferences?tab=${pendingTab}`);
      setPendingTab(null);
      setShowConfirmDialog(false);
    }
  };

  const handleCancelDialog = () => {
    setPendingTab(null);
    setShowConfirmDialog(false);
  };

  // Update the saveCurrentTab function to update originalPreferences after successful save
  const saveCurrentTab = async () => {
    try {
      setIsSaving(true);

      // Format the data for submission
      const formattedData: PreferencesData = {
        geography: preferences.geography,
        academics: preferences.academics,
        financialData: preferences.financialData,
        campusFacilities: preferences.campusFacilities,
        demographic: preferences.demographic,
        athletics: preferences.athletics,
        is_rigor: preferences.is_rigor,
      };

      // Send the data to the server using server action
      const result = await updateUserPreferences(formattedData);

      if (!result?.success) {
        const errorMessage =
          "error" in result ? result.error : "Failed to save preferences";
        toast.error(errorMessage);
        return;
      }

      // Update the original preferences to match current state after successful save
      setOriginalPreferences({ ...preferences });

      toast.success("Preferences saved successfully!");

      // Find the current tab index and move to the next tab
      const currentTabIndex = tabs.findIndex((tab) => tab.value === activeTab);
      if (currentTabIndex < tabs.length - 1) {
        // Move to the next tab if not on the last tab
        const nextTab = tabs[currentTabIndex + 1].value;
        setActiveTab(nextTab);
        router.push(`/preferences?tab=${nextTab}`);
      }
    } catch (error) {
      console.error("Error saving preferences:", error);
      toast.error(
        error instanceof Error ? error.message : "Failed to save preferences"
      );
    } finally {
      setIsSaving(false);
    }
  };

  // Update the TabsContent sections to pass hasChanges to each tab
  const tabs = [
    { value: "geography", title: "Personal Preferences" },
    { value: "academics", title: "Academics" },
    { value: "financialData", title: "Financial" },
    // { value: "facilities", title: "Facilities" },
    // { value: "demographics", title: "Demographics" },
    { value: "athletics", title: "Athletics" },
  ];

  // Calculate progress percentage based on current tab
  const currentTabIndex = tabs.findIndex((tab) => tab.value === activeTab);
  const progressPercentage = ((currentTabIndex + 1) / tabs.length) * 100;

  return (
    <div className="max-w-4xl">
      <Card className="border-0 shadow-xs">
        <CardContent className="pt-6">
          {/* Progress Bar */}
          {/* <ProgressBar percentage={progressPercentage} /> */}

          <PreferencesTabs
            tabs={tabs}
            activeTab={activeTab}
            onTabChange={handleTabChange}
          />

          <div className="mt-6">
            <Tabs value={activeTab}>
              <TabsContent value="geography" className="space-y-4 pt-2">
                <GeographyTab
                  preferences={preferences.geography}
                  updatePreferences={updatePreferences}
                  onSave={saveCurrentTab}
                  hasChanges={checkChanges("geography")}
                  isSaving={isSaving}
                  isReadOnly={isReadOnly}
                />
              </TabsContent>

              <TabsContent value="academics" className="space-y-4 pt-2">
                <AcademicsTab
                  preferences={preferences.academics}
                  updatePreferences={updatePreferences}
                  onSave={saveCurrentTab}
                  hasChanges={
                    checkChanges("academics") ||
                    preferences.is_rigor !== originalPreferences.is_rigor
                  }
                  isSaving={isSaving}
                  isRigor={preferences.is_rigor}
                  onRigorChange={(value) =>
                    setPreferences((prev) => ({ ...prev, is_rigor: value }))
                  }
                  themes={themes}
                  isReadOnly={isReadOnly}
                />
              </TabsContent>

              <TabsContent value="financialData" className="space-y-4 pt-2">
                <FinancialTab
                  preferences={preferences.financialData}
                  updatePreferences={updatePreferences}
                  onSave={saveCurrentTab}
                  hasChanges={checkChanges("financialData")}
                  isSaving={isSaving}
                  isReadOnly={isReadOnly}
                />
              </TabsContent>

              <TabsContent value="facilities" className="space-y-4 pt-2">
                <FacilitiesTab
                  preferences={preferences.campusFacilities}
                  updatePreferences={updatePreferences}
                  onSave={saveCurrentTab}
                  hasChanges={checkChanges("campusFacilities")}
                  isSaving={isSaving}
                  isReadOnly={isReadOnly}
                />
              </TabsContent>

              <TabsContent value="demographics" className="space-y-4 pt-2">
                <DemographicsTab
                  preferences={preferences.demographic}
                  updatePreferences={updatePreferences}
                  onSave={saveCurrentTab}
                  hasChanges={checkChanges("demographic")}
                  isSaving={isSaving}
                  isReadOnly={isReadOnly}
                />
              </TabsContent>

              <TabsContent value="athletics" className="space-y-4 pt-2">
                <AthleticsTab
                  preferences={preferences.athletics}
                  updatePreferences={updatePreferences}
                  onSave={saveCurrentTab}
                  hasChanges={checkChanges("athletics")}
                  isSaving={isSaving}
                  userGender={userGender}
                  sports={sports}
                  isReadOnly={isReadOnly}
                />
              </TabsContent>
            </Tabs>
          </div>
        </CardContent>
      </Card>

      <Dialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Unsaved Changes</DialogTitle>
          </DialogHeader>
          <p>
            You have unsaved changes in this tab. What would you like to do?
          </p>
          <DialogFooter className="flex flex-col sm:flex-row sm:justify-end gap-2 mt-4">
            <Button
              variant="outline"
              onClick={handleCancelDialog}
              disabled={isSaving}
            >
              Cancel
            </Button>
            <Button
              variant="secondary"
              onClick={handleProceedWithoutSaving}
              disabled={isSaving}
            >
              Proceed without Saving
            </Button>
            <Button onClick={handleSaveAndProceed} disabled={isSaving}>
              Save and Proceed
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
