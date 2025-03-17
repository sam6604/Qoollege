"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { SettingsTabs } from "@/components/settings/settings-tabs";
import { PersonalInfoForm } from "@/components/settings/personal-info-form";
import { PersonalInfo } from "@/types/settings";
import ResumeUpload from "@/components/settings/resume-uploader";
import NotificationSettings from "@/components/settings/notification-settings";
import { useSidebar } from "@/components/ui/sidebar";
import AccountSettingsPage from "@/components/settings/account-details";
import { useSession } from "next-auth/react";

const baseTabs = [
  { title: "Personal Info", value: "personal-info" },
  { title: "Education Details", value: "education-details" },
  { title: "Account Privacy", value: "account-details" },
  // { title: "Notifications", value: "notifications" },
  // { title: "Password", value: "password" },
  // { title: "Email", value: "email" },
];

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState("personal-info");
  const { data: session } = useSession(); 
  const handleSubmit = (data: PersonalInfo) => {
    console.log("Form submitted:", data);
  };
  const { state } = useSidebar();
  const isExpanded = state === "expanded";

  const hasGoogleId = session?.user?.firstName //.google_id;

  const tabs = hasGoogleId ? baseTabs : baseTabs.filter(tab => tab.value !== "account-details");

  return (
    <main className=" mt-4">
      <div
        className="sticky top-16 left-0 bg-white z-10 py-4 shadow-sm px-4 transition-all duration-200 ease-linear"
        style={{
          left: isExpanded ? "var(--sidebar-width)" : "0",
        }}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-4 gap-4">
          <h1 className="text-2xl font-semibold">Settings</h1>
          {/* <div className="flex gap-2">
            <Button variant="outline" className="flex-1 sm:flex-initial">
              Cancel
            </Button>
            <Button className="bg-[#1939B7] hover:bg-[#1939B7]/90 text-white flex-1 sm:flex-initial">Save</Button>
          </div> */}
        </div>
        <SettingsTabs
          tabs={tabs}
          activeTab={activeTab}
          onTabChange={setActiveTab}
        />
      </div>
      <div className="p-4">
        {activeTab === "personal-info" && (
          <PersonalInfoForm onSubmit={handleSubmit} />
        )}
        {activeTab === "notifications" && <NotificationSettings />}
        {activeTab === "education-details" && <ResumeUpload />}
        {activeTab === "account-details" && hasGoogleId && (
          <AccountSettingsPage />
        )}
      </div>
    </main>
  );
}
