# SAT Test Module - Frontend API Implementation Guide

## Frontend Implementation Plan (Next.js 15)

### Next.js 15 Architecture Considerations

#### Server vs Client Components Strategy

**Server Components (Default):**
- Layout shells and static content
- Initial data fetching (test lists, user subscription status)
- SEO-optimized pages (dashboard, instructions)
- Authentication checks and redirects

**Client Components:**
- Interactive test-taking interface
- Timer and real-time updates
- Form inputs and answer selections
- State management for test session
- Offline capability handlers

### Route Structure & UI Flow

#### 1. Test Dashboard
**Route:** `/sat-prep`
**Next.js 15 Implementation:**
```typescript
// app/sat-prep/page.tsx (Server Component for layout)
export default function SATDashboard() {
  return (
    <>
      <DashboardHeader /> {/* Server Component */}
      <TestListContainer /> {/* Client Component that fetches data */}
    </>
  );
}

// components/TestListContainer.tsx (Client Component)
'use client';
import { useEffect, useState } from 'react';
import { apiClient } from '@/lib/api-client';

export function TestListContainer() {
  const [tests, setTests] = useState([]);
  
  useEffect(() => {
    apiClient.getMyTests().then(setTests);
  }, []);
  
  return (
    <>
      <TestList tests={tests} />
      <StartTestButton />
    </>
  );
}
```
**Functionality:** Landing page for SAT test module
**UI Elements:**
- Header with "SAT Practice Tests" title
- "Start New Test" CTA button (prominent)
- List of previous tests with status badges (Completed/In Progress/Expired)
- Test history cards showing:
  - Test date
  - Score (if completed)
  - Time spent
  - Status indicator
  - "Resume" button (for in-progress tests)
  - "Review" button (for completed tests)
**API Calls:**
- `GET /tests/my-tests` - Client-side on component mount

#### 2. Test Configuration
**Route:** `/sat-prep/new`
**Next.js 15 Implementation:**
```typescript
// app/sat-prep/new/page.tsx (Server Component for layout only)
export default function TestConfig() {
  return <TestConfigForm />;
}

// components/TestConfigForm.tsx (Client Component)
'use client';
import { useAuth } from '@/hooks/useAuth';
import { apiClient } from '@/lib/api-client';

export function TestConfigForm() {
  const { user } = useAuth(); // Get user subscription status from auth context
  const [subjects, setSubjects] = useState(['ebrw', 'math']);
  const isPremium = user?.subscription?.active;
  const questionLimit = isPremium ? 10 : 5;
  
  async function handleSubmit() {
    const test = await apiClient.createTest(subjects);
    router.push(`/sat-prep/${test.id}/instructions`);
  }
}
```
**Functionality:** Pre-test setup screen
**UI Elements:**
- Subject selection checkboxes:
  - [ ] EBRW (English & Reading/Writing)
  - [ ] Math
  - Both selected by default
- Test duration display (auto-calculated)
- Question count indicator (5 free / 10 premium)
- "Start Test" button
- "Cancel" link back to dashboard
**Expected Behavior:**
- Show estimated time based on selections
- Display upgrade prompt for free users
- Validate at least one subject selected
**API Calls:**
- `POST /tests/` - Direct client-side call on form submission

#### 3. Test Instructions
**Route:** `/sat-prep/[testId]/instructions`
**Next.js 15 Implementation:**
```typescript
// app/sat-prep/[testId]/instructions/page.tsx (Server Component for layout)
export default function Instructions({ params }) {
  return (
    <>
      <InstructionsContent /> {/* Server Component - static content */}
      <BeginTestButton testId={params.testId} /> {/* Client Component */}
    </>
  );
}
```
**Functionality:** Pre-test instructions and ready check
**UI Elements:**
- Test rules and instructions
- Timer information
- Navigation instructions
- "Begin Test" button
- Checkbox: "I understand the test will be timed"
**Expected Behavior:**
- Must acknowledge before proceeding
- Initialize session when "Begin Test" clicked
**API Calls:**
- `GET /tests/{testId}/session` - Client-side when "Begin Test" clicked

