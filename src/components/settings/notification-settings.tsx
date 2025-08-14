"use client";

import { useState } from "react";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

interface NotificationSetting {
  id: string;
  title: string;
  description: string;
  enabled: boolean;
}

export default function NotificationSettings() {
  const [settings, setSettings] = useState<NotificationSetting[]>([
    {
      id: "promotional",
      title: "Promotional Emails",
      description: "Receive promotional emails from Hirehost.",
      enabled: true,
    },
    {
      id: "suggestions",
      title: "New suggestions.",
      description: "Receive notifications about new colleges",
      enabled: true,
    },
    {
      id: "messages",
      title: "Messages Notification.",
      description: "Receive message notifications.",
      enabled: true,
    },
  ]);

  const handleToggle = (id: string) => {
    setSettings(
      settings.map((setting) =>
        setting.id === id ? { ...setting, enabled: !setting.enabled } : setting
      )
    );
  };

  return (
    <div className="w-full max-w-7xl">
      <h2 className="text-lg font-medium mb-6">Notifications</h2>

      <div className="space-y-6">
        {settings.map((setting) => (
          <div
            key={setting.id}
            className="flex flex-row items-center justify-between space-x-4"
          >
            <div className="flex-1 space-y-1">
              <Label htmlFor={setting.id} className="text-base">
                {setting.title}
              </Label>
              <p className="text-sm text-muted-foreground">
                {setting.description}
              </p>
            </div>
            <Switch
              id={setting.id}
              checked={setting.enabled}
              onCheckedChange={() => handleToggle(setting.id)}
            />
          </div>
        ))}
      </div>

      <div className="mt-14 flex justify-end gap-4">
        <Button variant="outline">Cancel</Button>
        <Button>Update</Button>
      </div>
    </div>
  );
}
