import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { NotificationsPageClient } from "./notifications-page-client";
import {
  getUserNotifications,
  getUnreadNotificationCount,
  type NotificationResponse,
} from "@/lib/services/notification-service";
import { NOTIFICATIONS_PER_PAGE } from "@/lib/constants/notifications";

export const metadata = {
  title: "Notifications | Qoollege",
  description: "View and manage your notifications",
};

async function NotificationsData({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; tab?: string }>;
}) {
  const params = await searchParams;
  const page = Number(params.page) || 1;
  const tab = params.tab || "all";
  const offset = (page - 1) * NOTIFICATIONS_PER_PAGE;
  const isUnread = tab === "unread";

  const [notificationsResult, totalUnreadResult] = await Promise.all([
    getUserNotifications(NOTIFICATIONS_PER_PAGE, offset, isUnread),
    getUnreadNotificationCount(),
  ]);

  let notifications: NotificationResponse[] = [];
  let pagination = {
    total: 0,
    page,
    limit: NOTIFICATIONS_PER_PAGE,
    offset,
    hasMore: false,
  };
  if (notificationsResult.success) {
    notifications = notificationsResult.data.notifications;
    pagination = {
      total: notificationsResult.data.total,
      page: notificationsResult.data.page,
      limit: notificationsResult.data.limit,
      offset: notificationsResult.data.offset,
      hasMore: notificationsResult.data.hasMore,
    };
  }
  const totalUnread = totalUnreadResult.success ? totalUnreadResult.data : 0;

  return (
    <NotificationsPageClient
      initialNotifications={notifications}
      initialPage={pagination.page}
      hasMore={pagination.hasMore}
      totalUnread={totalUnread}
      total={pagination.total}
      limit={pagination.limit}
      offset={pagination.offset}
      initialTab={tab}
    />
  );
}

export default async function NotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; tab?: string }>;
}) {
  const params = await searchParams;

  return (
    <div className="container max-w-4xl mx-auto py-8 px-4">
      <div className="mb-6">
        <h1 className="text-3xl font-bold">Notifications</h1>
        <p className="text-muted-foreground mt-1">
          Stay updated with your latest activities
        </p>
      </div>

      <Suspense
        key={`${params.tab || "all"}-${params.page || "1"}`}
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
