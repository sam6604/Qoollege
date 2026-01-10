"use client";

import { useState, useMemo, useEffect } from "react";
import {
  markNotificationAsRead,
  markAllNotificationsAsRead,
  deleteNotification,
  getUserNotifications,
  type NotificationResponse,
} from "@/lib/services/notification-service";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Bell, Check, Trash2, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { generateNotificationUrl } from "@/lib/generate-notification-url";
import dayjs from "dayjs";
import relativeTime from "dayjs/plugin/relativeTime";
import utc from "dayjs/plugin/utc";
import timezone from "dayjs/plugin/timezone";
import { useRouter, useSearchParams } from "next/navigation";

dayjs.extend(relativeTime);
dayjs.extend(utc);
dayjs.extend(timezone);

interface NotificationsPageClientProps {
  initialNotifications: NotificationResponse[];
  initialPage: number;
  hasMore: boolean;
  totalUnread: number;
  total: number;
  limit: number;
  offset: number;
  initialTab?: string;
}

export function NotificationsPageClient({
  initialNotifications,
  initialPage,
  hasMore,
  totalUnread,
  total,
  limit,
  offset,
  initialTab = "all",
}: NotificationsPageClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [activeTab, setActiveTab] = useState(initialTab);

  // Separate state for "all" notifications
  const [allNotifications, setAllNotifications] = useState<
    NotificationResponse[]
  >(initialTab === "all" ? initialNotifications : []);
  const [allPage, setAllPage] = useState(
    initialTab === "all" ? initialPage : 1
  );
  const [allTotal, setAllTotal] = useState(initialTab === "all" ? total : 0);
  const [allHasMore, setAllHasMore] = useState(
    initialTab === "all" ? hasMore : false
  );
  const [allLoading, setAllLoading] = useState(false);

  // Separate state for "unread" notifications
  const [unreadNotifications, setUnreadNotifications] = useState<
    NotificationResponse[]
  >(initialTab === "unread" ? initialNotifications : []);
  const [unreadPage, setUnreadPage] = useState(
    initialTab === "unread" ? initialPage : 1
  );
  const [unreadTotal, setUnreadTotal] = useState(
    initialTab === "unread" ? total : 0
  );
  const [unreadHasMore, setUnreadHasMore] = useState(
    initialTab === "unread" ? hasMore : false
  );
  const [unreadLoading, setUnreadLoading] = useState(false);

  const [totalUnreadCount, setTotalUnreadCount] = useState(totalUnread);

  const currentPage = activeTab === "all" ? allPage : unreadPage;
  const currentTotal = activeTab === "all" ? allTotal : unreadTotal;
  const currentHasMore = activeTab === "all" ? allHasMore : unreadHasMore;
  const notifications =
    activeTab === "all" ? allNotifications : unreadNotifications;
  const isLoading = activeTab === "all" ? allLoading : unreadLoading;
  const totalPages = Math.ceil(currentTotal / limit) || 1;

  const handleMarkAsRead = async (notificationId: string) => {
    try {
      const response = await markNotificationAsRead(notificationId);
      if (response.success) {
        // Update both all and unread notifications
        setAllNotifications((prev) =>
          prev.map((n) =>
            n.id === notificationId ? { ...n, isRead: true } : n
          )
        );
        setUnreadNotifications((prev) =>
          prev.filter((n) => n.id !== notificationId)
        );
        setTotalUnreadCount((prev) => Math.max(0, prev - 1));
      }
    } catch (error) {
      console.error("Failed to mark notification as read:", error);
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      await markAllNotificationsAsRead();
      setAllNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadNotifications([]);
      setTotalUnreadCount(0);
    } catch (error) {
      console.error("Failed to mark all as read:", error);
    }
  };

  const handleDelete = async (notificationId: string) => {
    try {
      const response = await deleteNotification(notificationId);
      if (response.success) {
        const wasUnread = notifications.find(
          (n) => n.id === notificationId && !n.isRead
        );
        setAllNotifications((prev) =>
          prev.filter((n) => n.id !== notificationId)
        );
        setUnreadNotifications((prev) =>
          prev.filter((n) => n.id !== notificationId)
        );
        if (wasUnread) {
          setTotalUnreadCount((prev) => Math.max(0, prev - 1));
        }
      }
    } catch (error) {
      console.error("Failed to delete notification:", error);
    }
  };

  const fetchNotifications = async (tab: string, page: number) => {
    const isUnread = tab === "unread";
    const setLoading = isUnread ? setUnreadLoading : setAllLoading;

    setLoading(true);
    try {
      const offset = (page - 1) * limit;
      const result = await getUserNotifications(limit, offset, isUnread);

      if (result.success) {
        if (isUnread) {
          setUnreadNotifications(result.data.notifications);
          setUnreadPage(result.data.page);
          setUnreadTotal(result.data.total);
          setUnreadHasMore(result.data.hasMore);
        } else {
          setAllNotifications(result.data.notifications);
          setAllPage(result.data.page);
          setAllTotal(result.data.total);
          setAllHasMore(result.data.hasMore);
        }
      }
    } catch (error) {
      console.error("Failed to fetch notifications:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleTabChange = (tab: string) => {
    setActiveTab(tab);
    const params = new URLSearchParams(searchParams.toString());
    params.set("tab", tab);

    // Fetch data for the new tab if not already loaded
    if (tab === "unread" && unreadNotifications.length === 0) {
      params.set("page", "1");
      fetchNotifications("unread", 1);
    } else if (tab === "all" && allNotifications.length === 0) {
      params.set("page", "1");
      fetchNotifications("all", 1);
    } else {
      // Set page to current page for the tab
      params.set("page", (tab === "all" ? allPage : unreadPage).toString());
    }

    router.push(`/notifications?${params.toString()}`, { scroll: false });
  };

  const handlePageChange = (newPage: number) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("page", newPage.toString());
    params.set("tab", activeTab);
    router.push(`/notifications?${params.toString()}`);
    fetchNotifications(activeTab, newPage);
  };

  return (
    <div className="space-y-4">
      <Tabs
        value={activeTab}
        onValueChange={handleTabChange}
        className="w-full"
      >
        {/* Actions Bar */}
        <div className="flex items-center justify-between gap-4 flex-wrap mb-4">
          <TabsList>
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="unread">
              Unread ({totalUnreadCount})
            </TabsTrigger>
          </TabsList>

          {totalUnreadCount > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleMarkAllAsRead}
              className="gap-2"
            >
              <Check className="h-4 w-4" />
              Mark all as read
            </Button>
          )}
        </div>

        {/* All Notifications Tab */}
        <TabsContent value="all" className="mt-0 space-y-4">
          {allLoading ? (
            <div className="space-y-2">
              {[...Array(5)].map((_, i) => (
                <div
                  key={i}
                  className="h-24 bg-muted animate-pulse rounded-lg"
                />
              ))}
            </div>
          ) : notifications.length === 0 ? (
            <EmptyState message="We'll notify you when something happens" />
          ) : (
            <>
              <NotificationsList
                notifications={notifications}
                onMarkAsRead={handleMarkAsRead}
                onDelete={handleDelete}
              />

              {/* Pagination Controls */}
              {(currentPage > 1 || currentHasMore) && (
                <div className="flex items-center justify-between pt-4 border-t">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handlePageChange(currentPage - 1)}
                    disabled={currentPage === 1}
                    className="gap-2"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Previous
                  </Button>

                  <span className="text-sm text-muted-foreground">
                    Page {currentPage} of {totalPages}
                  </span>

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handlePageChange(currentPage + 1)}
                    disabled={!currentHasMore}
                    className="gap-2"
                  >
                    Next
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              )}
            </>
          )}
        </TabsContent>

        {/* Unread Notifications Tab */}
        <TabsContent value="unread" className="mt-0 space-y-4">
          {unreadLoading ? (
            <div className="space-y-2">
              {[...Array(5)].map((_, i) => (
                <div
                  key={i}
                  className="h-24 bg-muted animate-pulse rounded-lg"
                />
              ))}
            </div>
          ) : notifications.length === 0 ? (
            <EmptyState message="You're all caught up!" />
          ) : (
            <>
              <NotificationsList
                notifications={notifications}
                onMarkAsRead={handleMarkAsRead}
                onDelete={handleDelete}
              />

              {/* Pagination Controls */}
              {(currentPage > 1 || currentHasMore) && (
                <div className="flex items-center justify-between pt-4 border-t">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handlePageChange(currentPage - 1)}
                    disabled={currentPage === 1}
                    className="gap-2"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Previous
                  </Button>

                  <span className="text-sm text-muted-foreground">
                    Page {currentPage} of {totalPages}
                  </span>

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handlePageChange(currentPage + 1)}
                    disabled={!currentHasMore}
                    className="gap-2"
                  >
                    Next
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              )}
            </>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

