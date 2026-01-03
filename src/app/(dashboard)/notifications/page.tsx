import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { NotificationsPageClient } from "./notifications-page-client";
import {
  getUserNotifications,
  getUnreadNotificationCount,
} from "@/lib/services/notification-service";
import { NOTIFICATIONS_PER_PAGE } from "@/lib/constants/notifications";

export const metadata = {
  title: "Notifications | Qoollege",
  description: "View and manage your notifications",
};

async function NotificationsData({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const params = await searchParams;
  const page = Number(params.page) || 1;
  const offset = (page - 1) * NOTIFICATIONS_PER_PAGE;

  const [notificationsResult, totalUnreadResult] = await Promise.all([
    getUserNotifications(NOTIFICATIONS_PER_PAGE, offset, false),
    getUnreadNotificationCount(),
  ]);

  const notifications = notificationsResult.success
    ? notificationsResult.data
    : [];
  const totalUnread = totalUnreadResult.success ? totalUnreadResult.data : 0;

  const hasMore = notifications.length === NOTIFICATIONS_PER_PAGE;

  return (
    <NotificationsPageClient
      initialNotifications={notifications}
      initialPage={page}
      hasMore={hasMore}
      totalUnread={totalUnread}
    />
  );
}

export default async function NotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const params = await searchParams;

  return (
    <div className="container max-w-4xl mx-auto py-8 px-4">
      <div className="mb-6">
        <h1 className="text-3xl font-bold">Notifications</h1>
        <p className="text-gray-600 mt-1">
          Stay updated with your latest activities
        </p>
      </div>

      <Suspense
        key={params.page || "1"}
        fallback={
          <div className="space-y-4">
            {[...Array(5)].map((_, i) => (
              <Skeleton
                key={i}
                className="bg-background h-24 w-full rounded-lg"
              />
            ))}
          </div>
        }
      >
        <NotificationsData searchParams={Promise.resolve(params)} />
      </Suspense>
    </div>
  );
}
