"use client";

import { Bell, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import Link from "next/link";
import { useEffect, useState, useCallback } from "react";
import {
  getUserNotifications,
  getUnreadNotificationCount,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  deleteNotification,
  type NotificationResponse,
} from "@/lib/services/notification-service";
import { cn } from "@/lib/utils";
import dayjs from "dayjs";
import relativeTime from "dayjs/plugin/relativeTime";
import utc from "dayjs/plugin/utc";
import timezone from "dayjs/plugin/timezone";
import { Avatar, AvatarFallback, AvatarImage } from "../ui/avatar";
import { generateNotificationUrl } from "@/lib/generate-notification-url";
import { Skeleton } from "@/components/ui/skeleton";
dayjs.extend(relativeTime);
dayjs.extend(utc);
dayjs.extend(timezone);

interface NotificationsPopoverProps {
  initialUnreadCount?: number;
  pollingInterval?: number; // milliseconds, default 60000 (60 seconds with exponential backoff)
}

export function NotificationsPopover({
  initialUnreadCount = 0,
  pollingInterval = 60000, // Increased from 30s to 60s
}: NotificationsPopoverProps) {
  const [notifications, setNotifications] = useState<NotificationResponse[]>(
    []
  );
  const [unreadCount, setUnreadCount] = useState(initialUnreadCount);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isFetching, setIsFetching] = useState(false);
  const [currentInterval, setCurrentInterval] = useState(pollingInterval);

  const fetchNotifications = useCallback(async () => {
    setIsFetching(true);
    try {
      const [notifsResult, countResult] = await Promise.all([
        getUserNotifications(20, 0, false),
        getUnreadNotificationCount(),
      ]);

      if (notifsResult.success && countResult.success) {
        // paginated response
        setNotifications(notifsResult.data.notifications);
        // Only count notifications that are actually displayed and unread
        const newUnreadCount = notifsResult.data.notifications.filter(
          (n) => !n.isRead
        ).length;
        const hadNewNotifications = newUnreadCount > unreadCount;

        setUnreadCount(newUnreadCount);

        // Reset to base interval if new notifications arrived, otherwise increase
        if (hadNewNotifications) {
          setCurrentInterval(pollingInterval);
        } else {
          // Exponential backoff: increase interval up to 5 minutes
          setCurrentInterval((prev) => Math.min(prev * 1.5, 300000));
        }
      }
    } catch (error) {
      console.error("Failed to fetch notifications:", error);
    } finally {
      setIsFetching(false);
    }
  }, [pollingInterval, unreadCount]);

  const handleMarkAsRead = async (notificationId: string) => {
    try {
      const response = await markNotificationAsRead(notificationId);
      if (response.success) {
        setNotifications((prev) =>
          prev.map((n) =>
            n.id === notificationId ? { ...n, isRead: true } : n
          )
        );
        setUnreadCount((prev) => Math.max(0, prev - 1));
      }
    } catch (error) {
      console.error("Failed to mark notification as read:", error);
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      setIsLoading(true);
      const result = await markAllNotificationsAsRead();
      if (result.success) {
        setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
        setUnreadCount(0);
      }
    } catch (error) {
      console.error("Failed to mark all as read:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async (notificationId: string) => {
    try {
      const notification = notifications.find((n) => n.id === notificationId);
      const result = await deleteNotification(notificationId);
      if (result.success) {
        setNotifications((prev) => prev.filter((n) => n.id !== notificationId));
        if (notification && !notification.isRead) {
          setUnreadCount((prev) => Math.max(0, prev - 1));
        }
      }
    } catch (error) {
      console.error("Failed to delete notification:", error);
    }
  };

  const handleNotificationClick = (notification: NotificationResponse) => {
    if (!notification.isRead) {
      handleMarkAsRead(notification.id);
    }
    // Close popover when navigating
    setIsOpen(false);
  };

  // Fetch notifications when popover opens
  useEffect(() => {
    if (isOpen) {
      fetchNotifications();
    }
  }, [isOpen, fetchNotifications]);

  // Poll for new notifications with exponential backoff
  useEffect(() => {
    const interval = setInterval(() => {
      getUnreadNotificationCount()
        .then((result) => {
          if (result.success) {
            const hadNewNotifications = result.data > unreadCount;
            setUnreadCount(result.data);

            // Reset interval if new notifications arrived
            if (hadNewNotifications) {
              setCurrentInterval(pollingInterval);
            }
          }
        })
        .catch(console.error);
    }, currentInterval);

    return () => clearInterval(interval);
  }, [currentInterval, pollingInterval, unreadCount]);

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative">
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <span className="absolute top-1 right-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[10px] font-medium text-white">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[400px] p-0" align="end" sideOffset={8}>
        <div className="flex items-center justify-between p-4 border-b">
          <h2 className="text-xl font-medium">Notifications</h2>
          {unreadCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleMarkAllAsRead}
              disabled={isLoading}
              className="text-blue-600 hover:text-blue-700"
            >
              <Check className="h-4 w-4 mr-1" />
              Mark all read
            </Button>
          )}
        </div>

        {isFetching ? (
          <div className="p-4">
            {[...Array(4)].map((_, i) => (
              <Skeleton key={i} className="h-12 w-full mb-3 rounded bg-card" />
            ))}
          </div>
        ) : notifications.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-8 text-center">
            <Bell className="h-12 w-12 text-muted mb-3" />
            <p className="text-muted-foreground font-medium">
              No notifications yet
            </p>
            <p className="text-sm text-muted-foreground mt-1">
              We'll notify you when something happens
            </p>
          </div>
        ) : (
          <>
            <ScrollArea className="h-[400px]">
              {notifications.map((notification) => {
                const actionUrl = generateNotificationUrl({
                  entityType: notification.entityType,
                  entityId: notification.entityId,
                  metadata: notification.metadata,
                });

                return (
                  <div
                    key={notification.id}
                    className={cn(
                      "group relative flex items-start gap-3 p-4 bg-card/80 hover:bg-card transition-colors border-b last:border-b-0",
                      !notification.isRead && "border-primary/30 bg-primary/5"
                    )}
                  >
                    {!notification.isRead && (
                      <div className="w-2 h-2 bg-primary rounded-full mt-4" />
                    )}
                    {actionUrl ? (
                      <Link
                        href={actionUrl}
                        className="flex items-start gap-3 flex-1 min-w-0"
                        onClick={() => handleNotificationClick(notification)}
                      >
                        <NotificationContent notification={notification} />
                      </Link>
                    ) : (
                      <div className="flex items-start gap-3 flex-1 min-w-0">
                        <NotificationContent notification={notification} />
                      </div>
                    )}
                  </div>
                );
              })}
            </ScrollArea>

            {/* View All Link */}
            <div className="border-t p-3 text-center">
              <Link
                href="/notifications"
                className="text-sm font-medium text-blue-600 hover:text-blue-700 transition-colors"
                onClick={() => setIsOpen(false)}
              >
                View all notifications
              </Link>
            </div>
          </>
        )}
      </PopoverContent>
    </Popover>
  );
}

function NotificationContent({
  notification,
}: {
  notification: NotificationResponse;
}) {
  return (
    <>
      <div className="shrink-0">
        <div className="h-10 w-10">
          <Avatar>
            {notification.actor?.image ? (
              <AvatarImage
                src={notification.actor.image}
                alt={notification.actor.name || "User"}
              />
            ) : (
              <AvatarFallback>
                {notification.actor?.name
                  ? notification.actor.name[0].toUpperCase()
                  : "🔔"}
              </AvatarFallback>
            )}
          </Avatar>
        </div>
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs text-muted-foreground">
          {dayjs.utc(notification.createdAt).local().fromNow()}
        </p>
        <p className="text-sm font-medium leading-tight mb-1 text-foreground">
          {notification.title}
        </p>
        {notification.message && (
          <p className="text-sm text-muted-foreground leading-snug">
            {notification.message}
          </p>
        )}
      </div>
    </>
  );
}
