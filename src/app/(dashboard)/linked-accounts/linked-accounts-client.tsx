"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Loader2, Users, Send, Clock, UserPlus } from "lucide-react";
import SendInviteDialog from "@/components/parent-linking/send-invite-popup";
import { useQuery } from "@tanstack/react-query";
import { fetchWithAuth } from "@/lib/api";
import {
  Invitation,
  RelationshipsResponse,
  SentInvitation,
  SentInvitationsResponse,
} from "@/types/parent-linking";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { InvitationsReceivedResponse } from "@/types/parent-linking";
import toast from "react-hot-toast";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import LinkedAccountsTab from "@/components/parent-linking/tabs/linked-accounts-tab";
import InvitationSentTab from "@/components/parent-linking/tabs/invitation-sent-tab";
import PendingInvitationsTab from "@/components/parent-linking/tabs/pending-invitation";
import { useQueryClient } from "@tanstack/react-query";
import type { Session } from "next-auth";

interface LinkedAccountsClientProps {
  user: Session["user"];
}

export default function LinkedAccountsClient({
  user,
}: LinkedAccountsClientProps) {
  const [open, setOpen] = useState(false);
  const [acceptingCode, setAcceptingCode] = useState<string | null>(null);
  const [rejectingCode, setRejectingCode] = useState<string | null>(null);
  const [deletingRelationshipId, setDeletingRelationshipId] = useState<
    string | null
  >(null);
  const session = useSession();
  const queryClient = useQueryClient();

  // Determine user role
  const isStudent = session.data?.user.roles.includes("STUDENT");
  const isParent = session.data?.user.roles.includes("PARENT");

  const tabs = [
    {
      value: "linked-accounts",
      title: "Linked Accounts",
      icon: Users,
    },
    {
      value: "invitation-sent",
      title: isParent ? "Requests Sent" : "Invitations Sent",
      icon: Send,
    },
    {
      value: "pending-invitations",
      title: "Pending Requests",
      icon: Clock,
    },
  ];

  const {
    data: fetchReceivedInvitations,
    isLoading: isLoadingReceivedInvitations,
  } = useQuery({
    queryKey: ["relationships"],
    queryFn: async () => {
      try {
        const response = await fetchWithAuth(
          `${process.env.NEXT_PUBLIC_API_URL}/api/v1/parent-student/relationships?page=1&limit=20`
        );

        if (!response.ok) {
          toast.error(
            (await response.text()) || "Failed to fetch relationships data."
          );
        }

        const result = await response.json();
        return result;
      } catch (error) {
        console.error("Error fetching invitations:", error);
      }
    },
  });

  const relationshipData: RelationshipsResponse =
    fetchReceivedInvitations?.data;

  const { data: invitationsReceived, isLoading: isLoadingInvitationsReceived } =
    useQuery({
      queryKey: ["invitations-received"],
      queryFn: async () => {
        try {
          const response = await fetchWithAuth(
            `${process.env.NEXT_PUBLIC_API_URL}/api/v1/parent-student/invitations/received?page=1&limit=20`
          );

          if (!response.ok) {
            toast.error(
              (await response.text()) ||
                "Failed to fetch invitations received data."
            );
          }

          if (response.ok) {
            const result: InvitationsReceivedResponse = await response.json();
            return result.data.invitations;
          }
        } catch (error) {
          console.error("Error fetching invitations:", error);
        }
      },
    });

  const { data: invitationsSent, isLoading: isLoadingInvitationsSent } =
    useQuery({
      queryKey: ["invitations-sent"],
      queryFn: async () => {
        try {
          const response = await fetchWithAuth(
            `${process.env.NEXT_PUBLIC_API_URL}/api/v1/parent-student/invitations/sent?page=1&limit=20`
          );

          if (!response.ok) {
            toast.error(
              (await response.text()) ||
                "Failed to fetch invitations sent data."
            );
          }

          if (response.ok) {
            const result: SentInvitationsResponse = await response.json();

            const transformedResult: SentInvitation[] =
              result.data.invitations.map((invitation: SentInvitation) => ({
                created_at: invitation.created_at,
                expires_at: invitation.expires_at,
                invitation_id: invitation.invitation_id,
                invitation_code: invitation.invitation_code,
                recipient_role: invitation.recipient_role,
                recipient_first_name: invitation.recipient_first_name,
                recipient_last_name: invitation.recipient_last_name,
                recipient_email: invitation.recipient_email,
                status: invitation.status,
              }));
            return transformedResult;
          }
        } catch (error) {
          console.error("Error fetching invitations:", error);
          toast.error(
            "Something went wrong while fetching invitations sent data."
          );
        }
      },
    });

  const handleAccept = async (invitation_code: string) => {
    try {
      setAcceptingCode(invitation_code);
      const response = await fetchWithAuth(
        `${process.env.NEXT_PUBLIC_API_URL}/api/v1/parent-student/invitations/accept`,
        {
          method: "POST",
          body: JSON.stringify({
            invitation_code, // Assuming the request contains an ID or similar identifier
          }),
        }
      );

      if (!response.ok) {
        toast.error("Failed to accept the request. Please try again.");
      }

      if (response.ok) {
        const result = await response.json();

        toast.success(
          <span className="text-sm">Invitation accepted successfully</span>
        );

        await queryClient.invalidateQueries({
          queryKey: ["invitations-received"],
        });
        await queryClient.invalidateQueries({ queryKey: ["invitations-sent"] });
        await queryClient.invalidateQueries({ queryKey: ["relationships"] });
      }
    } catch (error) {
      toast.error(
        <span className="text-sm">
          Something went wrong while accepting the request.
        </span>
      );
    } finally {
      setAcceptingCode(null);
    }
  };

  const handleReject = async (invitation_code: string) => {
    try {
      setRejectingCode(invitation_code);
      const response = await fetchWithAuth(
        `${process.env.NEXT_PUBLIC_API_URL}/api/v1/parent-student/invitations/reject`,
        {
          method: "POST",
          body: JSON.stringify({
            invitation_code, // Assuming the request contains an ID or similar identifier
          }),
        }
      );

      if (!response.ok) {
        toast.error("Failed to reject the request. Please try again.");
      }

      if (response.ok) {
        const result = await response.json();

        toast.success(
          <span className="text-sm">Invitation rejected successfully</span>
        );

        await queryClient.invalidateQueries({
          queryKey: ["invitations-received"],
        });
        await queryClient.invalidateQueries({ queryKey: ["invitations-sent"] });
        await queryClient.invalidateQueries({ queryKey: ["relationships"] });
      }
    } catch (error) {
      toast.error(
        <span className="text-sm">
          Something went wrong while rejecting the request.
        </span>
      );
    } finally {
      setRejectingCode(null);
    }
  };

  const handleDeleteRelationship = async (relationshipId: string) => {
    try {
      setDeletingRelationshipId(relationshipId);
      const response = await fetchWithAuth(
        `${process.env.NEXT_PUBLIC_API_URL}/api/v1/parent-student/relationships/${relationshipId}`,
        {
          method: "DELETE",
        }
      );

      if (!response.ok) {
        toast.error("Failed to delete relationship. Please try again.");
      }

      if (response.ok) {
        const result = await response.json();

        toast.success(
          <span className="text-sm">Relationship deleted successfully</span>
        );

        await queryClient.invalidateQueries({ queryKey: ["relationships"] });
      }
    } catch (error) {
      toast.error(
        <span className="text-sm">
          Something went wrong while deleting the relationship.
        </span>
      );
    } finally {
      setDeletingRelationshipId(null);
    }
  };

  const pendingInvitationCount =
    invitationsReceived?.filter((inv) => inv.status === "pending").length || 0;
  const sentInvitationCount =
    invitationsSent?.filter((inv) => inv.status === "pending").length || 0;

  if (
    !fetchReceivedInvitations ||
    isLoadingReceivedInvitations ||
    isLoadingInvitationsReceived ||
    isLoadingInvitationsSent
  ) {
    return (
      <div className="flex items-center justify-center h-full gap-1 py-4">
        <Loader2 className="h-6 w-6 text-primary animate-spin mr-2" />
        <span className="text-md">Loading...</span>
      </div>
    );
  }

  return (
    <div className="w-full px-4">
      <div className="flex items-center w-full gap-6 flex-col justify-between py-6">
        <div className="flex items-center justify-between w-full">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              Linked Accounts
            </h1>
            <p className="text-gray-600 mt-1">
              {isParent
                ? "Manage access to your child's college application progress"
                : "Share your college application progress with parents or guardians"}
            </p>
          </div>
          <div className="flex items-center space-x-2">
            <Button
              className="flex items-center gap-2 shadow-xs"
              onClick={() => setOpen(true)}
            >
              <UserPlus className="h-4 w-4" />
              {isParent ? "Request Access" : "Invite"}
            </Button>
            {open && <SendInviteDialog open={open} onOpenChange={setOpen} />}
          </div>
        </div>

        <div className="flex w-full items-start flex-col">
          <Tabs className="w-full" defaultValue="linked-accounts">
            <TabsList className="w-fit justify-start gap-2 bg-gray-100 p-1">
              {tabs.map((tab) => (
                <TabsTrigger
                  key={tab.value}
                  value={tab.value}
                  className="relative data-[state=active]:bg-primary data-[state=active]:text-white flex items-center gap-2"
                >
                  <tab.icon className="h-4 w-4" />
                  <span>{tab.title}</span>

                  {tab.value === "pending-invitations" &&
                    pendingInvitationCount > 0 && (
                      <span className="absolute -top-2 -right-2 h-5 w-5 text-xs rounded-full bg-red-500 text-white flex items-center justify-center font-bold">
                        {pendingInvitationCount}
                      </span>
                    )}

                  {tab.value === "invitation-sent" &&
                    sentInvitationCount > 0 && (
                      <span className="absolute -top-2 -right-2 h-5 w-5 text-xs rounded-full bg-blue-500 text-white flex items-center justify-center font-bold">
                        {sentInvitationCount}
                      </span>
                    )}
                </TabsTrigger>
              ))}
            </TabsList>

            <TabsContent value="linked-accounts">
              <LinkedAccountsTab
                relationships={
                  relationshipData?.relationships?.filter(
                    (rel) =>
                      rel.parent.invitation_status === "accepted" &&
                      rel.student.invitation_status === "accepted"
                  ) || []
                }
                onDelete={handleDeleteRelationship}
                session={session}
                deletingId={deletingRelationshipId}
              />
            </TabsContent>

            <TabsContent value="invitation-sent">
              <InvitationSentTab
                invitations={
                  invitationsSent?.filter((inv) => inv.status === "pending") ||
                  []
                }
              />
            </TabsContent>

            <TabsContent value="pending-invitations">
              <PendingInvitationsTab
                invitations={
                  invitationsReceived?.filter(
                    (inv) => inv.status === "pending"
                  ) || []
                }
                onAccept={handleAccept}
                onReject={handleReject}
                acceptingCode={acceptingCode}
                rejectingCode={rejectingCode}
              />
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}
