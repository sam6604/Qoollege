export interface User {
    about: string | null;
    date_of_birth: string | null;
    email: string;
    first_name: string | null;
    gender: string | null;
    google_id: string | null;
    id: string;
    is_active: boolean;
    is_superuser: boolean;
    last_name: string | null;
    parent_email: string | null;
    phone_number: string | null;
    roles: string[]; // assuming roles are strings like ['STAFF']
    state: string;
    stripe_customer_id: string | null;
    stripe_subscription_status: string | null;
}

export interface PaginationState {
    pageIndex: number;
    pageSize: number;
    totalCount: number;
    totalPages: number;
}