"use client"

import { Bell, ChevronDown, Search } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { ScrollArea } from "@/components/ui/scroll-area"

interface NotificationItem {
  id: string
  icon: string
  title: string
  action: string
  time: string
}

export default function NotificationsPanel() {
  const notifications: Record<string, NotificationItem[]> = {
    Today: [
      {
        id: "1",
        icon: "/placeholder.svg?height=40&width=40",
        title: "New university suggestion.",
        action: "Click here to view.",
        time: "10:00 PM",
      },
      {
        id: "2",
        icon: "/placeholder.svg?height=40&width=40",
        title: "New university suggestion.",
        action: "Click here to view.",
        time: "10:00 PM",
      },
      {
        id: "3",
        icon: "/placeholder.svg?height=40&width=40",
        title: "New university suggestion.",
        action: "Click here to view status.",
        time: "10:00 PM",
      },
    ],
    Yesterday: [
      {
        id: "4",
        icon: "/placeholder.svg?height=40&width=40",
        title: "New university suggestion.",
        action: "Click here to view.",
        time: "10:00 PM",
      },
      {
        id: "5",
        icon: "/placeholder.svg?height=40&width=40",
        title: "New university suggestion.",
        action: "Click here to view.",
        time: "10:00 PM",
      },
      {
        id: "6",
        icon: "/placeholder.svg?height=40&width=40",
        title: "New university suggestion.",
        action: "Click here to view.",
        time: "10:00 PM",
      },
    ],
    Older: [
      {
        id: "4",
        icon: "/placeholder.svg?height=40&width=40",
        title: "New university suggestion.",
        action: "Click here to view.",
        time: "10:00 PM",
      },
      {
        id: "5",
        icon: "/placeholder.svg?height=40&width=40",
        title: "New university suggestion.",
        action: "Click here to view.",
        time: "10:00 PM",
      },
      {
        id: "6",
        icon: "/placeholder.svg?height=40&width=40",
        title: "New university suggestion.",
        action: "Click here to view.",
        time: "10:00 PM",
      },
    ],
  }

  return (
    <div className="">
      {/* Notifications Content */}
      <div className="max-w-8xl my-3 ">
      <div className="bg-white rounded-lg shadow">
      <div className="flex items-center justify-between mt-8 p-4 border-b">
            <h2 className="text-lg font-semibold">Notifications</h2>
            <Button variant="link" className="text-blue-600 hover:text-blue-700">
              Mark All As Read
            </Button>
          </div>
          </div>
          </div>
      <div className="max-w-8xl mx-auto">
        <div className="bg-white rounded-lg shadow ">
            {Object.entries(notifications).map(([date, items]) => (
              <div key={date} className="mb-3 ">
                <div className=" px-4 py-2 bg-gray-50 border-y">
                  <h3 className="text-sm font-medium text-gray-500">{date}</h3>
                </div>
                {items.map((notification) => (
                  <div
                    key={notification.id}
                    className="flex items-start gap-4 p-4 hover:bg-gray-50 transition-colors border-b last:border-b-0"
                  >
                    <img src={notification.icon || "/placeholder.svg"} alt="" className="h-10 w-10 rounded-full" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium">{notification.title}</p>
                      <p className="text-sm text-blue-600 hover:underline cursor-pointer">{notification.action}</p>
                    </div>
                    <span className="text-sm text-gray-500 whitespace-nowrap">{notification.time}</span>
                  </div>
                ))}
              </div>
            ))}
          
        </div>
      </div>
    </div>
  )
}