function NotificationsList({
  notifications,
  onMarkAsRead,
  onDelete,
}: {
  notifications: NotificationResponse[];
  onMarkAsRead: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  return (
    <div className="space-y-2">
      {notifications.map((notification) => (
        <NotificationCard
          key={notification.id}
          notification={notification}
          onMarkAsRead={onMarkAsRead}
          onDelete={onDelete}
        />
      ))}
    </div>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <Bell className="h-16 w-16  mb-4" />
      <h3 className="text-lg font-medium text-foreground mb-1">
        No notifications
      </h3>
      <p className="text-sm text-muted-foreground">{message}</p>
    </div>
  );
}

function NotificationCard({
  notification,
  onMarkAsRead,
  onDelete,
}: {
  notification: NotificationResponse;
  onMarkAsRead: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  const actionUrl = generateNotificationUrl({
    entityType: notification.entityType,
    entityId: notification.entityId,
    metadata: notification.metadata,
  });

  const handleClick = () => {
    if (!notification.isRead) {
      onMarkAsRead(notification.id);
    }
  };

  const content = (
    <div className="flex items-start gap-4 flex-1 min-w-0">
      {/* Avatar */}
      {/* Unread indicator */}
      {!notification.isRead && (
        <div className="mt-4 w-2 h-2 bg-primary rounded-full" />
      )}

      <div className="shrink-0">
        <Avatar className="h-12 w-12">
          {notification.actor?.image ? (
            <AvatarImage
              src={notification.actor.image}
              alt={notification.actor.name || "User"}
            />
          ) : (
            <AvatarFallback className="text-lg">
              {notification.actor?.name
                ? notification.actor.name[0].toUpperCase()
                : "🔔"}
            </AvatarFallback>
          )}
        </Avatar>
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0 py-1">
        <div className="flex items-start justify-between gap-2 mb-1">
          <h4 className="text-sm font-semibold text-foreground leading-tight">
            {notification.title}
          </h4>
          <span className="text-xs text-muted-foreground shrink-0">
            {dayjs.utc(notification.createdAt).local().fromNow()}
          </span>
        </div>

        {notification.message && (
          <p className="text-sm text-muted-foreground leading-snug mb-2">
            {notification.message}
          </p>
        )}

        <div className="flex items-center gap-2">
          <NotificationBadge entityType={notification.entityType} />
        </div>
      </div>
    </div>
  );

  return (
    <div
      className={cn(
        "group relative rounded-lg border bg-card p-4 transition-all hover:shadow-md",
        !notification.isRead && "border-primary/30 bg-primary/5"
      )}
    >
      <div className="flex items-start gap-3 pl-4">
        {actionUrl ? (
          <Link
            href={actionUrl}
            className="flex-1 min-w-0"
            onClick={handleClick}
          >
            {content}
          </Link>
        ) : (
          <div className="flex-1 min-w-0">{content}</div>
        )}

        {/* Actions */}
        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          {!notification.isRead && (
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={(e) => {
                e.preventDefault();
                onMarkAsRead(notification.id);
              }}
              title="Mark as read"
            >
              <Check className="h-4 w-4 text-muted-foreground" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

function NotificationBadge({ entityType }: { entityType: string }) {
  const badges: Record<string, { label: string; className: string }> = {
    ADMIN_COLLEGE_COMMENT_MENTION: {
      label: "Mention",
      className: "bg-accent text-accent-foreground",
    },
    ADMIN_COLLEGE_COMMENT_REPLY: {
      label: "Reply",
      className: "bg-accent text-accent-foreground",
    },
    UNIVERSITY_ASSIGNED: {
      label: "University",
      className: "bg-primary/10 text-primary",
    },
    UNIVERSITY_UNASSIGNED: {
      label: "University",
      className: "bg-muted text-muted-foreground",
    },
    TASK_ASSIGNED: {
      label: "Task",
      className: "bg-secondary text-secondary-foreground",
    },
    TASK_UPDATED: {
      label: "Task",
      className: "bg-secondary text-secondary-foreground",
    },
    TASK_COMPLETED: {
      label: "Task",
      className: "bg-muted text-muted-foreground",
    },
    TASK_OVERDUE: {
      label: "Overdue",
      className: "bg-destructive text-destructive-foreground",
    },
    TASK_DUE_SOON: {
      label: "Due Soon",
      className: "bg-primary/10 text-primary",
    },
    STAFF_INVITATION: {
      label: "Invitation",
      className: "bg-accent text-accent-foreground",
    },
    UNIVERSITY_APPROVED: {
      label: "Approved",
      className: "bg-primary/10 text-primary",
    },
    UNIVERSITY_REJECTED: {
      label: "Rejected",
      className: "bg-destructive text-destructive-foreground",
    },
    TEST_SHARED: {
      label: "Test",
      className: "bg-muted text-muted-foreground",
    },
    SYSTEM_ANNOUNCEMENT: {
      label: "Announcement",
      className: "bg-muted text-muted-foreground",
    },
  };

  const badge = badges[entityType] || {
    label: "Notification",
    className: "bg-muted text-muted-foreground",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium",
        badge.className
      )}
    >
      {badge.label}
    </span>
  );
}
