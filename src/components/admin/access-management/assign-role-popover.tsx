import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { fetchWithAuth } from "@/lib/api";
import { Ellipsis, Router } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";


interface AssignUserRolePopoverProps {
    userName: string;
    userId: string;
    roles: string[]
    onRoleUpdate: () => void;
    // optionally add currentRole or other info if needed
}

export function AssignUserRolePopover({ userName, userId, roles, onRoleUpdate }: AssignUserRolePopoverProps) {
    const [open, setOpen] = useState(false);
    const [role, setRoles] = useState<string>("")
    const [action, setAction] = useState<"assign" | "unassign">("assign")
    const user_roles = ["PARENT", "STAFF", "STUDENT"]
    const availableRoles = user_roles.filter((r) => !roles.includes(r));
    const assignedRoles = roles
    const [isLoading, setIsLoading] = useState(false);
    const router = useRouter()

    const rolesToDisplay = action === "assign" ? availableRoles : assignedRoles

    const assignRole = async () => {
        if (!role) {
            toast.error("Please select a role")
            return
        }
        setIsLoading(true)

        try {
            const response = await fetchWithAuth(
                `${process.env.NEXT_PUBLIC_API_URL}/api/v1/users/role/action`, {
                method: 'POST',
                body: JSON.stringify({
                    user_id: userId,
                    role: role,
                    action: action
                })
            })

            const result = await response.json()
            console.log(result, "result")

            if (response.ok) {
                const actionText = action === "assign" ? "assigned to" : "unassigned from"
                toast.success(`Role ${role} ${actionText} ${userName}`)
                setOpen(false)
                // Reset form
                setRoles("")
                setAction("assign")

                if(onRoleUpdate) {
                    onRoleUpdate()
                } else {
                    window.location.reload() // Fallback to reload if no callback provided
                }
            } else {
                toast.error(result.message || "Failed to assign role");
            }
        } catch (error) {
            console.error(error)
            toast.error(`Failed to ${action} role`)
            setIsLoading(false)
        } finally {
            setIsLoading(false) // Ensure loading state is reset
        }
    }

    const handleActionChange = (newAction: string) => {
        setAction(newAction as "assign" | "unassign")
        setRoles("") // Reset role selection when action changes
    }

    const handleOpenChange = (isOpen: boolean) => {
        if (!isOpen) {
            // Reset form when closing
            setRoles("")
            setAction("assign")
        }
        setOpen(isOpen)
    }

    return (
        <>
            <Button variant={"ghost"} size={"sm"} onClick={() => setOpen(true)}><Ellipsis className="size-6" /></Button>
            <Dialog open={open} onOpenChange={handleOpenChange}>
                <DialogContent className="sm:max-w-[425px]">
                    <DialogHeader>
                        <DialogTitle>Manage User Role</DialogTitle>
                        <p className="text-sm text-muted-foreground">Select to assign or unassign a role for {userName}</p>
                    </DialogHeader>

                    <div className="space-y-6 py-4">
                        {/* Action Selection */}
                        <div className="space-y-3">
                            <Label className="text-sm font-medium">Action</Label>
                            <RadioGroup value={action} onValueChange={handleActionChange} className="flex gap-6">
                                <div className="flex items-center space-x-2">
                                    <RadioGroupItem value="assign" id="assign" />
                                    <Label htmlFor="assign" className="cursor-pointer">
                                        Assign Role
                                    </Label>
                                </div>
                                <div className="flex items-center space-x-2">
                                    <RadioGroupItem value="unassign" id="unassign" />
                                    <Label htmlFor="unassign" className="cursor-pointer">
                                        Unassign Role
                                    </Label>
                                </div>
                            </RadioGroup>
                        </div>
                    </div>

                    <div className="space-y-3">
                        <Label htmlFor="role" className="text-sm font-medium">
                            {action === "assign" ? "Available Roles" : "Assigned Roles"}
                        </Label>
                        <Select value={role} onValueChange={setRoles}>
                            <SelectTrigger id="role">
                                <SelectValue placeholder="Select Role" />
                            </SelectTrigger>
                            <SelectContent>
                                {rolesToDisplay.length > 0 ? (
                                    rolesToDisplay.map((role) => (
                                        <SelectItem key={role} value={role}>
                                            {role}
                                        </SelectItem>
                                    ))
                                ) : (
                                    <div className="flex items-center justify-center py-2">
                                        <span className="text-sm text-muted-foreground">
                                            {action === "assign" ? "No roles available to assign" : "No roles assigned to unassign"}
                                        </span>
                                    </div>
                                )}
                            </SelectContent>
                        </Select>
                    </div>

                    <DialogFooter className="gap-2">
                        <Button variant="outline" onClick={() => setOpen(false)}>
                            Cancel
                        </Button>
                        <Button onClick={assignRole} disabled={isLoading || !role || rolesToDisplay.length === 0}>
                            {action === "assign" ? "Assign Role" : "Unassign Role"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog >
        </>
    )
}