#### 4. Test Taking Interface
**Route:** `/sat-prep/[testId]/test`
**Next.js 15 Implementation:**
```typescript
// app/sat-prep/[testId]/test/page.tsx (Minimal Server Component)
export default function TestPage({ params }) {
  return <TestInterface testId={params.testId} />;
}

// components/TestInterface.tsx (Client Component - handles everything)
'use client';
import { useEffect, useState } from 'react';
import { apiClient } from '@/lib/api-client';

export function TestInterface({ testId }) {
  const [session, setSession] = useState(null);
  const [currentQuestion, setCurrentQuestion] = useState(null);
  const [responses, setResponses] = useState({});
  
  useEffect(() => {
    // Initialize session on mount
    apiClient.getTestSession(testId).then(setSession);
  }, [testId]);
  
  // All interactive test logic here
  // Timer, question navigation, answer submission
}
```
**Functionality:** Main test-taking screen
**UI Elements:**
- **Header:**
  - Timer countdown (sticky top)
  - Question counter (e.g., "Question 3 of 20")
  - Progress bar
  - "Pause/Exit" button (with confirmation)
- **Main Content:**
  - Question text/paragraph
  - Answer options (radio buttons for single, checkboxes for multiple)
  - "Flag for Review" toggle
- **Navigation:**
  - "Previous" button (disabled on first question)
  - "Next" button
  - "Submit Test" button (visible on last question or via menu)
- **Side Panel (Desktop):**
  - Question grid navigator
  - Color coding:
    - Green: Answered
    - Yellow: Flagged
    - White: Not answered
    - Blue: Current question
**Expected Behavior:**
- Auto-save on answer selection
- Show save indicator
- Persist answers locally
- Navigate with keyboard (arrow keys)
- Warning on page refresh/close
**API Calls:**
- `GET /tests/{testId}/questions/{questionId}` on each question
- `POST /tests/{testId}/questions/{questionId}/response` on answer change

#### 5. Review Screen
**Route:** `/sat-prep/[testId]/review`
**Next.js 15 Implementation:**
```typescript
// app/sat-prep/[testId]/review/page.tsx (Client Component needed)
'use client';
export default function ReviewPage({ params }) {
  // Must be client component to access test state from context/store
  const { responses, flaggedQuestions } = useTestStore();
  
  return <ReviewPanel testId={params.testId} />;
}
```
**Functionality:** Pre-submission review
**UI Elements:**
- Summary of answered/unanswered questions
- List of flagged questions
- Quick navigation to any question
- Time remaining display
- "Return to Test" button
- "Submit Test" button (with confirmation modal)
**Expected Behavior:**
- Show warning for unanswered questions
- Allow quick jump to any question
- Confirmation dialog before submission
**API Calls:**
- No new API calls (use cached session data)

#### 6. Results Screen
**Route:** `/sat-prep/[testId]/results`
**Next.js 15 Implementation:**
```typescript
// app/sat-prep/[testId]/results/page.tsx (Minimal Server Component)
export default function ResultsPage({ params }) {
  return <ResultsContainer testId={params.testId} />;
}

// components/ResultsContainer.tsx (Client Component)
'use client';
import { useEffect, useState } from 'react';
import { apiClient } from '@/lib/api-client';

export function ResultsContainer({ testId }) {
  const [results, setResults] = useState(null);
  
  useEffect(() => {
    apiClient.getTestSession(testId).then(data => {
      if (data.test_info.status === 'completed') {
        setResults(data.results);
      }
    });
  }, [testId]);
  
  if (!results) return <LoadingSpinner />;
  
  return (
    <>
      <ScoreAnimation score={results.final_score} />
      <ResultsSummary results={results} />
      <ResultsActions testId={testId} />
    </>
  );
}
```
**Functionality:** Post-submission results display
**UI Elements:**
- **Score Section:**
  - Overall SAT score (400-1600 scale)
  - Subject breakdown (EBRW & Math scores)
  - Percentile ranking (if available)
- **Performance Metrics:**
  - Questions correct/incorrect/unanswered
  - Time spent
  - Accuracy percentage
  - Subject-wise performance chart
