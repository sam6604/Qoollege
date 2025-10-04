# Simplified User Connections System - Implementation Guide

## Overview
This document outlines the implementation plan for replacing the current parent-student linking system with a universal, bidirectional user connections system. The new system allows any user to connect with any other user, with fixed permissions for all users (no role-based complexity).

## Core Concepts

### Bidirectional Connections
- When User A requests connection with User B and B accepts, both users can see each other's data
- Single connection record serves both directions
- Fixed permissions for all connections (customizable per connection)

### Fixed Permission System
All connections start with the same default permissions:
- **view_profile**: true (basic profile information)
- **view_academics**: true (GPA, courses, grades)
- **view_activities**: true (extracurriculars)
- **view_test_scores**: false (SAT/ACT scores)
- **view_essays**: false (application essays)
- **view_recommendations**: false (letters of recommendation)

Users can customize what each connected user can see.

### Database Design Philosophy
- No relationship types (no parent, friend, counselor labels)
- No role-based permission logic
- Use UUID ordering to prevent duplicate connections
- Store permissions for both directions in single record
- Handle invitation expiry in code (no cron jobs)

## Database Schema

### Tables to Drop
```sql
DROP TABLE IF EXISTS parent_students CASCADE;
DROP TABLE IF EXISTS parent_student_invitations CASCADE;
DROP TABLE IF EXISTS counselor_students CASCADE;
```

### New Tables

#### user_connections
```sql
CREATE TABLE user_connections (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_a_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    user_b_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    requester_id UUID NOT NULL REFERENCES users(id),
    status VARCHAR(20) DEFAULT 'active',
    permissions_a_to_b JSONB DEFAULT '{"view_profile": true, "view_academics": true, "view_activities": true, "view_test_scores": false, "view_essays": false, "view_recommendations": false}',
    permissions_b_to_a JSONB DEFAULT '{"view_profile": true, "view_academics": true, "view_activities": true, "view_test_scores": false, "view_essays": false, "view_recommendations": false}',
    created_at TIMESTAMP DEFAULT NOW(),
    accepted_at TIMESTAMP,
    updated_at TIMESTAMP DEFAULT NOW(),
    
    -- Ensure user_a_id is always lexicographically smaller than user_b_id
    CONSTRAINT user_order_check CHECK (user_a_id < user_b_id),
    -- Prevent duplicate connections
    UNIQUE(user_a_id, user_b_id),
    -- Prevent self connections
    CONSTRAINT no_self_connection CHECK (user_a_id != user_b_id)
);

-- Add indexes for performance
CREATE INDEX idx_user_connections_user_a ON user_connections(user_a_id);
CREATE INDEX idx_user_connections_user_b ON user_connections(user_b_id);
CREATE INDEX idx_user_connections_status ON user_connections(status);
```

#### connection_invitations
```sql
CREATE TABLE connection_invitations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    sender_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    recipient_email VARCHAR(255) NOT NULL,
    invitation_code VARCHAR(100) UNIQUE NOT NULL,
    status VARCHAR(20) DEFAULT 'pending',
    message TEXT,
    expires_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP DEFAULT NOW()
);

-- Add indexes for performance
CREATE INDEX idx_invitation_code ON connection_invitations(invitation_code);
CREATE INDEX idx_recipient_email ON connection_invitations(recipient_email);
CREATE INDEX idx_sender_status ON connection_invitations(sender_id, status);
```

## Step-by-Step Implementation Plan

### Step 1: Database Migration
**Create Alembic migration for new schema**
- [ ] Generate new alembic migration file: `alembic revision --autogenerate -m "Replace parent_student with universal user_connections"`
- [ ] Drop old tables in migration:
  - [ ] Drop `parent_students` table with CASCADE
  - [ ] Drop `parent_student_invitations` table with CASCADE  
  - [ ] Drop `counselor_students` table with CASCADE
  - [ ] Drop old enums: `relationshiptype`, `roletype`, `invitationstatus`
- [ ] Create new tables:
  - [ ] Create `user_connections` table with columns and constraints
  - [ ] Create `connection_invitations` table
  - [ ] Add indexes for performance
  - [ ] Add unique constraint on `(user_a_id, user_b_id)` with check constraint
