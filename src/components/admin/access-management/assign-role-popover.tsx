import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { fetchWithAuth } from "@/lib/api";
import { useState } from "react";
import toast from "react-hot-toast";


interface AssignUserRolePopoverProps {
    userName: string;
    userId: string;
    roles: string[]
    // optionally add currentRole or other info if needed
}

export function AssignUserRolePopover({ userName, userId, roles }: AssignUserRolePopoverProps) {
    const [open, setOpen] = useState(false);
    const [role, setRoles] = useState<string>("")
    const user_roles = ["SUPER USER", "STAFF", "STUDENT"]
    const availableRoles = user_roles.filter((r) => !roles.includes(r));

    const assignRole = async () => {
        try {
            const response = await fetchWithAuth(
                `${process.env.NEXT_PUBLIC_API_URL}/api/v1/users/role/assign?user_id=${userId}&role=${role}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                }
            }
            )
            const result = await response.json()
            console.log(result)
        } catch (error) {
            console.log(error)
        }
    }

    return (
        <>
            <Button variant="outline" onClick={() => setOpen(true)}>Assign Role</Button>
            <Dialog open={open} onOpenChange={(isOpen) => {
                if (isOpen) setRoles("");
                setOpen(isOpen);
            }}>
                <DialogContent className="sm:max-w-[425px]">
                    <DialogHeader>
                        <DialogTitle>Assign Role</DialogTitle>
                        <p className="text-sm text-muted-foreground">Assign a role to {userName}</p>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                        <div className="grid grid-cols-4 items-center gap-5">
                            <Label htmlFor="role" className="">Role</Label>
                            <div className="col-span-3">
                                <Select value={String(role)} onValueChange={(value) => setRoles(value)}>
                                    <SelectTrigger
                                        id="role"
                                    >
                                        <SelectValue placeholder="Select Role" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {availableRoles.map((role) => (
                                            <SelectItem
                                                key={role}
                                                value={String(role)}
                                            >
                                                {role}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                        <Button type="submit" onClick={() => assignRole()}>Save</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog >
        </>
    )
}