- **Actions:**
  - "Review Answers" button
  - "Start New Test" button
  - "Share Results" option
  - "Download Report" (if available)
**Expected Behavior:**
- Animate score reveal
- Show improvement from previous tests
- Cache results locally
**API Calls:**
- `POST /tests/{testId}/submit` (if coming from test)
- `GET /tests/{testId}/session` (if accessing directly)

#### 7. Answer Review
**Route:** `/sat-prep/[testId]/review-answers`
**Next.js 15 Implementation:**
```typescript
// app/sat-prep/[testId]/review-answers/page.tsx (Minimal Server Component)
export default function AnswerReviewPage({ params }) {
  return <AnswerReviewInterface testId={params.testId} />;
}

// components/AnswerReviewInterface.tsx (Client Component)
'use client';
import { useState, useEffect } from 'react';
import { apiClient } from '@/lib/api-client';

export function AnswerReviewInterface({ testId }) {
  const [questions, setQuestions] = useState([]);
  const [filter, setFilter] = useState('all');
  const [currentIndex, setCurrentIndex] = useState(0);
  
  useEffect(() => {
    // Fetch all questions with answers for review
    loadTestQuestions();
  }, [testId]);
  
  // Interactive filtering and navigation
}
```
**Functionality:** Detailed answer review post-test
**UI Elements:**
- Question display with:
  - User's answer (marked)
  - Correct answer (highlighted)
  - Explanation/solution
  - Difficulty level badge
- Navigation between questions
- Filter options:
  - All questions
  - Incorrect only
  - Flagged only
- Subject tabs (EBRW / Math)
**Expected Behavior:**
- Read-only mode
- Show time spent per question
- Color-coded results
**API Calls:**
- `GET /tests/{testId}/questions/{questionId}` for each question review

### Next.js 15 Data Fetching Patterns

#### Direct API Calls from Client Components
```typescript
// lib/api-client.ts
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

export class APIClient {
  private token: string | null = null;
  
  setToken(token: string) {
    this.token = token;
  }
  
  private async request(endpoint: string, options: RequestInit = {}) {
    const response = await fetch(`${API_BASE_URL}/api/v1${endpoint}`, {
      ...options,
      headers: {
        'Authorization': `Bearer ${this.token}`,
        'Content-Type': 'application/json',
        ...options.headers,
      },
    });
    
    if (!response.ok) throw new Error(`API Error: ${response.statusText}`);
    return response.json();
  }
  
  // Test-specific methods
  async createTest(subjects: string[]) {
    return this.request('/tests/', {
      method: 'POST',
      body: JSON.stringify({ test_type: 'SAT', subjects })
    });
  }
  
  async getTestSession(testId: string) {
    return this.request(`/tests/${testId}/session`);
  }
  
  async getQuestion(testId: string, questionId: string) {
    return this.request(`/tests/${testId}/questions/${questionId}`);
  }
  
  async submitAnswer(testId: string, questionId: string, response: any) {
    return this.request(`/tests/${testId}/questions/${questionId}/response`, {
      method: 'POST',
      body: JSON.stringify({ response })
    });
  }
}

// Usage in Client Component
'use client';
import { useRouter } from 'next/navigation';
import { apiClient } from '@/lib/api-client';

export function TestConfigForm({ isPremium, questionLimit }) {
  const router = useRouter();
  const [subjects, setSubjects] = useState(['ebrw', 'math']);
  
  async function handleSubmit() {
    try {
      const test = await apiClient.createTest(subjects);
      router.push(`/sat-prep/${test.id}/instructions`);
    } catch (error) {
      // Handle error
    }
  }
}

### State Management Architecture

```typescript
// Global Test State (Client-side with Zustand or Context)
interface TestModuleState {
  // Current Test Session
  activeTest: {
    testId: string;
    config: TestConfig;
    status: UserTestStatus;
    startTime: Date;
  } | null;
  
  // Questions Data
  questions: {
    byId: Record<string, Question>;
    allIds: string[];
    currentIndex: number;
    answeredIds: Set<string>;
    flaggedIds: Set<string>;
  };
  
  // Responses
  responses: Record<string, UserResponse>;
  
