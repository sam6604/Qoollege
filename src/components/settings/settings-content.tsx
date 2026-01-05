"use client";

import { useState, useMemo } from "react";
import { SettingsTabs } from "./settings-tabs";
import { PersonalInfoForm } from "@/components/settings/personal-info-form";
import EducationDetails from "@/components/settings/education-details";
import AccountSettingsPage from "@/components/settings/account-details";
import { PersonalInfo } from "@/types/settings";
import { Card } from "../ui/card";

const baseTabs = [
  { title: "Personal Info", value: "personal-info" },
  { title: "Education Details", value: "education-details" },
  { title: "Account Privacy", value: "account-details" },
];

interface SettingsContentProps {
  userData: any; // API response passed as a prop
}

export default function SettingsContent({ userData }: SettingsContentProps) {
  const [activeTab, setActiveTab] = useState("personal-info");
  // Filter tabs based on googleId from userData
  const tabs = useMemo(() => {
    return userData.google_id !== "string" && userData.google_id !== null
      ? baseTabs.filter((tab) => tab.value !== "account-details")
      : baseTabs;
  }, [userData]);

  const handleSubmit = (data: PersonalInfo) => {
    // Form submission handled by child components
  };

  return (
    <main className="">
      <Card className="sticky top-16 left-0 z-10 py-4 shadow-xs px-4 transition-all duration-200 ease-linear">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-4 gap-4">
          <h1 className="text-2xl font-semibold">Settings</h1>
        </div>
        <SettingsTabs
          tabs={tabs}
          activeTab={activeTab}
          onTabChange={setActiveTab}
        />
      </Card>

      <div className="p-4">
        {activeTab === "personal-info" && (
          <PersonalInfoForm initialData={userData} onSubmit={handleSubmit} />
        )}
        {activeTab === "education-details" && (
          <EducationDetails userData={userData} />
        )}
        {activeTab === "account-details" && <AccountSettingsPage />}
      </div>
    </main>
  );
}
