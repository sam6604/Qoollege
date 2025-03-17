"use client";

import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface PreferencesTab {
  value: string;
  title: string;
}

interface PreferencesTabsProps {
  tabs: PreferencesTab[];
  activeTab: string;
  onTabChange: (value: string) => void;
}

export function PreferencesTabs({
  tabs,
  activeTab,
  onTabChange,
}: PreferencesTabsProps) {
  return (
    <Tabs value={activeTab} onValueChange={onTabChange} className="w-fit">
      <TabsList className="w-fit justify-start">
        {tabs.map((tab) => (
          <TabsTrigger
            className="data-[state=active]:bg-primary data-[state=active]:text-white"
            key={tab.value}
            value={tab.value}
          >
            {tab.title}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}