  // UI State
  ui: {
    isLoading: boolean;
    isSaving: boolean;
    error: string | null;
    showReviewPanel: boolean;
    timeRemaining: number;
  };
  
  // Results
  results: TestResults | null;
}
```

### Navigation Flow Diagram

```
[Test Dashboard] 
    ↓ (Start New Test)
[Test Configuration]
    ↓ (Select Subjects & Start)
[Test Instructions]
    ↓ (Begin Test)
[Test Taking Interface] ←→ [Review Screen]
    ↓ (Submit Test)
[Results Screen]
    ↓ (Review Answers)
[Answer Review]
```

### Error Handling & Edge Cases

1. **Connection Loss During Test:**
   - Cache all responses locally
   - Show offline indicator
   - Queue answer submissions
   - Sync when connection restored

2. **Timer Expiry:**
   - Auto-submit test
   - Show timeout notification
   - Redirect to results

3. **Browser Refresh:**
   - Restore test state from localStorage
   - Resume from last question
   - Maintain timer continuity

4. **Navigation Away:**
   - Show warning modal
   - Pause timer if possible
   - Save current state

### Next.js 15 Specific Optimizations

#### Parallel Data Loading
```typescript
// app/sat-prep/[testId]/test/loading.tsx
export default function TestLoading() {
  return <TestSkeleton />; // Show while data loads
}

// Parallel route segments for better performance
// app/sat-prep/[testId]/test/@timer/page.tsx (Timer in parallel)
// app/sat-prep/[testId]/test/@questions/page.tsx (Questions in parallel)
```

#### Streaming with Suspense
```typescript
// app/sat-prep/[testId]/results/page.tsx
import { Suspense } from 'react';

export default async function ResultsPage({ params }) {
  return (
    <>
      <Suspense fallback={<ScoreSkeleton />}>
        <ScoreSection testId={params.testId} />
      </Suspense>
      <Suspense fallback={<DetailsSkeleton />}>
        <DetailsSection testId={params.testId} />
      </Suspense>
    </>
  );
}
```

#### Optimistic Updates
```typescript
// components/AnswerSelector.tsx
'use client';

import { useOptimistic } from 'react';

export function AnswerSelector({ questionId, testId }) {
  const [optimisticAnswer, setOptimisticAnswer] = useOptimistic(
    currentAnswer,
    (state, newAnswer) => newAnswer
  );
  
  async function handleAnswerChange(answer) {
    setOptimisticAnswer(answer); // Update UI immediately
    await submitAnswer(testId, questionId, answer); // API call
  }
}
```

### Mobile-Specific Considerations

1. **Responsive Design:**
   - Stack navigation buttons vertically
   - Hide question grid on mobile (access via menu)
   - Larger touch targets for options
   - Swipe gestures for navigation

2. **Performance:**
   - Use Next.js Image for question images
   - Implement virtual scrolling for question lists
   - Prefetch next question on answer submission
   - Use service worker for offline (via next-pwa)

## Overview
This guide provides comprehensive documentation for implementing SAT test APIs in the frontend. All endpoints require JWT authentication with Student role unless specified otherwise.

## Base Configuration

### API Base URL
```typescript
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
const API_VERSION = '/api/v1';
```

### Authentication Headers
```typescript
const headers = {
  'Authorization': `Bearer ${accessToken}`,
  'Content-Type': 'application/json'
};
```

## Core API Endpoints

### 1. Create Test
**Endpoint:** `POST /api/v1/tests/`

**Purpose:** Create a new SAT test with selected subjects

**Request:**
```typescript
interface TestCreateRequest {
  test_type?: 'SAT';  // Defaults to 'SAT'
  subjects?: string[] | null;  // ['ebrw', 'math'] - null/empty defaults to both
}

