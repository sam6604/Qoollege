"use client";

import { useState } from "react"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button"
import { ChevronDown } from "lucide-react";
import { AccountLinkingDialog } from "@/components/notifications/account-linkage-popup";

interface User {
  id: string;
  name: string;
  email: string;
  status: "active" | "offline";
  role: string;
  dateJoined: string;
  avatarUrl?: string;
}

const users: User[] = [
  {
    id: "1",
    name: "Michael",
    email: "MichaelW@gmail.com",
    status: "active",
    role: "Parent",
    dateJoined: "12 Aug. 2022",
    // avatarUrl: "https://hebbkx1anhila5yf.public.blob.vercel-storage.com/Varsity-D2XlmS4zRok5DPtJMikW4JF6qMPy8U.png"
  },
  {
    id: "2",
    name: "Sierra Adams",
    email: "SierraAdam@gmail.com",
    status: "offline",
    role: "Parent",
    dateJoined: "12 Aug. 2022",
    // avatarUrl: "https://hebbkx1anhila5yf.public.blob.vercel-storage.com/Varsity-D2XlmS4zRok5DPtJMikW4JF6qMPy8U.png"
  },
];

export default function RolesTable() {
  const [open, setOpen] = useState(false)

  const mockRequest = {
    name: "Adam Smith",
    email: "Adamsmith@gmail.com",
    avatarUrl: "https://hebbkx1anhila5yf.public.blob.vercel-storage.com/image-avYK3gtP5wxBxGIN8wbbqYnBNmyRU9.png",
    timestamp: "10:00 PM",
  }

  const handleAccept = () => {
    console.log("Request accepted")
    setOpen(false)
  }

  const handleDelete = () => {
    console.log("Request deleted")
    setOpen(false)
  }

  return (
    <div className="w-full px-4 mt-3">
      <div className="flex items-center justify-between py-4 rounded-full">
        <h2 className="text-xl font-semibold">Roles</h2>
        <div className="flex items-center space-x-2">
          <div className="flex items-center space-x-1 rounded-full ">
            
              <Button className="rounded-full" onClick={() => setOpen(true)}>1 Request</Button>
              <AccountLinkingDialog
                open={open}
                onOpenChange={setOpen}
                request={mockRequest}
                onAccept={handleAccept}
                onDelete={handleDelete}
              />
            

          </div>
        </div>
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="flex items-center space-x-1">
              <span>Name</span>
              <ChevronDown className="h-4 w-4" />
            </TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Roles</TableHead>
            <TableHead>Date Joined</TableHead>
            <TableHead>Detach</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {users.map((user) => (
            <TableRow key={user.id}>
              <TableCell className="flex items-center space-x-3">
                <Avatar className="h-10 w-10">
                  <AvatarImage src={user.avatarUrl} alt={user.name} />
                  <AvatarFallback>{user.name[0]}</AvatarFallback>
                </Avatar>
                <div>
                  <div className="font-medium">{user.name}</div>
                  <div className="text-sm text-gray-500">{user.email}</div>
                </div>
              </TableCell>
              <TableCell>
                <div className="flex items-center space-x-1">
                  <span
                    className={`h-2 w-2 rounded-full ${user.status === "active" ? "bg-green-500" : "bg-red-500"
                      }`}
                  />
                  <span
                    className={`capitalize ${user.status === "active"
                      ? "text-green-500"
                      : "text-red-500"
                      }`}
                  >
                    {user.status}
                  </span>
                </div>
              </TableCell>
              <TableCell>
                <div className="flex items-center space-x-1">
                  <span className="h-2 w-2 rounded-full bg-blue-500" />
                  <span className="text-blue-500">{user.role}</span>
                </div>
              </TableCell>
              <TableCell>{user.dateJoined}</TableCell>
              <TableCell>
                <Switch />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