- [ ] Test migration up and down

### Step 2: Backend Models
**Create new SQLModel models**
- [ ] Create `/backend/app/models/user_connection.py`:
  - [ ] Define `UserConnection` model with all fields
  - [ ] Add relationship to User model
  - [ ] Add validation for user_a < user_b ordering
- [ ] Create `/backend/app/models/connection_invitation.py`:
  - [ ] Define `ConnectionInvitation` model
  - [ ] Add relationship to User model
- [ ] Update `/backend/app/models/__init__.py` to export new models
- [ ] Update User model:
  - [ ] Remove old parent_relationships and student_relationships
  - [ ] Add new connections relationship

### Step 3: Backend Schemas
**Create Pydantic schemas for API**
- [ ] Create `/backend/app/schemas/connections.py`:
  - [ ] `ConnectionRequest` schema for sending invitations
  - [ ] `ConnectionResponse` schema for returning connection data
  - [ ] `InvitationResponse` schema
  - [ ] `PermissionsUpdate` schema
  - [ ] `ConnectionListResponse` with pagination
- [ ] Remove old schemas:
  - [ ] Delete `parent_student_invitation.py`

### Step 4: Backend API Routes
**Implement connection endpoints with improvements**
- [ ] Create `/backend/app/api/routes/connections.py`:
  - [ ] POST `/invite` - Send connection invitation (with duplicate check)
  - [ ] POST `/accept/{code}` - Accept invitation
  - [ ] POST `/reject/{code}` - Reject invitation
  - [ ] GET `/` - List all connections (with pagination, search, filters)
  - [ ] GET `/pending` - List pending invitations
  - [ ] GET `/users/{user_id}` - Get user data with permission check
  - [ ] DELETE `/{id}` - Remove connection
  - [ ] PUT `/{id}/permissions` - Update permissions
- [ ] Add helper functions:
  - [ ] `get_default_permissions()` - Fixed permissions for all
  - [ ] `create_connection_with_ordering()` - Handle UUID ordering
  - [ ] `check_connection_exists()` - Prevent duplicates
  - [ ] `check_invitation_expired()` - Code-based expiry check
  - [ ] `filter_user_data()` - Return only permitted fields
- [ ] Remove old routes:
  - [ ] Delete `parent_student_invitation.py` routes
- [ ] Update `/backend/app/api/main.py` to include new routes

### Step 5: Backend Services
**Create service layer for business logic**
- [ ] Create `/backend/app/services/connections.py`:
  - [ ] Connection creation logic with proper ordering
  - [ ] Fixed default permissions for all users
  - [ ] Duplicate invitation prevention
  - [ ] Code-based expiry checking (no cron jobs)
- [ ] Update email templates:
  - [ ] Create generic connection invitation template (no role mentions)
  - [ ] Create generic connection accepted template

#### Generic Email Templates:

**Invitation Email Template:**
```html
<!DOCTYPE html>
<html>
<body>
    <h2>New Connection Request</h2>
    <p>Hi {{recipient_name}},</p>
    
    <p><strong>{{sender_name}}</strong> would like to connect with you on Qoollege.</p>
    
    {% if message %}
    <div style="background: #f5f5f5; padding: 15px; margin: 15px 0; border-radius: 5px;">
        <p><strong>Personal message:</strong></p>
        <p>"{{message}}"</p>
    </div>
    {% endif %}
    
    <p>
        <a href="{{invitation_link}}" 
           style="background: #007bff; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px;">
            Accept Connection
        </a>
    </p>
    
    <p><small>This invitation expires in 7 days.</small></p>
    
    <hr>
    <p><small>If you didn't expect this invitation, you can safely ignore this email.</small></p>
</body>
</html>
```

**Connection Accepted Email Template:**
```html
<!DOCTYPE html>
<html>
<body>
    <h2>Connection Accepted!</h2>
    <p>Hi {{sender_name}},</p>
    
    <p><strong>{{recipient_name}}</strong> has accepted your connection request on Qoollege.</p>
    
    <p>You can now view their profile and shared information based on their privacy settings.</p>
    
    <p>
        <a href="{{dashboard_link}}" 
           style="background: #28a745; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px;">
            View Dashboard
        </a>
    </p>
</body>
</html>
```
- [ ] Add utility functions:
  - [ ] UUID comparison for ordering
  - [ ] Permission validation
  - [ ] User data filtering based on permissions