// Example Request
const createTest = async (): Promise<TestPublic> => {
  const response = await fetch(`${API_BASE_URL}${API_VERSION}/tests/`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      test_type: 'SAT',
      subjects: ['ebrw', 'math']  // Optional - defaults to both if omitted
    })
  });
  return response.json();
};
```

**Response:**
```typescript
interface TestPublic {
  id: string;  // UUID
  created_by: string;  // User UUID
  test_type: 'SAT';
  visibility: 'PRIVATE';  // Always private for user-created tests
  config: {
    subjects: string[];  // ['ebrw', 'math']
    number_of_questions: number;  // 10 for premium, 5 for free users
  };
  total_duration: number;  // Seconds (EBRW: 71s/q, Math: 95s/q)
  created_at: string;  // ISO datetime
  updated_at: string;  // ISO datetime
}

// Example Response
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "created_by": "user-uuid-here",
  "test_type": "SAT",
  "visibility": "PRIVATE",
  "config": {
    "subjects": ["ebrw", "math"],
    "number_of_questions": 10
  },
  "total_duration": 1660,  // 10 questions × (71 + 95) seconds
  "created_at": "2024-01-15T10:30:00Z",
  "updated_at": "2024-01-15T10:30:00Z"
}
```

### 2. Get Test Session
**Endpoint:** `GET /api/v1/tests/{test_id}/session`

**Purpose:** Initialize or retrieve test session state

**Request:**
```typescript
const getTestSession = async (testId: string): Promise<TestSessionResponse> => {
  const response = await fetch(
    `${API_BASE_URL}${API_VERSION}/tests/${testId}/session`,
    { method: 'GET', headers }
  );
  return response.json();
};
```

**Response:**
```typescript
interface TestSessionResponse {
  test_info: TestProgressInfo;
  questions_by_subject: Record<string, string[]>;  // subject -> question UUIDs
  answered_question_ids: string[];  // Flat list of answered questions
  results?: TestResultsSummary;  // Only if test is completed
}

interface TestProgressInfo {
  test_id: string;
  status: 'not_started' | 'in_progress' | 'completed' | 'expired';
  total_questions: number;
  answered_questions: number;
  remaining_time_seconds: number | null;
  started_at: string | null;  // ISO datetime
  completed_at: string | null;  // ISO datetime
  current_score?: number;  // Only if completed
}

interface TestResultsSummary {
  final_score: number;
  questions_correct: number;
  questions_incorrect: number;
  questions_unanswered: number;
  subject_scores: Record<string, SubjectScore>;
  percentile?: number;
  evaluation_timestamp: string;
}

interface SubjectScore {
  subject: string;
  correct: number;
  total: number;
  percentage: number;
}

// Example Response (In Progress)
{
  "test_info": {
    "test_id": "550e8400-e29b-41d4-a716-446655440000",
    "status": "in_progress",
    "total_questions": 20,
    "answered_questions": 5,
    "remaining_time_seconds": 1420,
    "started_at": "2024-01-15T10:31:00Z",
    "completed_at": null
  },
  "questions_by_subject": {
    "ebrw": ["q1-uuid", "q2-uuid", "q3-uuid", "q4-uuid", "q5-uuid"],
    "math": ["q6-uuid", "q7-uuid", "q8-uuid", "q9-uuid", "q10-uuid"]
  },
  "answered_question_ids": ["q1-uuid", "q2-uuid", "q6-uuid", "q7-uuid", "q8-uuid"],
  "results": null
}
```

### 3. Get Individual Question
**Endpoint:** `GET /api/v1/tests/{test_id}/questions/{question_id}`

**Purpose:** Fetch specific question content with user's response

**Request:**
```typescript
const getQuestion = async (
  testId: string, 
  questionId: string
): Promise<SingleQuestionResponse> => {
  const response = await fetch(
    `${API_BASE_URL}${API_VERSION}/tests/${testId}/questions/${questionId}`,
    { method: 'GET', headers }
  );
  return response.json();
};
```

**Response:**
```typescript
interface SingleQuestionResponse {
  question_data: QuestionWithResponse;
  test_status: string;
  can_modify_response: boolean;
}

interface QuestionWithResponse {
  question_id: string;
  question_number: number;  // 1-based index
  total_questions: number;
  content: QuestionContent;  // Dynamic based on visual_type
  visual_type: 'MCQ' | 'PARAGRAPH_MCQ';
  subject: 'ebrw' | 'math';
  difficulty: 'easy' | 'medium' | 'hard' | null;
  user_response?: UserResponse;  // If previously answered
  is_correct?: boolean;  // Only shown after test completion
  correct_answer?: any;  // Only shown after test completion
  time_spent?: number;  // Seconds
}

