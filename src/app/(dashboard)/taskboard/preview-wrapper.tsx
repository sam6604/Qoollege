"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { UpgradePopup } from "@/components/ui/upgrade-popup";
import { TasksClient } from "./tasks-client";
import { Crown, Sparkles } from "lucide-react";
import type { GetTasksResponse } from "./actions/get-tasks";

interface PreviewWrapperProps {
  tasksData: GetTasksResponse;
  currentUserId: string;
  isLinked?: boolean;
  canEdit?: boolean;
  isPreviewMode: boolean;
}

export function PreviewWrapper({
  tasksData,
  currentUserId,
  isLinked = false,
  canEdit = true,
  isPreviewMode,
}: PreviewWrapperProps) {
  const [isUpgradePopupOpen, setIsUpgradePopupOpen] = useState(false);

  const handleUpgradeClick = () => {
    setIsUpgradePopupOpen(true);
  };

  const handleUpgradeSuccess = () => {
    // Refresh the page to show the real taskboard
    window.location.reload();
  };

  if (!isPreviewMode) {
    // If not in preview mode, just render the TasksClient normally
    return (
      <TasksClient
        tasksData={tasksData.tasks}
        tasksCount={tasksData.counts}
        currentUserId={currentUserId}
        isLinked={isLinked}
        canEdit={canEdit}
        isPreviewMode={false}
      />
    );
  }

  return (
    <>
      {/* Top Banner */}
      <div className="bg-linear-to-r from-primary/10 via-primary/5 to-primary/10 border-b border-primary/20 mb-6">
        <div className="container mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-primary/20 rounded-full">
                <Sparkles className="h-5 w-5 text-primary" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-primary">
                  You're viewing a preview
                </h2>
                <p className="text-sm text-muted-foreground">
                  Upgrade to create and manage your own tasks
                </p>
              </div>
            </div>
            <Button
              onClick={handleUpgradeClick}
              className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold px-6 py-2 rounded-lg flex items-center gap-2 shadow-lg"
            >
              <Crown className="h-4 w-4" />
              Upgrade Now
            </Button>
          </div>
        </div>
      </div>

      {/* TasksClient with preview mode */}
      <TasksClient
        tasksData={tasksData.tasks}
        tasksCount={tasksData.counts}
        currentUserId={currentUserId}
        isLinked={isLinked}
        canEdit={canEdit}
        isPreviewMode={true}
        onUpgradeClick={handleUpgradeClick}
      />

      {/* Floating Upgrade Button */}
      <div className="fixed bottom-6 right-6 z-50">
        <Button
          onClick={handleUpgradeClick}
          className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold px-6 py-3 rounded-full shadow-2xl hover:shadow-3xl transition-all duration-300 hover:scale-105 flex items-center gap-2"
          size="lg"
        >
          <Crown className="h-5 w-5" />
          <span className="hidden sm:inline">Upgrade to Premium</span>
          <span className="sm:hidden">Upgrade</span>
        </Button>
      </div>

      {/* Upgrade Popup */}
      <UpgradePopup
        isOpen={isUpgradePopupOpen}
        onClose={() => setIsUpgradePopupOpen(false)}
        onSuccess={handleUpgradeSuccess}
      />
    </>
  );
}