### Step 6: Frontend API Client
**Update API client for new endpoints**
- [ ] Update `/frontend/src/lib/api.ts`:
  - [ ] Remove old parent-student API calls
  - [ ] Add new connection API functions:
    - [ ] `sendConnectionInvitation()`
    - [ ] `acceptInvitation()`
    - [ ] `rejectInvitation()`
    - [ ] `getMyConnections()`
    - [ ] `removeConnection()`
    - [ ] `updatePermissions()`
- [ ] Update types in `/frontend/src/types/`:
  - [ ] Remove `parent-linking.ts`
  - [ ] Create `connections.ts` with new types

### Step 7: Frontend Components - Core
**Build core connection components**
- [ ] Create `/frontend/src/components/connections/` directory
- [ ] Build `ConnectionsManager.tsx`:
  - [ ] Main container component
  - [ ] Tab navigation (Active/Pending)
  - [ ] Add connection button
- [ ] Build `ConnectionsList.tsx`:
  - [ ] Display grid/list of connections
  - [ ] Show user avatar, name, role
  - [ ] Quick actions (view profile, manage permissions, remove)
- [ ] Build `ConnectionCard.tsx`:
  - [ ] Individual connection display
  - [ ] Permission indicators
  - [ ] Last activity/connection date

### Step 8: Frontend Components - Invitations
**Build invitation flow components**
- [ ] Build `AddConnectionDialog.tsx`:
  - [ ] Email input field
  - [ ] Optional message field
  - [ ] Send invitation API call
  - [ ] Success/error handling
- [ ] Build `PendingInvitations.tsx`:
  - [ ] List incoming invitations
  - [ ] Accept/Reject buttons
  - [ ] Invitation details (sender, date, message)
- [ ] Build `InvitationCard.tsx`:
  - [ ] Individual invitation display
  - [ ] Sender information
  - [ ] Action buttons

### Step 9: Frontend Components - Permissions
**Build permission management**
- [ ] Build `PermissionsModal.tsx`:
  - [ ] Checkbox list of permissions
  - [ ] Save/Cancel buttons
  - [ ] Preview of what user can see
- [ ] Create permission constants:
  - [ ] Define permission types
  - [ ] Default permissions per role
  - [ ] Permission descriptions

### Step 10: Frontend Components - User Switcher
**Implement user context switching**
- [ ] Build `UserSwitcher.tsx`:
  - [ ] Dropdown in navbar
  - [ ] List connected users with view permissions
  - [ ] "View as myself" option
- [ ] Create `useUserContext` hook:
  - [ ] Track current viewing context (viewingAsUserId state)
  - [ ] API header injection for viewing context
  - [ ] Persist selection in session storage
- [ ] Update dashboard components:
  - [ ] Make data context-aware
  - [ ] Show permission-filtered content

#### User Context Hook Implementation:
```tsx
const useUserContext = () => {
  const { data: session } = useSession();
  const [viewingAsUserId, setViewingAsUserId] = useState(session?.user?.id);
  
  const switchToUser = (userId: string) => {
    setViewingAsUserId(userId);
    sessionStorage.setItem('viewingAsUserId', userId);
  };
  
  const resetToSelf = () => {
    setViewingAsUserId(session?.user?.id);
    sessionStorage.removeItem('viewingAsUserId');
  };
  
  const getApiHeaders = () => ({
    'X-Viewing-As': viewingAsUserId !== session?.user?.id ? viewingAsUserId : undefined
  });
  
  return { viewingAsUserId, switchToUser, resetToSelf, getApiHeaders };
};
```

