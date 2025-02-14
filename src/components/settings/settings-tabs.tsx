import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { SettingsTab } from "@/types/settings"

interface SettingsTabsProps {
  tabs: SettingsTab[]
  activeTab: string
  onTabChange: (value: string) => void
}

export function SettingsTabs({ tabs, activeTab, onTabChange }: SettingsTabsProps) {
  return (
    <Tabs value={activeTab} onValueChange={onTabChange} className="w-fit">
      <TabsList className="w-fit justify-start">
        {tabs.map((tab) => (
          <TabsTrigger className="data-[state=active]:bg-primary data-[state=active]:text-white" key={tab.value} value={tab.value}>
            {tab.title}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  )
}




