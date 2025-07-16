"use client"

import * as React from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Loader2 } from "lucide-react"
import { fetchWithAuth } from "@/lib/api"
import { useEffect, useState } from "react"
import { useSession } from "next-auth/react"
import toast from "react-hot-toast"
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { useQueryClient } from "@tanstack/react-query" 

interface InvitationSentDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

interface ErrorResponse {
    detail: {
        error: string;
        message: string;
    };
}


export default function SendInviteDialog({
    open,
    onOpenChange,
}: InvitationSentDialogProps) {
    const [formData, setFormData] = useState({
        firstName: "",
        lastName: "",
        email: "",
    })
    const session = useSession()
    const [userRole, setUserRole] = useState<string>()
    const [isLoading, setIsLoading] = useState(false);
    const queryClient = useQueryClient();

    useEffect(() => {
        if (session.data?.user.roles.includes("STUDENT")) {
            setUserRole("parent")
        } else {
            setUserRole("student")
        }
    }, [session.data?.user.roles])

    const handleInputChange = (field: string, value: string) => {
        setFormData((prev) => ({
            ...prev,
            [field]: value,
        }))
    }

    const handleSendInvitation = async () => {
        if (!formData || !userRole) {
            return;
        }
        setIsLoading(true);
        // Handle invitation sending logic here
        onOpenChange(true); // Open the dialog to show loading state
        try {
            const response = await fetchWithAuth(
                `${process.env.NEXT_PUBLIC_API_URL}/api/v1/parent-student/invitations/send`,
                {
                    method: "POST",
                    body: JSON.stringify({
                        recipient_email: formData.email,
                        recipient_first_name: formData.firstName,
                        recipient_last_name: formData.lastName,
                        recipient_role: userRole.toLowerCase()
                    }),
                }
            );

            const result = await response.json();

            if (!response.ok) {
                const errorResponse = result as ErrorResponse || "Failed to send invitation.";
                if (errorResponse.detail.error === "invitation_pending") {
                    toast.error(
                        <span className="text-sm">
                            This user already has a pending invitation.
                        </span>
                    );
                } else {
                    toast.error(errorResponse.detail.message || "Failed to send invitation.");
                }

                onOpenChange(false); // Close the dialog on error
                setFormData({ firstName: "", lastName: "", email: "" });
                return result;
            }

            if (response.ok) {
                toast.success(`Invitation sent to ${formData.firstName} ${formData.lastName}`)
                onOpenChange(false);
                setFormData({ firstName: "", lastName: "", email: "" });
                await queryClient.invalidateQueries({ queryKey: ['invitations-sent'] });
                return result;
            }
        } catch (error) {
            setIsLoading(false);
            toast.error("Something went wrong while sending the invitation.");
            onOpenChange(false);
        } finally {
            setIsLoading(false);
        }
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader className="w-full">
                    <DialogTitle className="text-xl">
                        Send Invitation
                    </DialogTitle>
                </DialogHeader>

                <div className="flex flex-col space-y-4 pt-4 w-full">
                    {/* First Name */}
                    <div className="flex flex-col space-y-1 w-full">
                        <Label htmlFor="firstName" className="text-sm font-medium">
                            First name
                        </Label>
                        <Input
                            id="firstName"
                            value={formData.firstName}
                            onChange={(e) => handleInputChange("firstName", e.target.value)}
                        />
                    </div>

                    {/* Last Name */}
                    <div className="flex flex-col space-y-1 w-full">
                        <Label htmlFor="lastName" className="text-sm font-medium">
                            Last name
                        </Label>
                        <Input
                            id="lastName"
                            value={formData.lastName}
                            onChange={(e) => handleInputChange("lastName", e.target.value)}
                        />
                    </div>

                    {/* Email */}
                    <div className="flex flex-col space-y-1 w-full">
                        <Label htmlFor="email" className="text-sm font-medium">
                            Email
                        </Label>
                        <Input
                            id="email"
                            type="email"
                            value={formData.email}
                            onChange={(e) => handleInputChange("email", e.target.value)}
                        />
                    </div>
                </div>

                <div className="flex flex-col justify-end sm:flex-row gap-2 sm:gap-4 mt-6">
                    <Button
                        className="flex-1 sm:flex-none sm:min-w-[120px]"
                        onClick={handleSendInvitation}
                        disabled={!formData.firstName || !formData.lastName || !formData.email || isLoading}
                    >
                        {isLoading ? (
                            <>
                                <Loader2 className=" h-4 w-4 animate-spin" />
                                Sending...
                            </>
                        ) : (
                            "Send"
                        )}
                    </Button>
                    <Button
                        variant="outline"
                        className="flex-1 sm:flex-none sm:min-w-[120px]"
                        onClick={() => onOpenChange(false)}
                        disabled={isLoading}
                    >
                        Close
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    )
}