#### UserSwitcher Component:
```tsx
export function UserSwitcher() {
  const { connections } = useConnections();
  const { viewingAsUserId, switchToUser, resetToSelf } = useUserContext();
  const { data: session } = useSession();
  
  // Filter connections where current user has view permissions
  const viewableConnections = connections.filter(conn => 
    conn.permissions.view_profile || conn.permissions.view_academics
  );
  
  if (viewableConnections.length === 0) return null;
  
  return (
    <Select value={viewingAsUserId} onValueChange={switchToUser}>
      <SelectTrigger className="w-48">
        <SelectValue placeholder="Select user to view" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={session?.user?.id}>
          My Dashboard
        </SelectItem>
        <SelectSeparator />
        {viewableConnections.map(conn => (
          <SelectItem key={conn.user.id} value={conn.user.id}>
            {conn.user.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
```

### Step 11: Frontend Navigation & Pages
**Update navigation and pages**
- [ ] Update navigation menu:
  - [ ] Replace "Linked Accounts" with "Connections"
  - [ ] Update route from `/linked-accounts` to `/connections`
- [ ] Create `/app/(dashboard)/connections/page.tsx`:
  - [ ] Render ConnectionsManager
  - [ ] Handle loading states
- [ ] Remove old components:
  - [ ] Delete `/components/parent-linking/` directory
  - [ ] Delete old linked-accounts pages

### Step 12: Frontend Hooks
**Create custom hooks**
- [ ] Create `useConnections.ts`:
  - [ ] Fetch user connections
  - [ ] Cache with React Query
  - [ ] Refetch on mutations
- [ ] Create `useInvitations.ts`:
  - [ ] Fetch pending invitations
  - [ ] Handle accept/reject
- [ ] Create `usePermissions.ts`:
  - [ ] Get current permissions
  - [ ] Update permissions

### Step 13: Testing - Backend
**Write backend tests**
- [ ] Test database migrations:
  - [ ] Migration up/down works
  - [ ] Constraints are enforced
- [ ] Test API endpoints:
  - [ ] Connection creation
  - [ ] Invitation flow
  - [ ] Permission updates
  - [ ] Edge cases (duplicate connections, self-connections)
- [ ] Test permission logic:
  - [ ] Role-based defaults
  - [ ] Permission inheritance

### Step 14: Testing - Frontend
**Write frontend tests**
- [ ] Component tests:
  - [ ] Connection list rendering
  - [ ] Invitation flow
  - [ ] Permission updates
- [ ] Integration tests:
  - [ ] Full invitation accept flow
  - [ ] User switching
  - [ ] Permission-based rendering
- [ ] E2E tests:
  - [ ] Complete connection flow
  - [ ] Multi-user scenarios

### Step 15: Cleanup & Documentation
**Final cleanup and documentation**
- [ ] Remove all old code:
  - [ ] Old models
  - [ ] Old routes
  - [ ] Old components
  - [ ] Old types
- [ ] Update documentation:
  - [ ] API documentation
  - [ ] Component documentation
  - [ ] Migration guide
- [ ] Update environment variables if needed
- [ ] Performance optimization:
  - [ ] Add proper indexes
  - [ ] Optimize queries
  - [ ] Add caching where appropriate

## Code Examples

### Connection Creation with Proper Ordering
```python
def create_connection(requester: User, target: User, db: Session):
    """Create bidirectional connection with proper ordering"""
    
    # Prevent self-connection
    if requester.id == target.id:
        raise ValueError("Cannot connect to self")
    
    # Ensure consistent ordering to prevent duplicates
    if str(requester.id) < str(target.id):
        user_a_id = requester.id
        user_b_id = target.id
    else:
        user_a_id = target.id
        user_b_id = requester.id
    
    # Fixed default permissions for everyone
    default_permissions = get_default_permissions()
    
    connection = UserConnection(
        user_a_id=user_a_id,
        user_b_id=user_b_id,
        requester_id=requester.id,
        permissions_a_to_b=default_permissions,
        permissions_b_to_a=default_permissions,
        status="active",
        accepted_at=datetime.utcnow()
    )
    
    db.add(connection)
    db.commit()
    return connection
```

### Fixed Default Permissions for All
```python
def get_default_permissions() -> dict:
    """Fixed default permissions for all connections"""
    return {
        "view_profile": True,      # Basic profile info
        "view_academics": True,     # GPA, courses, grades
        "view_activities": True,    # Extracurriculars
        "view_test_scores": False,  # SAT/ACT scores
        "view_essays": False,       # Application essays
        "view_recommendations": False  # Letters of rec
    }
```

