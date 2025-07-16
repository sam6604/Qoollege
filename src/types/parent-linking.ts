export interface Relationship {
    relationship_id: string;
    parent: {
      id: string;
      first_name: string;
      last_name: string;
      email: string;
      invitation_status: string
    };
    student: {
      id: string;
      first_name: string;
      last_name: string;
      email: string;
      invitation_status: string
    };
    is_primary: boolean;
    created_at: string;
  }
  
  export interface RelationshipsResponse {
    relationships: Relationship[];
  }

  // export interface SendInvitationResponse {
  //   success: boolean;
  //   message: string;
  //   data: {
  //     invitation_id: string;
  //     invitation_code: string;
  //     recipient_email: string;
  //     recipient_role: "parent" | "student"; // or just string if roles may vary
  //     expires_at: string; // ISO timestamp
  //     status: "pending" | "accepted" | "expired"; // extend based on possible values
  //   };
  // }

  export interface InvitationsReceivedResponse {
    success: boolean;
    data: {
      invitations: Invitation[];
      pagination: {
        page: number;
        limit: number;
        total: number;
        total_pages: number;
      };
    };
  }
  
  export interface Invitation {
    created_at: string;
    expires_at: string;
    invitation_code: string;
    invitation_id: string;
    recipient_role: "parent" | "student";
    sender: {
      email: string;
      first_name: string;
      last_name: string;
      role: "parent" | "student";
    };
    status: "pending" | "accepted" | "declined";
  }


  export interface SentInvitation {
    invitation_id: string;
    invitation_code: string;
    recipient_email: string;
    recipient_first_name: string;
    recipient_last_name: string;
    recipient_role: "parent" | "student"; // extend if needed
    status: "pending" | "accepted" | "rejected"; // update based on all possible values
    created_at: string;
    expires_at: string;
  }

  export interface Pagination {
    page: number;
    limit: number;
    total: number;
    total_pages: number;
  }
  
  export interface SentInvitationsResponse {
    success: boolean;
    data: {
      invitations: SentInvitation[];
      pagination: Pagination;
    };
  }
  
  