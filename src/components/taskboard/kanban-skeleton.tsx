export function KanbanSkeleton() {
  const STATUS_COLUMNS = [
    { id: "pending", name: "To Do", color: "#8B5CF6" },
    { id: "in_progress", name: "In Progress", color: "#F59E0B" },
    { id: "completed", name: "Completed", color: "#10B981" },
  ];

  // Generate random number of skeleton cards per column (2-4)
  const getSkeletonCards = (columnId: string) => {
    const counts: Record<string, number> = {
      pending: 3,
      in_progress: 2,
      completed: 4,
    };
    return Array.from({ length: counts[columnId] || 2 });
  };

  return (
    <div className="h-[calc(100vh-14.5rem)] w-full overflow-hidden">
      <div className="flex gap-4 h-full px-1 sm:px-0 overflow-x-auto">
        {STATUS_COLUMNS.map((column) => (
          <div
            key={column.id}
            className="flex-1 min-w-[280px] flex flex-col gap-3"
          >
            {/* Column Header Skeleton */}
            <div
              className="flex items-center justify-between w-full px-4 py-6 rounded-lg animate-pulse"
              style={{
                backgroundColor: `${column.color}15`,
              }}
            >
              <div className="flex items-center gap-2">
                <div
                  className="h-2 w-2 rounded-full"
                  style={{
                    backgroundColor: column.color,
                  }}
                />
                <div
                  className="h-3 w-20 rounded"
                  style={{
                    backgroundColor: column.color,
                    opacity: 0.3,
                  }}
                />
              </div>
              <div
                className="h-3 w-12 rounded"
                style={{
                  backgroundColor: column.color,
                  opacity: 0.2,
                }}
              />
            </div>

            {/* Cards Container */}
            <div className="flex-1 flex flex-col gap-3 overflow-y-auto min-h-[300px]">
              {getSkeletonCards(column.id).map((_, index) => (
                <div
                  key={index}
                  className="bg-card border border-border rounded-lg p-4 space-y-3 animate-pulse"
                  style={{
                    animationDelay: `${index * 100}ms`,
                  }}
                >
                  {/* Task Title */}
                  <div className="h-4 bg-muted rounded w-3/4" />

                  {/* Task Description */}
                  <div className="space-y-2">
                    <div className="h-3 bg-muted/70 rounded w-full" />
                    <div className="h-3 bg-muted/70 rounded w-5/6" />
                  </div>

                  {/* Task Meta (category badge and date) */}
                  <div className="flex items-center justify-between pt-2">
                    <div className="h-5 bg-muted/50 rounded-full w-24" />
                    <div className="h-3 bg-muted/50 rounded w-16" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
