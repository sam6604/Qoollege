import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { NotificationsPageClient } from "./notifications-page-client";
import { getUserNotifications } from "@/lib/services/notification-service";

export const metadata = {
  title: "Notifications | Qoollege",
  description: "View and manage your notifications",
};

async function NotificationsData() {
  const notifications = await getUserNotifications(50, 0, false);
  return <NotificationsPageClient initialNotifications={notifications} />;
}

export default function NotificationsPage() {
  return (
    <div className="container max-w-4xl mx-auto py-8 px-4">
      <div className="mb-6">
        <h1 className="text-3xl font-bold">Notifications</h1>
        <p className="text-gray-600 mt-1">
          Stay updated with your latest activities
        </p>
      </div>

      <Suspense
        fallback={
          <div className="space-y-4">
            {[...Array(5)].map((_, i) => (
              <Skeleton key={i} className="h-24 w-full rounded-lg" />
            ))}
          </div>
        }
      >
        <NotificationsData />
      </Suspense>
    </div>
  );
}
