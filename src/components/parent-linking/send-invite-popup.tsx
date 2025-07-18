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
import { sendInvitationSchema, SendInvitationSchemaType } from "@/types/parent-linking"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"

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
    const form = useForm<SendInvitationSchemaType>({
        resolver: zodResolver(sendInvitationSchema),
        defaultValues: {
            firstName: "",
            lastName: "",
            email: "",
        },
        shouldUnregister: true, // Unregister fields when they are removed from the form
    })

    const {
        register,
        handleSubmit,
        formState: { errors, isSubmitting },
        reset,
    } = form

    const watchedValues = form.watch();
    const isFormEmpty = !watchedValues.firstName && !watchedValues.lastName && !watchedValues.email;

    const session = useSession()
    const [userRole, setUserRole] = useState<string>()
    const queryClient = useQueryClient();

    useEffect(() => {
        if (session.data?.user.roles.includes("STUDENT")) {
            setUserRole("parent")
        } else {
            setUserRole("student")
        }
    }, [session.data?.user.roles])

    const onSubmit = async (data: SendInvitationSchemaType) => {
        if (!userRole) {
            return;
        }
        onOpenChange(true); // Open the dialog to show loading state
        try {
            const response = await fetchWithAuth(
                `${process.env.NEXT_PUBLIC_API_URL}/api/v1/parent-student/invitations/send`,
                {
                    method: "POST",
                    body: JSON.stringify({
                        recipient_email: data.email,
                        recipient_first_name: data.firstName,
                        recipient_last_name: data.lastName,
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

                } else if (errorResponse.detail.error === "user_not_found") {
                    toast.error(
                        <span className="text-sm">
                            {errorResponse.detail.message || "User not found."}
                        </span>
                    );
                } else {
                    toast.error(errorResponse.detail.message || "Failed to send invitation.");
                }

                onOpenChange(false); // Close the dialog on error
                return result;
            }

            if (response.ok) {
                toast.success(`Invitation sent to ${data.firstName} ${data.lastName}`)
                onOpenChange(false);
                reset()
                await queryClient.invalidateQueries({ queryKey: ['invitations-sent'] });
                return result;
            }
        } catch (error) {
            toast.error("Something went wrong while sending the invitation.");
            onOpenChange(false);
        }
    }

    return (
        <Dialog
            open={open}
            onOpenChange={onOpenChange}
        >
            <DialogContent className="sm:max-w-md">
                <DialogHeader className="w-full">
                    <DialogTitle className="text-xl">
                        Send Invitation
                    </DialogTitle>
                </DialogHeader>

                <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col space-y-4 pt-4 w-full">
                    {/* First Name */}
                    <div className="flex flex-col space-y-1 w-full">
                        <Label htmlFor="firstName" className="text-sm font-medium">
                            First name
                        </Label>
                        <Input
                            id="firstName"
                            {...register("firstName")}
                            placeholder="Enter your first name"
                            onChange={(e) => {
                                const value = e.target.value;
                                const cleanedValue = value.replace(/[^\p{L}'-]/gu, ""); // Keep allowed characters only
                                e.target.value = cleanedValue;
                            }}
                            maxLength={64}
                        />
                        {errors.firstName &&
                            <span className="text-sm text-red-500">{errors.firstName.message}</span>
                        }
                    </div>

                    {/* Last Name */}
                    <div className="flex flex-col space-y-1 w-full">
                        <Label htmlFor="lastName" className="text-sm font-medium">
                            Last name
                        </Label>
                        <Input
                            id="lastName"
                            {...register("lastName")}
                            placeholder="Enter your last name"
                            onChange={(e) => {
                                const value = e.target.value;
                                const cleanedValue = value.replace(/[^\p{L}'-]/gu, ""); // Keep allowed characters only
                                e.target.value = cleanedValue;
                            }}
                            maxLength={64}
                        />
                        {errors.lastName && (
                            <span className="text-sm text-red-500">{errors.lastName.message}</span>
                        )}
                    </div>

                    {/* Email */}
                    <div className="flex flex-col space-y-1 w-full">
                        <Label htmlFor="email" className="text-sm font-medium">
                            Email
                        </Label>
                        <Input
                            id="email"
                            type="email"
                            placeholder="Enter your email"
                            {...register("email", {
                                required: "Email is required",
                                setValueAs: (v) => v?.toLowerCase().trim(),
                                pattern: {
                                    value: /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/,
                                    message: "Please enter a valid email address",
                                },
                            })}
                            onChange={(e) => {
                                const input = e.target;
                                input.value = input.value
                                    .toLowerCase()
                                    .replace(/[^a-z0-9@._%+-]/g, ""); // sanitize value

                                // Trigger react-hook-form to recognize the change
                                const event = new Event("input", { bubbles: true });
                                input.dispatchEvent(event);
                            }}
                        />
                        {errors.email && (
                            <span className="text-sm text-red-500">{errors.email.message}</span>
                        )}
                    </div>
                    <div className="flex flex-col justify-end sm:flex-row gap-2 sm:gap-4 mt-6">
                        <Button
                            type="submit"
                            className="flex-1 sm:flex-none sm:min-w-[120px]"
                            disabled={isSubmitting || isFormEmpty}
                        >
                            {isSubmitting ? (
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
                            onClick={() => {
                                onOpenChange(false);
                            }}
                            disabled={isSubmitting}
                        >
                            Close
                        </Button>
                    </div>
                </form>

            </DialogContent>
        </Dialog>
    )
}
