# Grade Selection Feature - UI Implementation Guide

## Overview
This document outlines the implementation of the grade selection feature for Qoollege. Students can select and update their current grade (9-12) during signup and anytime after.

## Backend Implementation Status ✅

### Database Changes
- Added `current_grade` field to User model
- Type: Integer (validated: 9, 10, 11, or 12)
- Nullable (optional during signup)
- Database migration created and ready

### API Endpoints

#### 1. User Registration/Signup
**POST** `/api/users/signup`
```json
{
  "email": "student@example.com",
  "password": "securepass123",
  "first_name": "John",
  "last_name": "Doe",
  "current_grade": 10  // Optional, values: 9-12
}
```

#### 2. Update User Profile
**PATCH** `/api/users/me`
```json
{
  "current_grade": 11,
  "phone_number": "1234567890"
  // ... other profile fields
}
```

#### 3. Update Grade Only (Standalone)
**PATCH** `/api/users/me/grade`
```json
{
  "current_grade": 12
}
```
Response: Complete user profile with updated grade

#### 4. Get Current User
**GET** `/api/users/me`
- Returns user profile including `current_grade`

#### 5. Get Complete User Profile
**GET** `/api/users/complete`
- Returns detailed user profile including `current_grade`

#### 6. Admin Endpoints
**PATCH** `/api/users/{user_id}/grade` (Admin only)
```json
{
  "current_grade": 9
}
```

## UI Implementation Requirements

### 1. Grade Selector Component
Create a reusable grade selector component:
- Dropdown/Select with options: 9, 10, 11, 12
- Labels: "9th Grade", "10th Grade", "11th Grade", "12th Grade"
- Validation: Required field during onboarding

### 2. Signup/Registration Flow
- Add grade selector to registration form
- Make it optional (user can skip and add later)
- Show clear labels like "What grade are you in?"

### 3. Onboarding Flow
- If grade not selected during signup, prompt during onboarding
- Consider making it required before payment

### 4. Payment/Pricing Screen
- Display selected grade
- Show pricing based on grade (frontend logic)
- Allow grade change before payment confirmation
- Map grades to Stripe price IDs on frontend

### 5. User Profile/Settings
- Add grade selector to profile edit form
- Show current grade in read-only view
- Allow updates anytime (no restrictions)

## Important Notes

### Grade Change Policy
- **Current Implementation**: Grade can be changed anytime
- **No Restrictions**: Users can update grade before or after payment
- **Future Consideration**: May add restrictions based on business rules

### Validation Rules
- Grade must be integer between 9-12 (inclusive)
- Backend will reject invalid values with 400 error
- Show appropriate error messages in UI

### Error Handling
```javascript
// Example error response for invalid grade
{
  "detail": "ensure this value is greater than or equal to 9"
}
```

### State Management
- Store current_grade in user state/context
- Update after successful API calls
- Consider caching for performance

## Pricing Integration (Frontend Only)

### Stripe Price Mapping (Example)
```javascript
const GRADE_PRICE_MAP = {
  9: 'price_9thGrade_xxxxx',
  10: 'price_10thGrade_xxxxx',
  11: 'price_11thGrade_xxxxx',
  12: 'price_12thGrade_xxxxx'
};
```

### Implementation Tips
1. Get user's grade from profile or selection
2. Map to appropriate Stripe price ID
3. Pass correct price ID to Stripe checkout
4. Backend stores subscription info after payment

## Testing Checklist
- [ ] Grade selection during signup
- [ ] Grade update in profile settings
- [ ] Standalone grade update endpoint
- [ ] Grade validation (only 9-12 accepted)
- [ ] Grade display in user profile views
- [ ] Admin grade update functionality
- [ ] Error handling for invalid grades
- [ ] Grade persistence after payment

## API Response Examples

### Successful Grade Update
```json
{
  "id": "123e4567-e89b-12d3-a456-426614174000",
  "email": "student@example.com",
  "first_name": "John",
  "last_name": "Doe",
  "current_grade": 11,
  "is_active": true,
  // ... other user fields
}
```

### Validation Error
```json
{
  "detail": [
    {
      "loc": ["body", "current_grade"],
      "msg": "ensure this value is less than or equal to 12",
      "type": "value_error.number.not_le"
    }
  ]
}
```

## Migration Notes
- All existing users will have `current_grade` as null
- Consider prompting existing users to select grade
- Handle null grades gracefully in UI
