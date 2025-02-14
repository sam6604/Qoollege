"use client"

import { Bell } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { ScrollArea } from "@/components/ui/scroll-area"
import Link from "next/link"

interface Notification {
  id: string
  title: string
  action: string
  time: string
  icon: string
}

export function NotificationsPopover() {
  const notifications: Notification[] = [
    {
      id: "1",
      title: "New university suggestion.",
      action: "Click here to view",
      time: "10:00 PM",
      icon: "/placeholder.svg?height=48&width=48",
    },
    {
      id: "2",
      title: "New university suggestion.",
      action: "Click here to view",
      time: "10:00 PM",
      icon: "/placeholder.svg?height=48&width=48",
    },
    {
      id: "3",
      title: "New university suggestion.",
      action: "Click here to view",
      time: "10:00 PM",
      icon: "/placeholder.svg?height=48&width=48",
    },
    {
      id: "4",
      title: "New university suggestion.",
      action: "Click here to view",
      time: "10:00 PM",
      icon: "/placeholder.svg?height=48&width=48",
    },
    {
      id: "5",
      title: "New university suggestion.",
      action: "Click here to view",
      time: "10:00 PM",
      icon: "/placeholder.svg?height=48&width=48",
    },
  ]

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative">
          <Bell className="h-5 w-5" />
          <span className="absolute top-1 right-1 h-2 w-2 bg-red-500 rounded-full" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[380px] p-0" align="end" sideOffset={8}>
        <div className="flex items-center justify-between p-4 border-b">
          <h2 className="text-xl font-medium">Notifications</h2>
        </div>
        <ScrollArea className="h-[400px]">
          {notifications.map((notification) => (
            <div
              key={notification.id}
              className="flex items-start gap-3 p-4 hover:bg-gray-50 transition-colors border-b last:border-b-0"
            >
              <img
                src={notification.icon || "/placeholder.svg"}
                alt=""
                className="h-12 w-12 rounded-full flex-shrink-0"
              />
              <div className="flex-1 min-w-0">
                <p className="text-base font-medium leading-none mb-1">{notification.title}</p>
                <button className="text-sm text-blue-600 hover:underline">{notification.action}</button>
              </div>
              <span className="text-sm text-gray-500 whitespace-nowrap">{notification.time}</span>
            </div>
          ))}
        </ScrollArea>
        <div className="p-4 border-t">
          <Link
            href="/notifications"
            className="text-blue-600 hover:text-blue-700 font-medium flex items-center justify-center w-full"
          >
            View All →
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  )
}

