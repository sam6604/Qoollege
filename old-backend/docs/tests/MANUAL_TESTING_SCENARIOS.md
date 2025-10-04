# Manual Testing Scenarios - SAT Prep System

## Overview
This document provides comprehensive manual testing scenarios, use cases, and test cases for the SAT Prep System. It covers all major user flows, edge cases, and system behaviors that need to be manually verified.

## Table of Contents
1. [Test Environment Setup](#test-environment-setup)
2. [User Authentication & Onboarding Flows](#user-authentication--onboarding-flows)
3. [Test Taking User Journey](#test-taking-user-journey)
4. [Analytics & Performance Dashboard Testing](#analytics--performance-dashboard-testing)
5. [User Profile & Settings Management](#user-profile--settings-management)
6. [Error Scenarios & Edge Cases](#error-scenarios--edge-cases)
7. [Cross-Platform & Browser Testing](#cross-platform--browser-testing)
8. [Performance & Usability Testing](#performance--usability-testing)
9. [Accessibility Testing](#accessibility-testing)
10. [Security Testing Scenarios](#security-testing-scenarios)

---

## Test Environment Setup

### Prerequisites
- **Test Environment URL**: `https://staging.qoollege.com` or local development
- **Test Accounts**: Multiple user accounts with different states
- **Test Data**: Pre-populated questions, tests, and user responses
- **Browser Requirements**: Chrome, Firefox, Safari, Edge (latest versions)
- **Mobile Devices**: iOS Safari, Android Chrome
- **Network Conditions**: Fast, slow, offline scenarios

### Test Data Setup
```
Test Users:
1. new_user@test.com (first-time user, no tests taken)
2. active_user@test.com (multiple completed tests)
3. incomplete_user@test.com (has incomplete tests)
4. admin_user@test.com (admin privileges)

Test Content:
- 50+ Math questions (various difficulties)
- 50+ EBRW questions (various types)
- 5+ Pre-configured SAT tests
- Historical test data for analytics
```

---

## User Authentication & Onboarding Flows

### TC-001: New User Registration Flow

**Objective**: Verify complete new user registration and onboarding process

**Preconditions**: User has never registered before

**Test Steps**:
1. Navigate to registration page
2. Enter valid email address (newuser_001@test.com)
3. Enter strong password (min 8 chars, special chars)
4. Enter full name
5. Confirm password matches
6. Click "Sign Up" button
7. Check email for verification (if applicable)
8. Login with new credentials
9. Complete interest selection (select 3-5 interests)
10. Complete grade level selection
11. Navigate to dashboard

**Expected Results**:
- ✅ Registration form validates inputs in real-time
- ✅ Success message displayed after registration
- ✅ Email verification sent (if enabled)
- ✅ Login successful with new credentials
- ✅ Interest selection screen appears
- ✅ Dashboard shows welcome message for new users
- ✅ No tests shown initially
- ✅ "Take your first test" CTA prominent

**Test Data**:
- Valid email formats: test@domain.com, user+tag@domain.co.uk
- Invalid emails: invalid-email, @domain.com, user@
- Passwords: Test123!, password (weak), 12345678

---

### TC-002: Google OAuth Login Flow

**Objective**: Verify Google OAuth integration works correctly

**Test Steps**:
1. Navigate to login page
2. Click "Sign in with Google" button
3. Complete Google OAuth flow in popup
4. Verify user is redirected back to application
5. Check if user profile is populated with Google data

**Expected Results**:
- ✅ Google OAuth popup opens correctly
- ✅ OAuth flow completes without errors
- ✅ User is automatically logged in
- ✅ Profile populated with Google account data
- ✅ New users go through onboarding flow

---

### TC-003: Password Reset Flow

**Objective**: Test password recovery mechanism

**Test Steps**:
1. Go to login page
2. Click "Forgot Password?"
3. Enter registered email address
4. Check email for reset link
5. Click reset link from email
6. Enter new password
7. Confirm password change
8. Login with new password

**Expected Results**:
- ✅ Password reset email sent within 5 minutes
- ✅ Reset link is valid and secure
- ✅ New password meets security requirements
- ✅ Old password no longer works
- ✅ Login successful with new password

---

## Test Taking User Journey

### TC-004: Complete Test Taking Flow (Happy Path)

**Objective**: Test end-to-end test taking experience for SAT practice

**Preconditions**: User is logged in, test content available

**Test Steps**:
1. Navigate to "Tests" or "Practice" section
2. Select "Start New SAT Practice Test"
3. Review test configuration (20 questions, 30 minutes)
4. Click "Start Test"
5. Verify test interface loads properly
6. Answer first Math question (MCQ type)
7. Verify response is saved automatically
8. Navigate to next question using "Next" button
9. Answer EBRW reading comprehension question
10. Use question navigator to jump to question #5
11. Change previous answer and verify it updates
12. Check timer is counting down correctly
13. Answer remaining questions (mix of correct/incorrect)
14. Click "Submit Test" when complete
15. Confirm submission in dialog
16. Review results page

**Expected Results**:
- ✅ Test starts immediately after confirmation
- ✅ Timer displays and counts down correctly
- ✅ Questions display properly (text, images, options)
- ✅ Responses save automatically (visual feedback)
- ✅ Navigation between questions works smoothly
- ✅ Progress bar updates correctly
- ✅ Can modify previous answers
- ✅ Submit confirmation appears
- ✅ Results show immediately after submission
- ✅ Score calculated correctly
- ✅ Subject breakdown displayed
- ✅ Time statistics shown
- ✅ Recommendations provided

**Test Data Verification**:
- Answer Pattern A: All correct answers → Score = 100%
- Answer Pattern B: 50% correct → Score = 50%
- Answer Pattern C: Random pattern → Verify calculation accuracy

---

### TC-005: Test Session Management

**Objective**: Test test interruption and resumption scenarios

**Test Scenarios**:

**Scenario A: Browser Refresh During Test**
1. Start test and answer 5 questions
2. Refresh browser
3. Verify can continue from where left off
4. Check all previous responses preserved

**Scenario B: Session Timeout**
1. Start test and answer 3 questions
2. Leave browser idle for extended period
3. Try to continue test
4. Verify appropriate session handling

**Scenario C: Multiple Tabs**
1. Start test in one tab
2. Open same test in another tab
3. Try to answer questions in both tabs
4. Verify data consistency

**Expected Results**:
- ✅ Progress preserved across browser refresh
- ✅ Appropriate session timeout messages
- ✅ Data integrity maintained
- ✅ Clear error messages for conflicts

---

### TC-006: Test Timer Functionality

**Objective**: Verify test timing features work correctly

**Test Steps**:
1. Start a test with 10-minute duration
2. Verify timer displays MM:SS format
3. Answer questions and verify timer continues
4. Check warning appears at 2 minutes remaining
5. Check urgent warning at 30 seconds
6. Allow timer to reach zero
7. Verify test auto-submits

**Expected Results**:
- ✅ Timer displays correctly and updates every second
- ✅ Time warnings appear at correct intervals
- ✅ Visual indicators change (yellow, red)
- ✅ Auto-submission works when time expires
- ✅ Partial answers saved before auto-submit

---

## Analytics & Performance Dashboard Testing

### TC-007: Dashboard Overview Verification

**Objective**: Test main analytics dashboard displays correct data

**Preconditions**: User has completed at least 3 tests with varying scores

**Test Steps**:
1. Navigate to Dashboard/Analytics page
2. Verify overview statistics cards
3. Check performance trends chart
4. Review subject mastery indicators
5. Validate recent test history
6. Check recommendation suggestions

**Expected Results**:
- ✅ Statistics cards show accurate numbers:
  - Total tests taken
  - Average score
  - Completion rate
  - Total study time
- ✅ Performance trends chart loads and displays data
- ✅ Subject mastery shows correct percentages
- ✅ Recent tests list accurate with correct dates/scores
- ✅ Recommendations are relevant and actionable

**Data Validation**:
- Manual calculation of averages matches displayed values
- Chart data points correspond to actual test dates/scores
- Trend direction (improving/declining) matches visual indicators

---

### TC-008: Performance Trends Analysis

**Objective**: Test performance trends with different time periods

**Test Steps**:
1. Go to Performance Trends section
2. Select "30 days" period
3. Verify chart updates with correct data
4. Change to "90 days" period
5. Change to "6 months" period
6. Check data accuracy for each period
7. Hover over data points for details
8. Test chart interactions (zoom, pan)

**Expected Results**:
- ✅ Chart updates correctly for each time period
- ✅ Data points match actual test dates within period
- ✅ Trend line calculation is accurate
- ✅ Tooltips show correct detailed information
- ✅ Chart interactions work smoothly
- ✅ No data periods show appropriate message

---

### TC-009: Subject Mastery Deep Dive

**Objective**: Verify subject-specific analysis accuracy

**Test Steps**:
1. Navigate to Subject Analysis section
2. Review Math mastery level and accuracy
3. Review EBRW mastery level and accuracy
4. Check category breakdowns within subjects
5. Verify improvement recommendations
6. Check mastery progression over time

**Expected Results**:
- ✅ Mastery levels reflect actual performance accurately
- ✅ Category breakdowns sum to total questions
- ✅ Recommendations target identified weak areas
- ✅ Progression timeline shows logical advancement
- ✅ Visual indicators (badges, progress bars) accurate

**Calculation Verification**:
- Manual count of correct/incorrect answers per subject
- Verify percentage calculations
- Check mastery thresholds (beginner: <50%, intermediate: 50-70%, etc.)

---

### TC-010: Weakness Analysis & Study Recommendations

**Objective**: Test weakness identification and study planning features

**Test Steps**:
1. Access Weakness Analysis section
2. Review identified weakness areas
3. Check priority levels (High, Medium, Low)
4. Verify recommended study times
5. Check improvement potential estimates
6. Review generated study plan
7. Test different threshold settings (50%, 60%, 70%)

**Expected Results**:
- ✅ Weaknesses identified correctly based on low performance
- ✅ Priority levels assigned logically
- ✅ Study time recommendations realistic
- ✅ Improvement potential calculations reasonable
- ✅ Study plan actionable and specific
- ✅ Threshold changes affect weakness list appropriately

---

## User Profile & Settings Management

### TC-011: Profile Information Management

**Objective**: Test user profile editing and data persistence

**Test Steps**:
1. Navigate to Profile/Settings page
2. Edit full name
3. Update grade level
4. Save changes
5. Navigate away and return
6. Verify changes persisted
7. Test invalid data handling

**Expected Results**:
- ✅ Form pre-populated with current data
- ✅ Changes save successfully
- ✅ Data persists across sessions
- ✅ Validation prevents invalid data entry
- ✅ Success/error messages clear

---

### TC-012: Interest Selection Updates

**Objective**: Test academic interest management

**Test Steps**:
1. Go to Interests section
2. View current selected interests
3. Add new interests
4. Remove existing interests
5. Save changes
6. Check recommendation updates reflect changes

**Expected Results**:
- ✅ Interest changes save correctly
- ✅ Recommendations update based on new interests
- ✅ Maximum interest limits enforced (if any)
- ✅ Visual feedback for selections

---

## Error Scenarios & Edge Cases

### TC-013: Network Connectivity Issues

**Objective**: Test system behavior under poor network conditions

**Test Scenarios**:

**Scenario A: Test Taking with Intermittent Connection**
1. Start test with stable connection
2. Simulate network interruption after answering 3 questions
3. Try to navigate to next question
4. Restore connection
5. Verify response recovery

**Scenario B: Dashboard Loading with Slow Connection**
1. Simulate slow network (3G speeds)
2. Navigate to analytics dashboard
3. Verify loading states and timeouts
4. Check progressive data loading

**Expected Results**:
- ✅ Offline indicators appear when connection lost
- ✅ Responses queued for sync when connection restored
- ✅ Loading states provide clear feedback
- ✅ Graceful degradation for slow connections
- ✅ Retry mechanisms work correctly

---

### TC-014: Invalid Data Handling

**Objective**: Test system robustness with invalid inputs

**Test Cases**:

**Invalid Test Responses**:
1. Try to submit response with no option selected
2. Submit response with invalid option number
3. Try to answer question after test submission

**Invalid Profile Data**:
1. Enter extremely long name (1000+ characters)
2. Set invalid grade level (negative, >12)
3. Select conflicting interests

**Expected Results**:
- ✅ Clear validation error messages
- ✅ Form prevents submission of invalid data
- ✅ Server-side validation catches edge cases
- ✅ User-friendly error explanations

---

### TC-015: Concurrent User Actions

**Objective**: Test system behavior with simultaneous operations

**Test Steps**:
1. Open application in two browser tabs
2. Start test in both tabs simultaneously
3. Try to answer same question in both tabs
4. Submit test from one tab while other is active
5. Check data consistency

**Expected Results**:
- ✅ Consistent behavior across tabs
- ✅ Appropriate conflict resolution
- ✅ Data integrity maintained
- ✅ Clear error messages for conflicts

---

## Cross-Platform & Browser Testing

### TC-016: Browser Compatibility Matrix

**Objective**: Verify functionality across major browsers

**Test Matrix**:
| Feature | Chrome | Firefox | Safari | Edge | Status |
|---------|--------|---------|--------|------|--------|
| Login/Registration | ✅ | ✅ | ✅ | ✅ | Pass |
| Test Taking | ✅ | ✅ | ⚠️ | ✅ | Safari: Minor CSS |
| Analytics Charts | ✅ | ✅ | ✅ | ✅ | Pass |
| File Upload | ✅ | ✅ | ✅ | ✅ | Pass |
| Local Storage | ✅ | ✅ | ✅ | ✅ | Pass |

**Test Focus Areas**:
- Authentication flows
- Test interface functionality  
- Chart rendering
- Form validations
- Local storage persistence

---

### TC-017: Mobile Responsiveness Testing

**Objective**: Test mobile user experience

**Device Categories**:
- **Phone Portrait** (375px width): iPhone 12, Galaxy S21
- **Phone Landscape** (667px width): Rotated phones
- **Tablet Portrait** (768px width): iPad
- **Tablet Landscape** (1024px width): iPad Pro

**Test Scenarios**:
1. **Navigation Testing**:
   - Menu accessibility on small screens
   - Touch targets minimum 44px
   - Swipe gestures work correctly

2. **Test Taking on Mobile**:
   - Question text readable without zooming
   - Answer options easy to tap
   - Timer visible and clear
   - Progress indicator functional

3. **Analytics on Mobile**:
   - Charts render correctly
   - Data tables scroll horizontally if needed
   - Touch interactions work (tap, pinch-zoom)

**Expected Results**:
- ✅ All features accessible on mobile
- ✅ Text readable without zooming
- ✅ Touch targets appropriately sized
- ✅ Charts adapt to screen size
- ✅ Navigation intuitive on touchscreen

---

## Performance & Usability Testing

### TC-018: Page Load Performance

**Objective**: Verify application loads quickly and efficiently

**Performance Metrics**:
- **Dashboard Load Time**: < 3 seconds
- **Test Start Time**: < 2 seconds
- **Question Navigation**: < 1 second
- **Analytics Load**: < 5 seconds

**Test Steps**:
1. Clear browser cache
2. Navigate to dashboard (measure load time)
3. Start new test (measure initialization time)
4. Navigate between questions (measure transition time)
5. Load analytics page (measure chart rendering time)

**Expected Results**:
- ✅ Pages load within acceptable time limits
- ✅ Loading indicators provide feedback
- ✅ Critical content loads first (progressive enhancement)
- ✅ Large datasets paginated or virtualized

---

### TC-019: Usability & User Experience

**Objective**: Evaluate overall user experience quality

**Usability Checklist**:

**Navigation & Layout**:
- ✅ Consistent navigation across pages
- ✅ Clear page hierarchy and breadcrumbs
- ✅ Logical flow between sections
- ✅ Important actions prominently placed

**Content & Messaging**:
- ✅ Clear, concise instructions
- ✅ Helpful error messages
- ✅ Progress indicators for multi-step processes
- ✅ Success confirmations

**Visual Design**:
- ✅ Consistent color scheme and typography
- ✅ Adequate contrast ratios
- ✅ Appropriate white space
- ✅ Visual hierarchy clear

**Interaction Design**:
- ✅ Buttons/links clearly clickable
- ✅ Form fields properly labeled
- ✅ Keyboard navigation works
- ✅ Focus indicators visible

---

## Accessibility Testing

### TC-020: WCAG Compliance Testing

**Objective**: Ensure application meets accessibility standards

**Test Areas**:

**Keyboard Navigation**:
1. Tab through all interactive elements
2. Verify logical tab order
3. Test keyboard shortcuts
4. Ensure no keyboard traps

**Screen Reader Compatibility**:
1. Test with NVDA/JAWS on Windows
2. Test with VoiceOver on macOS
3. Verify alt text for images
4. Check ARIA labels and roles

**Color & Contrast**:
1. Test with color blindness simulator
2. Verify 4.5:1 contrast ratio minimum
3. Ensure information not conveyed by color alone

**Form Accessibility**:
1. Test form labels association
2. Verify error message accessibility
3. Check required field indicators

**Expected Results**:
- ✅ All functionality accessible via keyboard
- ✅ Screen readers announce content correctly
- ✅ Color contrast meets WCAG AA standards
- ✅ Forms accessible and properly labeled

---

## Security Testing Scenarios

### TC-021: Authentication Security

**Objective**: Test authentication security measures

**Test Cases**:

**Password Security**:
1. Test password strength requirements
2. Verify password hashing (inspect network)
3. Test account lockout after failed attempts
4. Check session timeout behavior

**Token Security**:
1. Test JWT token expiration
2. Verify token refresh mechanism
3. Check token invalidation on logout
4. Test with expired/invalid tokens

**Expected Results**:
- ✅ Strong password policies enforced
- ✅ Passwords not transmitted in plain text
- ✅ Account lockout prevents brute force
- ✅ Tokens expire appropriately
- ✅ Invalid tokens handled securely

---

### TC-022: Data Privacy & Protection

**Objective**: Verify user data protection measures

**Test Steps**:
1. Check data transmission encryption (HTTPS)
2. Test data export functionality
3. Verify data deletion capabilities
4. Check for sensitive data in logs/URLs
5. Test cross-user data isolation

**Expected Results**:
- ✅ All data transmitted over HTTPS
- ✅ Users can export their data
- ✅ Data deletion works completely
- ✅ No sensitive data in URLs or logs
- ✅ Users can only access their own data

---

## Test Execution Guidelines

### Test Execution Process

**Daily Testing Checklist**:
1. **Smoke Test** (30 minutes):
   - Login/logout functionality
   - Create and start test
   - Basic dashboard access
   - Critical user paths

2. **Core Feature Testing** (2 hours):
   - Complete test-taking flow
   - Analytics verification
   - Profile management
   - Error scenarios

3. **Regression Testing** (4 hours):
   - Previously failed scenarios
   - Cross-browser compatibility
   - Mobile responsiveness
   - Performance benchmarks

**Bug Reporting Template**:
```
Bug ID: BUG-YYYY-MM-DD-001
Title: Brief description of the issue
Priority: Critical | High | Medium | Low
Browser: Chrome 96.0.4664.110
Device: Desktop/Mobile model
Steps to Reproduce:
1. Step 1
2. Step 2
3. Step 3
Expected Result: What should happen
Actual Result: What actually happened
Screenshots: [Attach if applicable]
Additional Notes: Any other relevant information
```

**Test Status Tracking**:
- 🟢 **Pass**: Feature works as expected
- 🟡 **Pass with Minor Issues**: Works but has cosmetic/minor issues
- 🔴 **Fail**: Feature doesn't work or has major issues
- ⚪ **Not Tested**: Scenario not yet executed
- 🔵 **Blocked**: Cannot test due to dependencies

---

## Test Data Management

### User Test Accounts

**Primary Test Users**:
```
1. first_time_user@test.com / Password123!
   - New user, no test history
   - Use for onboarding flows

2. regular_student@test.com / Password123!
   - Has taken 5 tests, mixed performance
   - Use for analytics testing

3. high_performer@test.com / Password123!
   - Has taken 10 tests, consistently high scores
   - Use for advanced features

4. struggling_student@test.com / Password123!
   - Has taken multiple tests, low scores
   - Use for weakness analysis features
```

**Test Content Requirements**:
- 100+ questions across subjects and difficulty levels
- 10+ pre-configured practice tests
- Varied question types (MCQ, reading comprehension)
- Different test durations (10 min, 30 min, 60 min)

This comprehensive manual testing guide covers all major user scenarios and system behaviors that need verification through manual testing. Each test case includes specific steps, expected results, and validation criteria to ensure thorough coverage of the SAT prep system functionality.