### Invitation with Duplicate Check and Expiry Handling
```python
@router.post("/invite")
async def send_invitation(
    recipient_email: EmailStr,
    message: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    # Check not inviting self
    if recipient_email == current_user.email:
        raise HTTPException(400, "Cannot connect to yourself")
    
    # Check for existing pending invitation
    existing = db.exec(
        select(ConnectionInvitation).where(
            ConnectionInvitation.sender_id == current_user.id,
            ConnectionInvitation.recipient_email == recipient_email,
            ConnectionInvitation.status == "pending"
        )
    ).first()
    
    if existing:
        # Check if expired (code-based expiry check)
        if existing.expires_at < datetime.utcnow():
            existing.status = "expired"
            db.commit()
        else:
            raise HTTPException(409, "You already have a pending invitation to this user")
    
    # Check if already connected
    recipient = db.exec(
        select(User).where(User.email == recipient_email)
    ).first()
    
    if recipient:
        connection_exists = check_connection_exists(current_user.id, recipient.id, db)
        if connection_exists:
            raise HTTPException(409, "Already connected to this user")
    
    # Create invitation
    invitation = ConnectionInvitation(
        sender_id=current_user.id,
        recipient_email=recipient_email,
        invitation_code=secrets.token_urlsafe(12),
        message=message,
        expires_at=datetime.utcnow() + timedelta(days=7)
    )
    
    db.add(invitation)
    db.commit()
    
    # Send generic email (no role mentions)
    send_generic_invitation_email(
        to=recipient_email,
        sender_name=f"{current_user.first_name} {current_user.last_name}",
        message=message
    )
    
    return {"message": "Connection invitation sent successfully"}
```

### Fetching User Connections with Pagination and Search
```python
@router.get("/")
async def get_my_connections(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    search: Optional[str] = None,
    filter_by: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get all connections with pagination, search, and filters"""
    
    # Base query
    query = select(UserConnection).where(
        or_(
            UserConnection.user_a_id == current_user.id,
            UserConnection.user_b_id == current_user.id
        ),
        UserConnection.status == "active"
    )
    
    # Apply search if provided
    if search:
        # Join with User table to search by name/email
        query = query.join(
            User,
            or_(
                User.id == UserConnection.user_a_id,
                User.id == UserConnection.user_b_id
            )
        ).where(
            # Exclude current user from search results
            User.id != current_user.id
        ).where(
            or_(
                User.first_name.ilike(f"%{search}%"),
                User.last_name.ilike(f"%{search}%"),
                User.email.ilike(f"%{search}%")
            )
        )
    
    # Apply filters if provided
    if filter_by == "can_view_essays":
        # Filter connections where user has essay permission
        pass
    
    # Count total before pagination
    total_count = db.exec(select(func.count()).select_from(query.subquery())).one()
    
    # Apply pagination
    connections = db.exec(
        query.offset((page - 1) * limit).limit(limit)
    ).all()
    
    # Format response
    result = []
    for conn in connections:
        if conn.user_a_id == current_user.id:
            other_user = conn.user_b
            permissions = conn.permissions_a_to_b
        else:
            other_user = conn.user_a
            permissions = conn.permissions_b_to_a
            
        result.append({
            "connection_id": conn.id,
            "user": {
                "id": other_user.id,
                "name": f"{other_user.first_name} {other_user.last_name}",
                "email": other_user.email
            },
            "permissions": permissions,
            "connected_at": conn.accepted_at
        })
    
    return {
        "connections": result,
        "pagination": {
            "page": page,
            "limit": limit,
            "total": total_count,
            "pages": (total_count + limit - 1) // limit
        }
    }
```

