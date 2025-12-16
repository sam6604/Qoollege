"use client";
import React from "react";
import {
  Tabs,
  TabsList,
  TabsTab,
} from "@/components/animate-ui/components/base/tabs";
import { Archive, CheckCircle2Icon } from "lucide-react";

export default function TaskTabs({
  counts,
  archiveFilter = "active",
  setArchiveFilter,
}: {
  counts: {
    active: number;
    archived: number;
    all: number;
  };
  archiveFilter?: "active" | "archived" | "all";
  setArchiveFilter?: (value: "active" | "archived" | "all") => void;
}) {
  return (
    <div className="flex items-center gap-2 mb-6 pb-4 border-b border-border/50">
      <Tabs
        value={archiveFilter}
        onValueChange={(val: string) => {
          if (setArchiveFilter) {
            setArchiveFilter(val as "active" | "archived" | "all");
          }
        }}
        className="gap-0"
      >
        <TabsList className="bg-transparent p-0 gap-2 h-auto">
          <TabsTab
            value="active"
            className="data-selected:bg-background data-selected:shadow-sm rounded-full px-3 py-1.5 h-auto bg-muted/50 hover:bg-muted transition-all"
          >
            <CheckCircle2Icon className="h-3.5 w-3.5" />
            Active
            <span
              className={`ml-0.5 px-1.5 py-0.5 text-xs font-semibold rounded-md transition-colors ${
                archiveFilter === "active"
                  ? "bg-primary/10 text-primary"
                  : "bg-muted-foreground/10 text-muted-foreground"
              }`}
            >
              {counts.active}
            </span>
          </TabsTab>

          <TabsTab
            value="archived"
            className="data-selected:bg-background data-selected:shadow-sm rounded-full px-3 py-1.5 h-auto bg-muted/50 hover:bg-muted transition-all"
          >
            <Archive className="h-3.5 w-3.5" />
            Archived
            <span
              className={`ml-0.5 px-1.5 py-0.5 text-xs font-semibold rounded-md transition-colors ${
                archiveFilter === "archived"
                  ? "bg-primary/10 text-primary"
                  : "bg-muted-foreground/10 text-muted-foreground"
              }`}
            >
              {counts.archived}
            </span>
          </TabsTab>

          <TabsTab
            value="all"
            className="data-selected:bg-background data-selected:shadow-sm rounded-full px-3 py-1.5 h-auto bg-muted/50 hover:bg-muted transition-all"
          >
            All
            <span
              className={`ml-0.5 px-1.5 py-0.5 text-xs font-semibold rounded-md transition-colors ${
                archiveFilter === "all"
                  ? "bg-primary/10 text-primary"
                  : "bg-muted-foreground/10 text-muted-foreground"
              }`}
            >
              {counts.all}
            </span>
          </TabsTab>
        </TabsList>
      </Tabs>

      {/* {archiveFilter === "archived" && archivedCount > 0 && (
        <div className="ml-auto text-xs text-muted-foreground flex items-center gap-1.5">
          <Archive className="h-3.5 w-3.5" />
          Viewing archived tasks
        </div>
      )} */}
    </div>
  );
}
