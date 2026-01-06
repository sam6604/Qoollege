import { KanbanSkeleton } from "@/components/taskboard/kanban-skeleton";

export default function Loading() {
  return (
    <div className="w-full mx-auto py-6">
      {/* Header Skeleton */}
      <div className="flex flex-col gap-4 mb-6 sm:flex-row sm:justify-between sm:items-start">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <div className="h-8 w-32 bg-muted rounded animate-pulse" />
          </div>
          <div className="h-4 w-64 bg-muted/70 rounded animate-pulse mt-2" />
        </div>
        <div className="h-10 w-32 bg-muted rounded animate-pulse" />
      </div>

      {/* Tabs Skeleton */}
      <div className="flex items-center gap-2 mb-6 pb-4 border-b border-border/50">
        <div className="h-9 w-24 bg-muted rounded animate-pulse" />
        <div className="h-9 w-24 bg-muted rounded animate-pulse" />
        <div className="h-9 w-24 bg-muted rounded animate-pulse" />
      </div>

      {/* Kanban Board Skeleton */}
      <KanbanSkeleton />
    </div>
  );
}