### Get User Data with Permission Check
```python
@router.get("/users/{user_id}")
async def get_user_data(
    user_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get user data with permission check"""
    
    # Check if users are connected
    connection = db.exec(
        select(UserConnection).where(
            or_(
                and_(
                    UserConnection.user_a_id == min(current_user.id, user_id),
                    UserConnection.user_b_id == max(current_user.id, user_id)
                )
            ),
            UserConnection.status == "active"
        )
    ).first()
    
    if not connection:
        raise HTTPException(403, "Not connected to this user")
    
    # Get permissions for current user
    if connection.user_a_id == current_user.id:
        permissions = connection.permissions_a_to_b
    else:
        permissions = connection.permissions_b_to_a
    
    # Get target user
    target_user = db.get(User, user_id)
    if not target_user:
        raise HTTPException(404, "User not found")
    
    # Return filtered data based on permissions
    return filter_user_data(target_user, permissions)
```

### Filter User Data Based on Permissions
```python
def filter_user_data(user: User, permissions: dict) -> dict:
    """Return only permitted user data"""
    
    # Always include basic info
    data = {
        "id": str(user.id),
        "name": f"{user.first_name} {user.last_name}",
    }
    
    # Add fields based on permissions
    if permissions.get("view_profile", False):
        data["email"] = user.email
        data["avatar"] = user.avatar
        data["bio"] = user.bio
        data["location"] = user.location
    
    if permissions.get("view_academics", False):
        data["gpa"] = user.gpa
        data["school"] = user.school
        data["graduation_year"] = user.graduation_year
        data["courses"] = user.courses
    
    if permissions.get("view_activities", False):
        data["activities"] = user.activities
        data["sports"] = user.sports
        data["clubs"] = user.clubs
    
    if permissions.get("view_test_scores", False):
        data["sat_score"] = user.sat_score
        data["act_score"] = user.act_score
        data["ap_scores"] = user.ap_scores
    
    if permissions.get("view_essays", False):
        data["essays"] = user.essays
        data["personal_statement"] = user.personal_statement
    
    if permissions.get("view_recommendations", False):
        data["recommendations"] = user.recommendations
    
    return data
```

## Migration Notes

### Data Migration
- No data migration needed as per requirements
- Old tables will be dropped completely
- Users will need to re-establish connections

### Backward Compatibility
- Not maintained - this is a complete replacement
- All old endpoints will be removed
- Frontend will be updated to use new system

## Key Improvements in This Implementation

### 1. **Simplified Permission System**
- No role-based complexity
- Fixed default permissions for all users
- Users can customize what others see

### 2. **Better Data Integrity**
- Duplicate invitation prevention
- Self-connection prevention (database constraint)
- UUID ordering to prevent duplicate connections

### 3. **Enhanced API Features**
- Pagination on connections list
- Search and filter capabilities
- Dedicated endpoint for viewing user data with permissions
- Code-based expiry checking (no cron jobs needed)

### 4. **Generic Messaging**
- No mention of parent/student/counselor roles
- Universal connection system
- Works for any future use case

## Testing Strategy

### Critical Test Cases
```python
def test_prevent_self_connection():
    """User cannot connect to themselves"""
    
def test_prevent_duplicate_invitation():
    """Cannot send multiple pending invitations to same user"""
    
def test_uuid_ordering():
    """Connection always stored with smaller UUID first"""
    
def test_expiry_handling_in_code():
    """Expired invitations marked as expired when accessed"""
    
def test_permission_based_data_filtering():
    """Users only see data they have permission to view"""
    
def test_pagination_and_search():
    """Connections list supports pagination and search"""
```

### Integration Tests
- Full invitation flow (send → accept → connected)
- Permission updates affect data visibility
- Connection removal works from both sides
- Search and filters return correct results

### E2E Tests
- User A invites User B → B accepts → Both can see each other
- User customizes permissions → Other user sees limited data
- Expired invitation cannot be accepted
- Deleted user's connections are cleaned up

## Timeline

**Week 1**: Backend implementation (Steps 1-5)
**Week 2**: Frontend implementation (Steps 6-12)
**Week 3**: Testing and cleanup (Steps 13-15)

## Future Enhancements

1. **Bulk Invitations**: Send multiple invitations at once
2. **Connection Groups**: Organize connections into groups
3. **Temporary Connections**: Connections that expire after a period
4. **Connection Analytics**: Track usage and engagement
5. **Export/Import**: Backup and restore connections