"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "react-hot-toast";
import {
  inviteLinkedAccount,
  revokeLinkedAccess,
  resendInvitation,
} from "@/lib/actions/linked-accounts";
import { UserPlus, Trash2, Send, Copy, CheckCircle2, Info } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { formatDistanceToNow } from "date-fns";

interface LinkedAccount {
  id: string;
  linkedUserId: string;
  linkageType: "GENERAL" | "COUNSELOR";
  name: string;
  email: string;
  createdAt: string;
}

interface Invitation {
  id: string;
  email: string;
  name: string | null;
  status: string;
  createdAt: string;
  expiresAt: string;
  token: string;
}

interface LinkedAccountsManagerProps {
  linkedAccounts: LinkedAccount[];
  invitations: Invitation[];
}

export function LinkedAccountsManager({
  linkedAccounts: initialLinkedAccounts,
  invitations: initialInvitations,
}: LinkedAccountsManagerProps) {
  const [linkedAccounts, setLinkedAccounts] = useState(initialLinkedAccounts);
  const [invitations, setInvitations] = useState(initialInvitations);
  const [isInviteDialogOpen, setIsInviteDialogOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [revokeDialogOpen, setRevokeDialogOpen] = useState(false);
  const [accountToRevoke, setAccountToRevoke] = useState<string | null>(null);

  // Form state
  const [inviteeEmail, setInviteeEmail] = useState("");
  const [inviteeName, setInviteeName] = useState("");

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!inviteeEmail || !inviteeName) {
      toast.error("Please fill in all fields");
      return;
    }

    setIsLoading(true);
    const result = await inviteLinkedAccount({
      inviteeEmail,
      inviteeName,
    });
    setIsLoading(false);

    if (!result.success || !("data" in result)) {
      const errorMessage =
        "error" in result ? result.error : "Failed to send invitation";
      toast.error(errorMessage);
      return;
    }

    toast.success("Invitation sent successfully!");
    setInvitations([
      {
        id: result.data.id,
        email: result.data.inviteeEmail,
        name: result.data.inviteeName,
        status: result.data.status,
        createdAt: result.data.createdAt,
        expiresAt: result.data.expiresAt,
        token: result.data.token,
      },
      ...invitations,
    ]);
    setInviteeEmail("");
    setInviteeName("");
    setIsInviteDialogOpen(false);
  };

  const handleRevoke = async () => {
    if (!accountToRevoke) return;

    setIsLoading(true);
    const result = await revokeLinkedAccess({
      linkedAccountId: accountToRevoke,
    });
    setIsLoading(false);

    if (!result.success) {
      const errorMessage =
        "error" in result ? result.error : "Failed to revoke access";
      toast.error(errorMessage);
      return;
    }

    toast.success("Access revoked successfully");
    setLinkedAccounts(
      linkedAccounts.filter((acc) => acc.id !== accountToRevoke)
    );
    setRevokeDialogOpen(false);
    setAccountToRevoke(null);
  };

  const handleResend = async (invitationId: string) => {
    setIsLoading(true);
    const result = await resendInvitation({ invitationId });
    setIsLoading(false);

    if (!result.success) {
      const errorMessage =
        "error" in result ? result.error : "Failed to resend invitation";
      toast.error(errorMessage);
      return;
    }

    toast.success("Invitation resent successfully");
  };

  const copyInvitationLink = (token: string) => {
    const link = `${window.location.origin}/sign-up/invited?token=${token}`;
    navigator.clipboard.writeText(link);
    toast.success("Invitation link copied to clipboard");
  };

  return (
    <div className="space-y-6">
      {/* Invite New Account Section */}
      <Card>
        <CardHeader>
          <CardTitle>Invite a Linked Account</CardTitle>
          <CardDescription>
            Send an invitation to a parent or guardian to give them read-only
            access to your college preparation journey.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Dialog
            open={isInviteDialogOpen}
            onOpenChange={setIsInviteDialogOpen}
          >
            <DialogTrigger asChild>
              <Button>
                <UserPlus className="mr-2 h-4 w-4" />
                Invite New Account
              </Button>
            </DialogTrigger>
            <DialogContent>
              <form onSubmit={handleInvite}>
                <DialogHeader>
                  <DialogTitle>Invite Linked Account</DialogTitle>
                  <DialogDescription>
                    Enter the details of the person you want to invite. They
                    will receive an email with instructions to sign up.
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-4">
                  <div className="space-y-2">
                    <Label htmlFor="name">Name</Label>
                    <Input
                      id="name"
                      placeholder="e.g., Parent Name"
                      value={inviteeName}
                      onChange={(e) => setInviteeName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="email">Email</Label>
                    <Input
                      id="email"
                      type="email"
                      placeholder="parent@example.com"
                      value={inviteeEmail}
                      onChange={(e) => setInviteeEmail(e.target.value)}
                      required
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setIsInviteDialogOpen(false)}
                    disabled={isLoading}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={isLoading}>
                    {isLoading ? "Sending..." : "Send Invitation"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </CardContent>
      </Card>

      {/* Pending Invitations */}
      {invitations.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Pending Invitations</CardTitle>
            <CardDescription>
              Invitations that have been sent but not yet accepted.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Sent</TableHead>
                  <TableHead>Expires</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invitations.map((invitation) => (
                  <TableRow key={invitation.id}>
                    <TableCell className="font-medium">
                      {invitation.name}
                    </TableCell>
                    <TableCell>{invitation.email}</TableCell>
                    <TableCell>
                      {formatDistanceToNow(new Date(invitation.createdAt), {
                        addSuffix: true,
                      })}
                    </TableCell>
                    <TableCell>
                      {formatDistanceToNow(new Date(invitation.expiresAt), {
                        addSuffix: true,
                      })}
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">Pending</Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleResend(invitation.id)}
                          disabled={isLoading}
                        >
                          <Send className="h-4 w-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => copyInvitationLink(invitation.token)}
                        >
                          <Copy className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Active Linked Accounts */}
      <Card>
        <CardHeader>
          <CardTitle>Active Linked Accounts</CardTitle>
          <CardDescription>
            People who currently have access to view your data.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {linkedAccounts.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <CheckCircle2 className="mx-auto h-12 w-12 mb-4 opacity-50" />
              <p>No active linked accounts yet.</p>
              <p className="text-sm mt-2">
                Invite someone to start sharing your progress!
              </p>
            </div>
          ) : (
            <TooltipProvider>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Access Granted</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {linkedAccounts.map((account) => {
                    const isCounselor = account.linkageType === "COUNSELOR";
                    
                    return (
                      <TableRow key={account.id}>
                        <TableCell className="font-medium">
                          {account.name}
                        </TableCell>
                        <TableCell>{account.email}</TableCell>
                        <TableCell>
                          {isCounselor ? (
                            <Badge variant="secondary" className="bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200">
                              Counselor
                            </Badge>
                          ) : (
                            <Badge variant="outline">Family/Guardian</Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          {formatDistanceToNow(new Date(account.createdAt), {
                            addSuffix: true,
                          })}
                        </TableCell>
                        <TableCell>
                          {isCounselor ? (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <span className="inline-block">
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="cursor-not-allowed opacity-50 pointer-events-none"
                                  >
                                    <Info className="h-4 w-4 mr-2" />
                                    Cannot Revoke
                                  </Button>
                                </span>
                              </TooltipTrigger>
                              <TooltipContent className="max-w-xs">
                                <p>
                                  Counselor access cannot be revoked directly. To remove your counselor, 
                                  please use the "Help & Support" button at the bottom left to create a support request.
                                </p>
                              </TooltipContent>
                            </Tooltip>
                          ) : (
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() => {
                                setAccountToRevoke(account.id);
                                setRevokeDialogOpen(true);
                              }}
                              disabled={isLoading}
                            >
                              <Trash2 className="h-4 w-4 mr-2" />
                              Revoke
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </TooltipProvider>
          )}
        </CardContent>
      </Card>

      {/* Revoke Confirmation Dialog */}
      <AlertDialog open={revokeDialogOpen} onOpenChange={setRevokeDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Revoke Access?</AlertDialogTitle>
            <AlertDialogDescription>
              This person will no longer be able to view your college
              preparation data. You can invite them again later if needed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setAccountToRevoke(null)}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleRevoke}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Revoke Access
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
