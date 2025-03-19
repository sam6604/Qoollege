"use client";

import { useState, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { SettingsTabs } from "@/components/settings/settings-tabs";
import { PersonalInfoForm } from "@/components/settings/personal-info-form";
import { PersonalInfo } from "@/types/settings";
import ResumeUpload from "@/components/settings/resume-uploader";
import NotificationSettings from "@/components/settings/notification-settings";
import { useSidebar } from "@/components/ui/sidebar";
import AccountSettingsPage from "@/components/settings/account-details";
import { fetchWithAuth } from "@/lib/api"; 
import Loader from "@/components/ui/loader"; 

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
  const [googleId, setGoogleId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const { state } = useSidebar();
  const isExpanded = state === "expanded";

  useEffect(() => {
    const fetchUserData = async () => {
      try {
        setIsLoading(true);
        const response = await fetchWithAuth(
          `${process.env.NEXT_PUBLIC_API_URL}/api/v1/users/me`,
          {
            method: "GET",
          }
        );

        if (!response.ok) {
          throw new Error("Failed to fetch user data");
        }

        const userData = await response.json();
        setGoogleId(userData.google_id); 
      } catch (error) {
        console.error("Error fetching user data:", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchUserData();
  }, []);

  const handleSubmit = (data: PersonalInfo) => {
    console.log("Form submitted:", data);
  };

  const tabs = useMemo(() => {
    console.log("googleId:", googleId); 
    return googleId
      ? baseTabs.filter((tab) => tab.value !== "account-details")
      : baseTabs;
  }, [googleId]);

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-screen">
        <Loader className="w-12 h-12" />
      </div>
    );
  }

  return (
    <main className="mt-4">
      <div
        className="sticky top-16 left-0 bg-white z-10 py-4 shadow-sm px-4 transition-all duration-200 ease-linear"
        style={{
          left: isExpanded ? "var(--sidebar-width)" : "0",
        }}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-4 gap-4">
          <h1 className="text-2xl font-semibold">Settings</h1>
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
        {activeTab === "account-details" && !googleId && (
          <AccountSettingsPage />
        )}
      </div>
    </main>
  );
}