// MCQ Question Content Example
interface MCQContent {
  qType: 'MCQ';
  question: string;
  options: string[];
  correctAns?: number[];  // Only shown after test completion
  solution?: string;  // Only shown after test completion
}

// Paragraph MCQ Content Example
interface ParagraphMCQContent {
  qType: 'PARAGRAPH_MCQ';
  paragraph: string;
  question: string;
  options: string[];
  correctAns?: number[];  // Only shown after test completion
  solution?: string;  // Only shown after test completion
}

// Example Response
{
  "question_data": {
    "question_id": "q1-uuid",
    "question_number": 1,
    "total_questions": 20,
    "content": {
      "qType": "MCQ",
      "question": "What is the value of x if 2x + 5 = 15?",
      "options": ["x = 5", "x = 10", "x = 7.5", "x = 20"]
    },
    "visual_type": "MCQ",
    "subject": "math",
    "difficulty": "easy",
    "user_response": null,
    "is_correct": null,
    "correct_answer": null,
    "time_spent": null
  },
  "test_status": "in_progress",
  "can_modify_response": true
}
```

### 4. Submit Answer
**Endpoint:** `POST /api/v1/tests/{test_id}/questions/{question_id}/response`

**Purpose:** Save user's answer for a question

**Request:**
```typescript
interface SaveResponseRequest {
  response: MCQResponse | ParagraphMCQResponse;
}

interface MCQResponse {
  qType: 'MCQ';
  ans: number[];  // Array of selected option indices (0-based)
  timestamp: string;  // ISO datetime
}

interface ParagraphMCQResponse {
  qType: 'PARAGRAPH_MCQ';
  ans: number[];  // Array of selected option indices (0-based)
  timestamp: string;  // ISO datetime
}

const submitAnswer = async (
  testId: string,
  questionId: string,
  answer: number[]
): Promise<SaveResponseResponse> => {
  const response = await fetch(
    `${API_BASE_URL}${API_VERSION}/tests/${testId}/questions/${questionId}/response`,
    {
      method: 'POST',
      headers,
      body: JSON.stringify({
        response: {
          qType: 'MCQ',  // or 'PARAGRAPH_MCQ'
          ans: answer,  // e.g., [1] for second option
          timestamp: new Date().toISOString()
        }
      })
    }
  );
  return response.json();
};
```

**Response:**
```typescript
interface SaveResponseResponse {
  success: boolean;
  message: string;
  response_id?: string;  // Format: "user_id-test_id-question_id"
}

// Example Response
{
  "success": true,
  "message": "Response saved successfully",
  "response_id": "user123-test456-question789"
}
```

### 5. Submit Test
**Endpoint:** `POST /api/v1/tests/{test_id}/submit`

**Purpose:** Finalize test and calculate results

**Request:**
```typescript
const submitTest = async (testId: string): Promise<TestSubmissionResponse> => {
  const response = await fetch(
    `${API_BASE_URL}${API_VERSION}/tests/${testId}/submit`,
    {
      method: 'POST',
      headers,
      body: JSON.stringify({})  // Empty body
    }
  );
  return response.json();
};
```

**Response:**
```typescript
interface TestSubmissionResponse {
  success: boolean;
  message: string;
  test_id: string;
  final_score: number;
  evaluation_summary: TestEvaluationSummary;
  submitted_at: string;  // ISO datetime
  duration_seconds: number;
}

interface TestEvaluationSummary {
  total_questions: number;
  questions_answered: number;
  questions_correct: number;
  questions_incorrect: number;
  questions_unanswered: number;
  score_percentage: number;
  subject_breakdown: Record<string, SubjectBreakdown>;
  evaluation_completed_at: string;
}

interface SubjectBreakdown {
  total: number;
  correct: number;
  incorrect: number;
  percentage: number;
}

