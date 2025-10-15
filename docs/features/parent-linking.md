# Parent Linking Module Documentation

## Overview

The Parent Linking module allows students to grant read-only access to their college application progress to parents, guardians, or other trusted individuals. Linked accounts can view test prep results, recommendations, taskboard items, and preferences, but cannot make modifications.

## Table of Contents

1. [Architecture](#architecture)
2. [Database Schema](#database-schema)
3. [User Flows](#user-flows)
4. [Components](#components)
5. [Server Actions](#server-actions)
6. [Security Considerations](#security-considerations)
7. [Future Optimizations](#future-optimizations)

---

## Architecture

### Core Concept

- **Student Users**: Have a `STUDENT` role and can invite others to view their data
- **Linked Users**: Have a `LINKED` role and can view (but not modify) student data
- **Access Model**: Many-to-many relationship between linked users and students

### Key Features

1. **Smart Invitation Handling**
   - Existing users: Instant access + login email
   - New users: Signup flow + invitation acceptance
2. **Read-Only Access**
   - UI-level hiding of modification buttons
   - Server-side validation on all mutations
3. **Account Switching**
   - Linked users can view multiple students' data
   - Seamless switching via account switcher in sidebar

---

## Database Schema

### Tables

#### `linked_account_invitations`

Stores invitation records with unique tokens for signup/acceptance.

```sql
CREATE TABLE linked_account_invitations (
  id UUID PRIMARY KEY,
  inviter_id UUID REFERENCES users(id) ON DELETE CASCADE,
  invitee_email VARCHAR(255) NOT NULL,
  invitee_name VARCHAR(255),
  token VARCHAR(255) UNIQUE NOT NULL,
  status invitation_status DEFAULT 'PENDING', -- PENDING, ACCEPTED, EXPIRED
  expires_at TIMESTAMP NOT NULL,
  accepted_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX ix_linked_account_invitations_inviter_id ON linked_account_invitations(inviter_id);
CREATE INDEX ix_linked_account_invitations_token ON linked_account_invitations(token);
```

#### `linked_account_access`

Stores the actual access relationships between linked users and students.

```sql
CREATE TABLE linked_account_access (
  id UUID PRIMARY KEY,
  linked_user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  student_user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMP DEFAULT NOW(),
  CONSTRAINT unique_linked_student_pair UNIQUE (linked_user_id, student_user_id)
);

CREATE INDEX ix_linked_account_access_linked_user_id ON linked_account_access(linked_user_id);
CREATE INDEX ix_linked_account_access_student_user_id ON linked_account_access(student_user_id);
```

#### `user_roles`

Extended to include the `LINKED` role.

```sql
-- Example roles
INSERT INTO user_roles (id, user_id, role) VALUES
  ('uuid1', 'student_id', 'STUDENT'),
  ('uuid2', 'parent_id', 'LINKED');
```

---

## User Flows

### Flow 1: Student Invites New User

1. Student navigates to `/linked-accounts`
2. Clicks "Invite New User", enters email and name
3. **Server Action**: `inviteLinkedAccount`
   - Checks if email already exists
   - If new: Creates invitation with unique token (7-day expiry)
   - Sends signup invitation email with token link
4. Invitee receives email with link: `/sign-up/invited?token=xxx`
5. Invitee fills out simplified signup form (no DOB/parent email required)
6. **Server Action**: `acceptInvitation`
   - Creates `linkedAccountAccess` entry
   - Assigns `LINKED` role to user
   - Marks invitation as `ACCEPTED`
7. User redirected to dashboard with access to student's data

### Flow 2: Student Invites Existing User

1. Student navigates to `/linked-accounts`
2. Enters email of existing user
3. **Server Action**: `inviteLinkedAccount`
   - Detects existing user
   - **Immediately** creates `linkedAccountAccess` entry
   - Assigns `LINKED` role (if not already assigned)
   - Creates invitation with `ACCEPTED` status
   - Sends login email instead of signup email
4. Existing user receives email with login link: `/sign-in?from=invitation&inviter=StudentName`
5. User logs in and sees personalized welcome message
6. User can immediately view student's data via account switcher

### Flow 3: Linked User Views Student Data

1. Linked user logs in
2. Dashboard layout detects `LINKED` role
3. **Account Switcher** appears in sidebar header
4. **Server Action**: `getAccessibleStudents` fetches all students they can view
5. User selects student from dropdown
6. URL updated with `?studentId=xxx`
7. All pages read data for selected student:
   - Recommendations page
   - Test prep page
   - Taskboard page
   - Preferences page
8. Navigation links auto-append `studentId` parameter
9. All modification UI elements hidden
10. Server-side validation prevents any mutations

### Flow 4: Student Revokes Access

1. Student goes to `/linked-accounts`
2. Sees list of active linked accounts
3. Clicks "Revoke Access" on a user
4. **Server Action**: `revokeLinkedAccess`
   - Deletes `linkedAccountAccess` entry
5. Linked user loses access immediately
6. Next time linked user tries to view, they get "Unauthorized" error

---

## Components

### Client Components

#### `LinkedAccountsManager` (`src/components/linked-accounts/linked-accounts-manager.tsx`)

Main UI for students to manage linked accounts.

**Features:**

- Invite new users (form with email/name validation)
- List pending invitations with:
  - Resend button (generates new token)
  - Copy invitation link
  - Status indicator (signed up or not)
- List active linked accounts with:
  - User details
  - Revoke access button

#### `AccountSwitcher` (`src/components/linked-accounts/account-switcher.tsx`)

Dropdown for linked users to switch between students.

**Features:**

- Fetches accessible students on mount
- Displays student names with avatars
- Updates URL with `studentId` on selection
- Syncs with `LinkedAccountContext`

#### `LinkedAccountProvider` (`src/contexts/linked-account-context.tsx`)

React Context for managing selected student ID across the app.

**State:**

```typescript
{
  selectedStudentId: string | null;
  setSelectedStudentId: (id: string | null) => void;
}
```

#### `LinkedSidebarWrapper` (`src/components/linked-accounts/linked-sidebar-wrapper.tsx`)

Wrapper that fetches subscription status for the selected student and passes it to `AppSidebar`.

**Why needed:** Sidebar needs to show/hide premium features based on the _viewed student's_ subscription, not the _linked user's_ subscription.

#### `AutoRedirect` (`src/components/linked-accounts/auto-redirect.tsx`)

Client-side redirect component used when linked users access pages without `studentId`.

**Why needed:** Avoids React hook errors from server-side redirects during component render.

### Server Components

#### `/linked-accounts` Page (`src/app/(dashboard)/linked-accounts/page.tsx`)

Server component that:

- Verifies user has `STUDENT` role (redirects if `LINKED`)
- Fetches linked accounts and invitations
- Renders `LinkedAccountsManager` with data

#### `/sign-up/invited` Page (`src/app/(auth)/sign-up/invited/page.tsx`)

Dedicated signup page for invited users:

- Validates token from URL
- Fetches inviter details
- Shows invitation context
- Renders `InvitedSignupForm`

---

## Server Actions

All located in `src/lib/actions/linked-accounts.ts`.

### `inviteLinkedAccount`

**Purpose:** Send invitation to a user (new or existing).

**Logic:**

```typescript
1. Check if invitee email exists in database
2. If exists:
   - Create linkedAccountAccess immediately
   - Assign LINKED role
   - Send login email
   - Mark invitation as ACCEPTED
3. If not exists:
   - Create invitation with unique token
   - Send signup email with token link
   - Mark invitation as PENDING
```

**Security:**

- Checks for existing pending invitations
- Validates inviter has active session
- Generates cryptographically secure tokens

### `validateInvitationToken`

**Purpose:** Verify invitation token and return inviter details.

**Validations:**

- Token exists in database
- Not already accepted
- Not expired (within 7 days)

### `acceptInvitation`

**Purpose:** Create access relationship after invited user signs up.

**Steps:**

1. Validate token (not expired, not accepted)
2. Create `linkedAccountAccess` entry
3. Assign `LINKED` role to user
4. Update invitation status to `ACCEPTED`
5. Set `acceptedAt` timestamp

**⚠️ Known Issue:** No transaction wrapper (see Future Optimizations)

### `getLinkedAccounts`

**Purpose:** Fetch student's active linked accounts and pending invitations.

**Returns:**

```typescript
{
  linkedAccounts: Array<{
    id: string;
    linkedUserId: string;
    linkedUserEmail: string;
    linkedUserName: string;
    createdAt: string;
  }>;
  invitations: Array<{
    id: string;
    inviteeEmail: string;
    inviteeName: string;
    status: "PENDING" | "ACCEPTED";
    expiresAt: string;
    createdAt: string;
  }>;
}
```

**⚠️ Known Issue:** Uses N+1 queries to fetch user details (see Future Optimizations)

### `getAccessibleStudents`

**Purpose:** Fetch all students a linked user can view.

**Returns:**

```typescript
Array<{
  id: string;
  name: string;
  email: string;
}>;
```

### `revokeLinkedAccess`

**Purpose:** Remove access for a linked user.

**Validations:**

- User is the student (owner of data)
- Access entry exists

### `resendInvitation`

**Purpose:** Generate new token and resend invitation email.

**Logic:**

- Generates new token with fresh 7-day expiry
- Updates existing invitation record
- Resends invitation email

### `verifyStudentAccess`

**Purpose:** Check if a user has permission to view a student's data.

**Used by:** All read-only pages (recommendations, taskboard, etc.)

**Returns:** `true` if:

- User is viewing their own data (student viewing self)
- User has `LINKED` role AND has explicit access to the student

---

## Security Considerations

### Current Security Measures

#### 1. **Token Security**

- 32-byte cryptographically secure random tokens
- Unique constraint on tokens
- 7-day expiration
- One-time use (marked as ACCEPTED after use)

#### 2. **Access Control**

- Server-side role checks on all pages
- `verifyStudentAccess` checks on data fetches
- Read-only validation on all mutation actions

#### 3. **Server-Side Validation**

All mutation actions include role checks:

```typescript
// Example from create-task.ts
const userRoles = await db.query.userRoles.findMany({
  where: eq(schema.userRoles.userId, session.user.id),
});

const roles = userRoles.map((role) => role.role);
if (roles.includes("LINKED")) {
  throw new Error("Linked accounts have read-only access");
}
```

Applied to:

- `create-task.ts`
- `create-default-tasks.ts`
- `update-task-status.ts`
- `create-comment.ts`

#### 4. **UI-Level Protection**

- Modification buttons hidden for `LINKED` users
- Empty states show read-only messages
- Forms disabled or not rendered

#### 5. **Data Isolation**

- Linked users can only see students they're explicitly linked to
- No student data leaks between accounts
- Account switcher only shows accessible students

### Known Vulnerabilities

⚠️ See [Future Optimizations](#future-optimizations) for security improvements needed.

---

## Navigation & URL Handling

### Automatic `studentId` Appending

**Problem:** Linked users need `studentId` in URL for all pages.

**Solution:** Modified `sidebar.tsx` to auto-append `studentId` to navigation links:

```typescript
const finalHref =
  isLinked && selectedStudentId
    ? `${href}${href.includes("?") ? "&" : "?"}studentId=${selectedStudentId}`
    : href;
```

### Client-Side Redirects for Missing `studentId`

**Problem:** When linked user accesses page without `studentId`, server-side redirect causes React hook errors.

**Solution:** Use `AutoRedirect` component:

```typescript
if (isLinked && !params.studentId) {
  const firstStudent = await getFirstAccessibleStudent();
  return <AutoRedirect to={`/page?studentId=${firstStudent.id}`} />;
}
```

### Subscription Status Handling

**Problem:** Sidebar premium features based on logged-in user's subscription, not viewed student's.

**Solution:** `LinkedSidebarWrapper` fetches student's subscription via API:

```typescript
// src/app/api/linked-accounts/student-subscription/route.ts
export async function GET(request: NextRequest) {
  const studentId = searchParams.get("studentId");
  // Verify access
  // Return student's subscription status
}
```

---

## Email Templates

### 1. Invitation Email (New Users)

**File:** `src/emails/linked-account-invitation.tsx`

**Content:**

- Personalized greeting
- Who invited them
- What they'll have access to (bullet list)
- Call-to-action: "Create Your Account"
- Expiration notice (7 days)

### 2. Login Invitation Email (Existing Users)

**File:** `src/emails/linked-account-login-invitation.tsx`

**Content:**

- Personalized greeting
- Who invited them
- Access details
- Call-to-action: "Log In to View"
- Account switcher instructions

---

## Configuration Files

### Navigation Config

**File:** `src/config/linked-nav.ts`

Defines restricted navigation for `LINKED` users:

```typescript
export const linkedNavigationItems: NavItem[] = [
  { title: "Recommendations", href: "/recommendations", icon: GraduationCap },
  { title: "Test Prep", href: "/test-prep", icon: Brain },
  { title: "Taskboard", href: "/taskboard", icon: ClipboardCheck },
  { title: "Preferences", href: "/preferences", icon: Settings },
  // Essay Genie intentionally excluded
];
```

---

## Future Optimizations

### Immediate Fixes (High Priority)

#### 1. Add Database Transaction Wrapper for Invitation Acceptance

**Current Issue:** Race conditions and partial failures in `acceptInvitation`.

**Fix:**

```typescript
await db.transaction(async (tx) => {
  // Create access entry
  await tx.insert(schema.linkedAccountAccess).values({
    id: crypto.randomUUID(),
    linkedUserId: userId,
    studentUserId: invitation.inviterId,
    createdAt: new Date().toISOString(),
  });

  // Assign LINKED role
  await tx.insert(schema.userRoles).values({
    id: crypto.randomUUID(),
    userId: userId,
    role: "LINKED",
  });

  // Update invitation
  await tx
    .update(schema.linkedAccountInvitations)
    .set({
      status: "ACCEPTED",
      acceptedAt: new Date().toISOString(),
    })
    .where(eq(schema.linkedAccountInvitations.id, invitation.id));
});
```

**Benefits:**

- Atomic operations
- Rollback on failure
- No partial state

#### 2. Implement Secure Token Comparison

**Current Issue:** Timing attacks possible on token validation.

**Fix:**

```typescript
import { timingSafeEqual } from "crypto";

function compareTokens(token1: string, token2: string): boolean {
  const buf1 = Buffer.from(token1);
  const buf2 = Buffer.from(token2);

  if (buf1.length !== buf2.length) {
    return false;
  }

  return timingSafeEqual(buf1, buf2);
}

// In validateInvitationToken:
const invitation = await db.query.linkedAccountInvitations.findFirst({
  where: eq(schema.linkedAccountInvitations.token, token),
});

if (!invitation || !compareTokens(invitation.token, token)) {
  throw new Error("Invalid invitation token");
}
```

**Benefits:**

- Prevents timing attacks
- Constant-time comparison
- Enhanced security

#### 3. Add Unique Constraint to Prevent Duplicate Roles

**Current Issue:** Possible to insert duplicate roles for same user.

**Fix:**

```sql
ALTER TABLE user_roles
ADD CONSTRAINT unique_user_role
UNIQUE (user_id, role);
```

**Drizzle Schema Update:**

```typescript
export const userRoles = pgTable(
  "user_roles",
  {
    id: uuid().primaryKey().notNull(),
    userId: uuid("user_id").notNull(),
    role: varchar().notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.userId],
      foreignColumns: [user.id],
      name: "user_roles_user_id_user_id_fk",
    }).onDelete("cascade"),
    unique("unique_user_role").on(table.userId, table.role),
  ]
);
```

**Benefits:**

- Database-level constraint
- Prevents duplicates
- Data integrity

#### 4. Replace N+1 Queries with JOINs

**Current Issue:** `getLinkedAccounts` makes separate query for each user.

**Fix:**

```typescript
const linkedAccountsWithUsers = await db
  .select({
    accessId: schema.linkedAccountAccess.id,
    linkedUserId: schema.linkedAccountAccess.linkedUserId,
    studentUserId: schema.linkedAccountAccess.studentUserId,
    createdAt: schema.linkedAccountAccess.createdAt,
    userEmail: schema.user.email,
    userName: schema.user.name,
    userFirstName: schema.user.firstName,
    userLastName: schema.user.lastName,
  })
  .from(schema.linkedAccountAccess)
  .leftJoin(
    schema.user,
    eq(schema.linkedAccountAccess.linkedUserId, schema.user.id)
  )
  .where(eq(schema.linkedAccountAccess.studentUserId, inviter.id));
```

**Benefits:**

- Single database query
- Better performance
- Reduced latency

---

### Medium Priority

#### 1. Add Comprehensive Input Validation Using Zod Schemas

**Implementation:**

```typescript
import { z } from "zod";

const inviteLinkedAccountSchema = z.object({
  inviteeEmail: z.string().email("Invalid email address"),
  inviteeName: z
    .string()
    .min(1, "Name is required")
    .max(255, "Name too long")
    .regex(/^[a-zA-Z\s'-]+$/, "Invalid name format"),
});

export async function inviteLinkedAccount(input: unknown) {
  const validatedInput = inviteLinkedAccountSchema.parse(input);
  // ... rest of logic
}
```

#### 2. Implement Proper Error Sanitization

**Current Issue:** Raw database errors exposed to users.

**Fix:**

```typescript
function sanitizeError(error: unknown): string {
  if (error instanceof Error) {
    // Only expose safe error messages
    const safeErrors = [
      "Invalid invitation token",
      "Invitation has expired",
      "User already has access",
    ];

    if (safeErrors.includes(error.message)) {
      return error.message;
    }
  }

  // Generic message for unexpected errors
  return "An unexpected error occurred. Please try again.";
}
```

#### 3. Add Loading States to All Async UI Operations

**Implementation:**

```typescript
const [isRevoking, setIsRevoking] = useState<string | null>(null);

const handleRevoke = async (accessId: string) => {
  setIsRevoking(accessId);
  try {
    await revokeLinkedAccess({ accessId });
    toast.success("Access revoked successfully");
  } finally {
    setIsRevoking(null);
  }
};

// In UI:
<Button disabled={isRevoking === account.id}>
  {isRevoking === account.id ? "Revoking..." : "Revoke Access"}
</Button>
```

#### 4. Create Cleanup Job for Expired Invitations

**Implementation:**

```typescript
// src/app/api/cron/cleanup-invitations/route.ts
export async function GET() {
  const expiredInvitations = await db
    .update(schema.linkedAccountInvitations)
    .set({ status: "EXPIRED" })
    .where(
      and(
        eq(schema.linkedAccountInvitations.status, "PENDING"),
        lt(schema.linkedAccountInvitations.expiresAt, new Date().toISOString())
      )
    );

  return Response.json({ cleaned: expiredInvitations.rowCount });
}
```

**Cron Setup:**

```typescript
// vercel.json or trigger with QStash
{
  "crons": [{
    "path": "/api/cron/cleanup-invitations",
    "schedule": "0 0 * * *" // Daily at midnight
  }]
}
```

---

### Long-Term Improvements

#### 1. Add Comprehensive Test Suite

**Coverage Needed:**

- Unit tests for all server actions
- Security edge cases (expired tokens, unauthorized access)
- Integration tests for invitation flows
- E2E tests for complete user journeys

**Example Test:**

```typescript
describe("inviteLinkedAccount", () => {
  it("should prevent duplicate invitations", async () => {
    await inviteLinkedAccount({ inviteeEmail: "test@example.com", ... });

    await expect(
      inviteLinkedAccount({ inviteeEmail: "test@example.com", ... })
    ).rejects.toThrow("invitation for this email is already pending");
  });

  it("should handle existing users correctly", async () => {
    // Create user first
    const existingUser = await createUser({ email: "existing@example.com" });

    const result = await inviteLinkedAccount({
      inviteeEmail: "existing@example.com",
      ...
    });

    expect(result.data.status).toBe("ACCEPTED");
    // Verify access was granted
    // Verify login email was sent
  });
});
```

#### 2. Implement Audit Logging for Access Changes

**Schema:**

```typescript
export const linkedAccountAuditLog = pgTable("linked_account_audit_log", {
  id: uuid().primaryKey().notNull(),
  action: varchar({ length: 50 }).notNull(), // INVITED, ACCEPTED, REVOKED
  performedBy: uuid("performed_by").notNull(),
  targetUser: uuid("target_user"),
  studentUser: uuid("student_user").notNull(),
  metadata: jsonb(),
  ipAddress: varchar({ length: 45 }),
  userAgent: text(),
  timestamp: timestamp({ mode: "string" }).defaultNow().notNull(),
});
```

**Usage:**

```typescript
await db.insert(schema.linkedAccountAuditLog).values({
  id: crypto.randomUUID(),
  action: "REVOKED",
  performedBy: session.user.id,
  targetUser: linkedUserId,
  studentUser: studentUserId,
  metadata: { reason: "user_request" },
  ipAddress: request.headers.get("x-forwarded-for"),
  userAgent: request.headers.get("user-agent"),
  timestamp: new Date().toISOString(),
});
```

#### 3. Add Email Verification for Invitation Flow

**Why:** Ensure invitee owns the email address.

**Implementation:**

1. Send verification code with invitation email
2. Require code entry during signup
3. Verify code before creating account
4. Prevent account creation for unverified invitations

#### 4. Consider Implementing Invitation Limits Per User

**Why:** Prevent abuse and spam.

**Implementation:**

```typescript
const INVITATION_LIMITS = {
  MAX_PENDING_PER_USER: 10,
  MAX_INVITATIONS_PER_DAY: 5,
  MAX_LINKED_ACCOUNTS_PER_STUDENT: 5,
};

// Check before sending invitation
const pendingCount = await db
  .select({ count: sql`count(*)` })
  .from(schema.linkedAccountInvitations)
  .where(
    and(
      eq(schema.linkedAccountInvitations.inviterId, userId),
      eq(schema.linkedAccountInvitations.status, "PENDING")
    )
  );

if (pendingCount[0].count >= INVITATION_LIMITS.MAX_PENDING_PER_USER) {
  throw new Error("Maximum pending invitations reached");
}
```

---

## Troubleshooting

### Common Issues

#### 1. "Unauthorized - You don't have access to this user's data"

**Cause:** `verifyStudentAccess` check failed.

**Solutions:**

- Verify `linkedAccountAccess` entry exists in database
- Check if user has `LINKED` role assigned
- Ensure `studentId` is passed correctly in URL

#### 2. Linked user sees own subscription status instead of student's

**Cause:** `LinkedSidebarWrapper` not fetching student's subscription.

**Solutions:**

- Check API route `/api/linked-accounts/student-subscription` is working
- Verify `studentId` is in URL
- Check browser console for API errors

#### 3. React hook error when accessing pages directly

**Cause:** Server-side redirect during component render.

**Solution:** Use `AutoRedirect` component instead of `redirect()`.

#### 4. Welcome email not sent after signup

**Cause:** `handlePostSignup` not called or failed silently.

**Solutions:**

- Check server logs for errors
- Verify email service configuration
- Ensure invitation check isn't falsely detecting pending invitations

---

## Testing Checklist

### Manual Testing

- [ ] Student can invite new user (receives signup email)
- [ ] Student can invite existing user (receives login email)
- [ ] New user can sign up via invitation link
- [ ] Existing user can log in and see access granted
- [ ] Linked user sees account switcher in sidebar
- [ ] Linked user can switch between students
- [ ] All pages load correctly with `studentId` parameter
- [ ] Navigation links maintain `studentId` parameter
- [ ] Linked user cannot create/modify tasks
- [ ] Linked user cannot take tests
- [ ] Linked user cannot modify preferences
- [ ] Essay Genie not visible to linked users
- [ ] Student can revoke access
- [ ] Revoked user loses access immediately
- [ ] Student can resend invitation
- [ ] Invitation expires after 7 days
- [ ] Duplicate invitations prevented
- [ ] Premium features show based on student's subscription

---

## Related Files

### Core Implementation

- `src/lib/actions/linked-accounts.ts` - All server actions
- `src/db/schema.ts` - Database schema definitions
- `src/components/linked-accounts/` - All UI components
- `src/contexts/linked-account-context.tsx` - React Context
- `src/config/linked-nav.ts` - Navigation configuration

### Integration Points

- `src/app/(dashboard)/layout.tsx` - Role-based routing
- `src/components/layout/sidebar.tsx` - Navigation with studentId
- `src/app/(dashboard)/recommendations/page.tsx` - Read-only access
- `src/app/(dashboard)/taskboard/page.tsx` - Read-only access
- `src/app/(dashboard)/test-prep/page.tsx` - Read-only access
- `src/app/(dashboard)/preferences/page.tsx` - Read-only access

### Email Templates

- `src/emails/linked-account-invitation.tsx`
- `src/emails/linked-account-login-invitation.tsx`

### Server Action Validations

- `src/app/(dashboard)/taskboard/actions/create-task.ts`
- `src/app/(dashboard)/taskboard/actions/update-task-status.ts`
- `src/app/(dashboard)/taskboard/actions/create-comment.ts`
- `src/app/(dashboard)/taskboard/actions/create-default-tasks.ts`

---

## Contact & Support

For questions or issues with the parent linking module:

1. Check this documentation first
2. Review server logs for errors
3. Test with different scenarios
4. Consult the codebase for implementation details

---

**Last Updated:** October 2025  
**Version:** 1.0  
**Status:** Production Ready (with noted optimizations pending)