// Example Response
{
  "success": true,
  "message": "Test submitted and evaluated successfully",
  "test_id": "550e8400-e29b-41d4-a716-446655440000",
  "final_score": 750,
  "evaluation_summary": {
    "total_questions": 20,
    "questions_answered": 18,
    "questions_correct": 15,
    "questions_incorrect": 3,
    "questions_unanswered": 2,
    "score_percentage": 75.0,
    "subject_breakdown": {
      "ebrw": {
        "total": 10,
        "correct": 8,
        "incorrect": 1,
        "percentage": 80.0
      },
      "math": {
        "total": 10,
        "correct": 7,
        "incorrect": 2,
        "percentage": 70.0
      }
    },
    "evaluation_completed_at": "2024-01-15T11:00:00Z"
  },
  "submitted_at": "2024-01-15T11:00:00Z",
  "duration_seconds": 1740
}
```

### 6. Get User's Tests
**Endpoint:** `GET /api/v1/tests/my-tests`

**Purpose:** List all user's tests with progress and scores

**Request:**
```typescript
interface GetMyTestsParams {
  skip?: number;  // Default: 0
  limit?: number;  // Default: 100, max: 100
  test_type?: 'SAT';  // Default: 'SAT'
}

const getMyTests = async (
  params?: GetMyTestsParams
): Promise<TestsWithUserDataPublic> => {
  const queryParams = new URLSearchParams({
    skip: String(params?.skip || 0),
    limit: String(params?.limit || 100),
    test_type: params?.test_type || 'SAT'
  });
  
  const response = await fetch(
    `${API_BASE_URL}${API_VERSION}/tests/my-tests?${queryParams}`,
    { method: 'GET', headers }
  );
  return response.json();
};
```

**Response:**
```typescript
interface TestsWithUserDataPublic {
  data: TestWithUserData[];
  count: number;
}

interface TestWithUserData {
  id: string;
  created_by: string;
  test_type: 'SAT';
  visibility: 'PUBLIC' | 'PRIVATE';
  config: TestConfig;
  total_duration: number;
  created_at: string;
  updated_at: string;
  user_test_data?: UserTestData;
}

interface UserTestData {
  status: 'not_started' | 'in_progress' | 'completed' | 'expired';
  started_at?: string;
  completed_at?: string;
  final_score?: number;
  time_spent?: number;
  questions_answered?: number;
  questions_correct?: number;
}

// Example Response
{
  "data": [
    {
      "id": "test-1-uuid",
      "created_by": "user-uuid",
      "test_type": "SAT",
      "visibility": "PRIVATE",
      "config": {
        "subjects": ["ebrw", "math"],
        "number_of_questions": 10
      },
      "total_duration": 1660,
      "created_at": "2024-01-10T09:00:00Z",
      "updated_at": "2024-01-10T09:00:00Z",
      "user_test_data": {
        "status": "completed",
        "started_at": "2024-01-10T09:05:00Z",
        "completed_at": "2024-01-10T09:35:00Z",
        "final_score": 800,
        "time_spent": 1800,
        "questions_answered": 20,
        "questions_correct": 18
      }
    }
  ],
  "count": 1
}
```

## Error Handling

All endpoints return standard HTTP error codes with detailed error messages:

```typescript
interface ErrorResponse {
  detail: string | { msg: string; type: string }[];
}

// Common Error Codes
// 400 - Bad Request (invalid input)
// 401 - Unauthorized (missing/invalid token)
// 403 - Forbidden (insufficient permissions)
// 404 - Not Found (resource doesn't exist)
// 422 - Unprocessable Entity (validation error)
// 500 - Internal Server Error

// Example Error Response
{
  "detail": "Test not found or access denied"
}

// Validation Error Example
{
  "detail": [
    {
      "msg": "Invalid subject. For SAT, must be 'ebrw' or 'math'",
      "type": "value_error"
    }
  ]
}
```

## Implementation Best Practices

### 1. State Management
```typescript
// Recommended state structure
interface TestState {
  currentTest: TestPublic | null;
  sessionInfo: TestSessionResponse | null;
  currentQuestion: QuestionWithResponse | null;
  answeredQuestions: Set<string>;
  testResults: TestSubmissionResponse | null;
  isLoading: boolean;
  error: string | null;
}
```

### 2. Question Navigation
```typescript
// Helper to organize questions by subject
const organizeQuestions = (session: TestSessionResponse) => {
  const allQuestions: Array<{id: string, subject: string, index: number}> = [];
  
  Object.entries(session.questions_by_subject).forEach(([subject, questionIds]) => {
    questionIds.forEach((id, index) => {
      allQuestions.push({
        id,
        subject,
        index: allQuestions.length + 1  // 1-based indexing
      });
    });
  });
  
  return allQuestions;
};
```

### 3. Timer Implementation
```typescript
// Test timer component
const useTestTimer = (remainingSeconds: number | null, onExpire: () => void) => {
  const [timeLeft, setTimeLeft] = useState(remainingSeconds);
  
  useEffect(() => {
    if (!timeLeft || timeLeft <= 0) {
      onExpire();
      return;
    }
    
    const timer = setInterval(() => {
      setTimeLeft(prev => {
        if (prev && prev > 0) return prev - 1;
        return 0;
      });
    }, 1000);
    
    return () => clearInterval(timer);
  }, [timeLeft, onExpire]);
  
  return timeLeft;
};
```

### 4. Auto-save Functionality
```typescript
// Auto-save answer after user selection
const autoSaveAnswer = debounce(async (
  testId: string,
  questionId: string,
  answer: number[]
) => {
  try {
    await submitAnswer(testId, questionId, answer);
    // Update local state to mark as saved
  } catch (error) {
    // Handle save error - retry or show notification
  }
}, 1000);  // 1 second debounce
```

### 5. Error Recovery
```typescript
// Retry logic for failed requests
const retryRequest = async <T>(
  fn: () => Promise<T>,
  retries = 3,
  delay = 1000
): Promise<T> => {
  try {
    return await fn();
  } catch (error) {
    if (retries > 0) {
      await new Promise(resolve => setTimeout(resolve, delay));
      return retryRequest(fn, retries - 1, delay * 2);
    }
    throw error;
  }
};
```

## Test Flow Sequence

1. **Create Test** → Returns test configuration
2. **Get Session** → Initializes test, returns question structure
3. **Loop: Get Question → Submit Answer** → For each question
4. **Submit Test** → Finalizes and evaluates
5. **View Results** → From session response after submission

## Important Notes

1. **Question Count**: Based on subscription (5 free, 10 premium)
2. **Time Limits**: EBRW: 71s/question, Math: 95s/question
3. **Test States**: Track carefully to enable/disable UI elements
4. **Session Persistence**: Store test_id and current progress locally
5. **Response Validation**: Ensure response type matches question visual_type
6. **Expiry Handling**: Check remaining_time_seconds and handle expiry
7. **Offline Support**: Cache questions locally for better UX

## TypeScript Type Definitions

```typescript
// Complete type definitions file
export type TestType = 'SAT';
export type Subject = 'ebrw' | 'math';
export type VisualType = 'MCQ' | 'PARAGRAPH_MCQ';
export type TestVisibility = 'PUBLIC' | 'PRIVATE';
export type UserTestStatus = 'not_started' | 'in_progress' | 'completed' | 'expired';
export type Difficulty = 'easy' | 'medium' | 'hard';

// Export all interfaces defined above
export interface TestCreateRequest { /* ... */ }
export interface TestPublic { /* ... */ }
export interface TestSessionResponse { /* ... */ }
export interface SingleQuestionResponse { /* ... */ }
export interface SaveResponseRequest { /* ... */ }
export interface SaveResponseResponse { /* ... */ }
export interface TestSubmissionResponse { /* ... */ }
export interface TestsWithUserDataPublic { /* ... */ }
```

## Testing Checklist

- [ ] Test creation with different subject combinations
- [ ] Session initialization for new and existing tests
- [ ] Question navigation (forward/backward)
- [ ] Answer submission and modification
- [ ] Timer countdown and expiry handling
- [ ] Test submission with partial answers
- [ ] Results display and score calculation
- [ ] Error handling for network failures
- [ ] Subscription-based question limits
- [ ] Test resumption after interruption