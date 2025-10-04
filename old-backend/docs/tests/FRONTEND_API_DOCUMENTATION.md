# Frontend Developer API Documentation - SAT Prep System

## Overview
This document provides comprehensive API documentation for frontend developers building the SAT Prep System interface. It includes all available endpoints, request/response schemas, authentication requirements, and suggested UI/UX implementation patterns.

## Table of Contents
1. [Base Configuration](#base-configuration)
2. [Authentication & User Management](#authentication--user-management)
3. [Test Management System](#test-management-system)
4. [Analytics & Performance Dashboard](#analytics--performance-dashboard)
5. [UI Screen Recommendations](#ui-screen-recommendations)
6. [Error Handling Patterns](#error-handling-patterns)
7. [Real-time Updates](#real-time-updates)
8. [Data Visualization Guidelines](#data-visualization-guidelines)

---

## Base Configuration

### API Base URL
```javascript
const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:8000'
```

### Authentication Headers
```javascript
const getAuthHeaders = (token) => ({
  'Authorization': `Bearer ${token}`,
  'Content-Type': 'application/json'
})
```

### API Client Setup
```javascript
// api.js
import axios from 'axios';

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
});

// Add auth token to all requests
apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle auth errors globally
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('access_token');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);
```

---

## Authentication & User Management

### 1. User Registration & Login

#### Sign Up
```javascript
// POST /signup
const signUp = async (userData) => {
  const response = await apiClient.post('/signup', {
    email: userData.email,
    password: userData.password,
    full_name: userData.fullName
  });
  return response.data;
};

// UI Component: SignUpForm
// Fields: email, password, confirmPassword, fullName
// Validation: email format, password strength, password match
```

#### Login with Email/Password
```javascript
// POST /login/access-token
const login = async (credentials) => {
  const formData = new FormData();
  formData.append('username', credentials.email);
  formData.append('password', credentials.password);
  
  const response = await apiClient.post('/login/access-token', formData, {
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
  });
  return response.data;
};

// Response: { access_token: string, token_type: "bearer" }
```

#### Google OAuth Login
```javascript
// POST /login/google
const googleLogin = async (idToken) => {
  const response = await apiClient.post('/login/google', {
    id_token: idToken
  });
  return response.data;
};

// UI Component: GoogleLoginButton
// Integration: Google OAuth 2.0, react-google-login
```

### 2. User Profile Management

#### Get Current User
```javascript
// GET /users/me
const getCurrentUser = async () => {
  const response = await apiClient.get('/users/me');
  return response.data;
};

// Response Schema:
{
  id: string,
  email: string,
  full_name: string,
  is_active: boolean,
  grade: number | null,
  interests: string[],
  created_at: string
}
```

#### Update User Profile
```javascript
// PATCH /users/me
const updateProfile = async (updateData) => {
  const response = await apiClient.patch('/users/me', updateData);
  return response.data;
};

// UI Component: ProfileEditForm
// Editable fields: full_name, grade
```

#### Update User Interests
```javascript
// POST /user-interests/select
const updateInterests = async (interestIds) => {
  const response = await apiClient.post('/user-interests/select', {
    interest_ids: interestIds
  });
  return response.data;
};

// GET /interests/
const getAllInterests = async () => {
  const response = await apiClient.get('/interests/');
  return response.data;
};

// UI Component: InterestSelector
// Display: Multi-select checkboxes or tags
```

---

## Test Management System

### 1. Test Discovery & Management

#### Get My Tests
```javascript
// GET /tests/my-tests
const getMyTests = async () => {
  const response = await apiClient.get('/tests/my-tests');
  return response.data;
};

// Response Schema:
{
  tests: [{
    id: string,
    name: string,
    test_type: "sat" | "act",
    created_at: string,
    user_test: {
      status: "not_started" | "in_progress" | "completed",
      final_score: number | null,
      started_at: string | null,
      finished_at: string | null
    }
  }]
}

// UI Screen: TestDashboard
// Display: Grid/list of test cards with status badges
```

#### Create New Test
```javascript
// POST /tests/
const createTest = async (testData) => {
  const response = await apiClient.post('/tests/', {
    name: testData.name,
    config: {
      subjects: testData.subjects, // ["math", "ebrw"]
      number_of_questions: testData.questionCount, // 20
      total_duration: testData.duration // 3600 (seconds)
    },
    test_type: testData.type, // "sat"
    visibility: "public"
  });
  return response.data;
};

// UI Component: CreateTestModal
// Fields: test name, subjects (multi-select), question count, duration
```

### 2. Test Taking Interface

#### Start Test Session
```javascript
// GET /tests/{test_id}/session
const startTestSession = async (testId) => {
  const response = await apiClient.get(`/tests/${testId}/session`);
  return response.data;
};

// Response Schema:
{
  test_id: string,
  status: "not_started" | "in_progress" | "completed",
  question_ids: {
    math: string[],
    ebrw: string[]
  },
  progress: {
    answered_questions: number,
    total_questions: number,
    time_remaining: number // seconds
  },
  session_metadata: {
    started_at: string | null,
    current_question_index: number
  }
}

// UI Screen: TestInterface
// Features: Progress bar, timer, question navigation
```

#### Get Question Content
```javascript
// GET /tests/{test_id}/questions/{question_id}
const getQuestion = async (testId, questionId) => {
  const response = await apiClient.get(`/tests/${testId}/questions/${questionId}`);
  return response.data;
};

// Response Schema:
{
  question: {
    id: string,
    content: {
      question: string,
      options?: string[], // For MCQ
      passage?: string    // For reading comprehension
    },
    visual_type: "MCQ" | "PARAGRAPH_MCQ",
    subject: "math" | "ebrw"
  },
  question_number: number,
  total_questions: number,
  user_response?: {
    selected_options: number[],
    confidence_level: string,
    time_spent: number
  },
  show_correct_answer: boolean,
  is_correct?: boolean
}

// UI Component: QuestionDisplay
// Types: MultipleChoice, ReadingComprehension
```

#### Save Question Response
```javascript
// POST /tests/{test_id}/questions/{question_id}/response
const saveResponse = async (testId, questionId, response) => {
  const apiResponse = await apiClient.post(
    `/tests/${testId}/questions/${questionId}/response`,
    {
      questionVisualType: response.questionType, // "MCQ" | "PARAGRAPH_MCQ"
      selectedOptions: response.selectedOptions, // number[]
      confidenceLevel: response.confidence, // "low" | "medium" | "high"
      timeSpent: response.timeSpent // seconds
    }
  );
  return apiResponse.data;
};

// UI Component: ResponseForm
// Features: Option selection, confidence slider, auto-save
```

#### Submit Test
```javascript
// POST /tests/{test_id}/submit
const submitTest = async (testId) => {
  const response = await apiClient.post(`/tests/${testId}/submit`);
  return response.data;
};

// Response Schema:
{
  test_id: string,
  final_score: number,
  percentage: number,
  status: "completed",
  evaluation_summary: {
    total_questions: number,
    correct_answers: number,
    incorrect_answers: number,
    subject_breakdown: {
      math: { correct: number, total: number, percentage: number },
      ebrw: { correct: number, total: number, percentage: number }
    }
  },
  time_stats: {
    total_time_taken: number,
    average_time_per_question: number
  }
}

// UI Screen: TestResultsPage
// Display: Score summary, subject breakdown, performance metrics
```

---

## Analytics & Performance Dashboard

### 1. Test Statistics

#### Overview Statistics
```javascript
// GET /test-stats/overview
const getTestOverview = async () => {
  const response = await apiClient.get('/test-stats/overview');
  return response.data;
};

// Response Schema:
{
  total_tests_taken: number,
  total_tests_completed: number,
  average_score: number,
  completion_rate: number, // percentage
  total_time_spent_hours: number,
  best_score: number | null,
  recent_score: number | null,
  improvement_trend: "improving" | "stable" | "declining"
}

// UI Component: DashboardOverview
// Display: Stat cards, trend indicators, quick metrics
```

#### Performance Trends
```javascript
// GET /test-stats/performance-trends?period=90d
const getPerformanceTrends = async (period = '90d') => {
  const response = await apiClient.get(`/test-stats/performance-trends?period=${period}`);
  return response.data;
};

// Response Schema:
{
  period: string,
  trend_data: [{
    date: string,
    average_score: number,
    test_count: number,
    accuracy_percentage: number
  }],
  trend_analysis: {
    direction: "up" | "down" | "stable",
    change_percentage: number,
    confidence_level: "high" | "medium" | "low"
  }
}

// UI Component: PerformanceTrendsChart
// Visualization: Line chart with date range selector
```

#### Subject Mastery
```javascript
// GET /test-stats/subject-mastery
const getSubjectMastery = async () => {
  const response = await apiClient.get('/test-stats/subject-mastery');
  return response.data;
};

// Response Schema:
{
  subjects: [{
    subject: "math" | "ebrw",
    mastery_level: "beginner" | "intermediate" | "advanced" | "expert",
    accuracy_percentage: number,
    questions_attempted: number,
    questions_mastered: number,
    improvement_areas: string[],
    strengths: string[]
  }],
  overall_mastery: {
    level: string,
    confidence: number
  }
}

// UI Component: SubjectMasteryGrid
// Display: Progress bars, mastery badges, strength/weakness indicators
```

### 2. Advanced Analytics

#### Time Efficiency Analysis
```javascript
// GET /test-analytics/time-efficiency?subject=math
const getTimeEfficiency = async (subject) => {
  const params = subject ? `?subject=${subject}` : '';
  const response = await apiClient.get(`/test-analytics/time-efficiency${params}`);
  return response.data;
};

// Response Schema:
{
  overall_efficiency: {
    subject: string | null,
    average_time_per_question: number,
    optimal_time_range: { min: number, max: number },
    efficiency_score: number, // 0-100
    speed_vs_accuracy_ratio: number
  },
  subject_breakdown: [/* similar structure per subject */],
  recommendations: string[]
}

// UI Component: EfficiencyDashboard
// Display: Gauge charts, recommendations panel, timing analysis
```

#### Weakness Analysis
```javascript
// GET /test-analytics/weakness-analysis?threshold=60
const getWeaknessAnalysis = async (threshold = 60) => {
  const response = await apiClient.get(`/test-analytics/weakness-analysis?threshold=${threshold}`);
  return response.data;
};

// Response Schema:
{
  weakness_areas: [{
    subject: string,
    category: string,
    accuracy_percentage: number,
    questions_attempted: number,
    priority: "high" | "medium" | "low",
    recommended_study_time: number, // minutes
    improvement_potential: number // percentage
  }],
  study_plan_suggestions: string[],
  estimated_improvement_timeline: string
}

// UI Component: WeaknessAnalysisPanel
// Display: Priority-sorted list, study plan generator, improvement tracker
```

### 3. Progress Tracking

#### Score Comparisons
```javascript
// GET /test-scoring/score-comparisons
const getScoreComparisons = async () => {
  const response = await apiClient.get('/test-scoring/score-comparisons');
  return response.data;
};

// Response Schema:
{
  comparisons: [{
    current_test: {
      test_id: string,
      test_date: string,
      final_score: number,
      subject_breakdown: { [subject]: number }
    },
    comparison_test: {/* similar structure */},
    improvement_points: number,
    improvement_percentage: number,
    subject_improvements: { [subject]: number },
    achievement_unlocked: string | null
  }],
  best_improvement: {/* best comparison object */},
  overall_trend: "improving" | "stable" | "declining"
}

// UI Component: ScoreComparisonChart
// Display: Before/after cards, improvement arrows, achievement badges
```

#### Improvement Rate Tracking
```javascript
// GET /test-scoring/improvement-rate?period=90d
const getImprovementRate = async (period = '90d') => {
  const response = await apiClient.get(`/test-scoring/improvement-rate?period=${period}`);
  return response.data;
};

// Response Schema:
{
  current_rate: {
    period: string,
    score_improvement: number,
    accuracy_improvement: number,
    speed_improvement: number,
    plateau_detected: boolean,
    projected_improvement: number
  },
  historical_rates: [/* similar rate objects */],
  learning_velocity: "fast" | "steady" | "slow" | "declining",
  recommendations: string[]
}

// UI Component: ImprovementTracker
// Display: Velocity indicators, projection graphs, recommendation cards
```

### 4. Data Visualization

#### Time Series Data
```javascript
// GET /test-data/time-series?granularity=weekly&period=90d
const getTimeSeriesData = async (granularity = 'weekly', period = '90d') => {
  const response = await apiClient.get(`/test-data/time-series?granularity=${granularity}&period=${period}`);
  return response.data;
};

// Response Schema:
{
  granularity: "daily" | "weekly" | "monthly",
  data_points: [{
    timestamp: string,
    score: number,
    accuracy: number,
    subject_scores: { [subject]: number },
    metadata: {
      test_count: number,
      granularity: string
    }
  }],
  trend_analysis: {
    trend: "improving" | "stable" | "declining",
    message: string,
    slope?: number,
    strength?: "strong" | "moderate" | "weak"
  },
  statistical_summary: {
    count: number,
    average: number,
    min: number,
    max: number,
    std_dev?: number
  }
}

// UI Component: TimeSeriesChart
// Libraries: Chart.js, D3.js, or Recharts
// Features: Zoom, date range picker, granularity selector
```

---

## UI Screen Recommendations

### 1. Dashboard/Home Screen
```javascript
// Layout: Grid-based dashboard
const Dashboard = () => {
  const [overviewStats, setOverviewStats] = useState(null);
  const [recentTests, setRecentTests] = useState([]);
  const [performanceTrends, setPerformanceTrends] = useState(null);

  return (
    <div className="dashboard-grid">
      <StatsOverview data={overviewStats} />
      <PerformanceTrendsChart data={performanceTrends} />
      <RecentTestsList tests={recentTests} />
      <QuickActions />
      <SubjectMasteryMini />
      <UpcomingGoals />
    </div>
  );
};

// Components needed:
// - StatsOverview: 4 key metrics cards
// - PerformanceTrendsChart: Line chart showing progress
// - RecentTestsList: Last 5 test attempts with scores
// - QuickActions: Start test, view analytics, study plan
// - SubjectMasteryMini: Circular progress for math/ebrw
// - UpcomingGoals: Next milestones and recommendations
```

### 2. Test Selection Screen
```javascript
const TestSelection = () => {
  const [availableTests, setAvailableTests] = useState([]);
  const [filterSubject, setFilterSubject] = useState('all');
  const [sortBy, setSortBy] = useState('recent');

  return (
    <div className="test-selection">
      <Header>
        <SearchBar />
        <FilterDropdown value={filterSubject} onChange={setFilterSubject} />
        <SortDropdown value={sortBy} onChange={setSortBy} />
        <CreateTestButton />
      </Header>
      <TestGrid>
        {availableTests.map(test => (
          <TestCard 
            key={test.id}
            test={test}
            onStart={() => startTest(test.id)}
            onViewResults={() => viewResults(test.id)}
          />
        ))}
      </TestGrid>
    </div>
  );
};

// Components needed:
// - TestCard: Shows test info, status badge, action buttons
// - FilterDropdown: Filter by subject, difficulty, status
// - CreateTestButton: Opens test creation modal
```

### 3. Test Taking Interface
```javascript
const TestInterface = () => {
  const [currentQuestion, setCurrentQuestion] = useState(null);
  const [responses, setResponses] = useState({});
  const [timeRemaining, setTimeRemaining] = useState(3600);
  const [questionIndex, setQuestionIndex] = useState(0);

  return (
    <div className="test-interface">
      <TestHeader>
        <ProgressBar current={questionIndex + 1} total={totalQuestions} />
        <Timer timeRemaining={timeRemaining} />
        <TestControls />
      </TestHeader>
      
      <QuestionPanel>
        <QuestionDisplay question={currentQuestion} />
        <ResponseForm 
          question={currentQuestion}
          response={responses[currentQuestion?.id]}
          onResponseChange={handleResponseChange}
        />
      </QuestionPanel>

      <NavigationPanel>
        <QuestionNavigator 
          questions={questionIds}
          currentIndex={questionIndex}
          responses={responses}
          onQuestionSelect={setQuestionIndex}
        />
        <ActionButtons>
          <SaveButton />
          <NextButton />
          <SubmitButton />
        </ActionButtons>
      </NavigationPanel>
    </div>
  );
};

// Key features:
// - Auto-save responses every 30 seconds
// - Visual indicator for answered/unanswered questions
// - Warning before time expires
// - Confirmation dialog for test submission
```

### 4. Results & Analytics Screen
```javascript
const ResultsAnalytics = () => {
  const [selectedTab, setSelectedTab] = useState('overview');
  
  return (
    <div className="results-analytics">
      <ResultsSummary />
      
      <TabNavigation>
        <Tab id="overview" label="Overview" />
        <Tab id="performance" label="Performance" />
        <Tab id="subjects" label="Subject Analysis" />
        <Tab id="improvement" label="Improvement" />
        <Tab id="comparison" label="Comparisons" />
      </TabNavigation>

      <TabContent>
        {selectedTab === 'overview' && <OverviewTab />}
        {selectedTab === 'performance' && <PerformanceTab />}
        {selectedTab === 'subjects' && <SubjectAnalysisTab />}
        {selectedTab === 'improvement' && <ImprovementTab />}
        {selectedTab === 'comparison' && <ComparisonTab />}
      </TabContent>
    </div>
  );
};

// Tab components:
// - OverviewTab: Score, time, accuracy summary
// - PerformanceTab: Efficiency analysis, time breakdown
// - SubjectAnalysisTab: Math vs EBRW performance
// - ImprovementTab: Progress tracking, recommendations
// - ComparisonTab: Compare with previous attempts
```

### 5. Profile & Settings Screen
```javascript
const ProfileSettings = () => {
  return (
    <div className="profile-settings">
      <ProfileHeader />
      
      <SettingsSections>
        <PersonalInfo />
        <AcademicInfo />
        <InterestsSection />
        <TestPreferences />
        <NotificationSettings />
        <AccountSecurity />
        <DataExport />
      </SettingsSections>
    </div>
  );
};

// Features:
// - Upload profile photo
// - Edit personal information
// - Update academic interests
// - Set test notification preferences
// - Change password
// - Export test data
// - Account deletion
```

---

## Error Handling Patterns

### 1. API Error Types
```javascript
// Error handling utilities
const handleApiError = (error) => {
  if (error.response) {
    // Server responded with error status
    const { status, data } = error.response;
    
    switch (status) {
      case 400:
        return { type: 'validation', message: data.detail || 'Invalid request' };
      case 401:
        return { type: 'auth', message: 'Authentication required' };
      case 403:
        return { type: 'permission', message: 'Access denied' };
      case 404:
        return { type: 'notFound', message: 'Resource not found' };
      case 422:
        return { type: 'validation', message: 'Validation error', details: data.detail };
      case 500:
        return { type: 'server', message: 'Server error. Please try again.' };
      default:
        return { type: 'unknown', message: 'An error occurred' };
    }
  } else if (error.request) {
    // Network error
    return { type: 'network', message: 'Network connection error' };
  } else {
    // Other error
    return { type: 'client', message: error.message };
  }
};

// Usage in components
const [error, setError] = useState(null);
const [loading, setLoading] = useState(false);

const fetchData = async () => {
  setLoading(true);
  setError(null);
  
  try {
    const data = await apiCall();
    setData(data);
  } catch (err) {
    const errorInfo = handleApiError(err);
    setError(errorInfo);
  } finally {
    setLoading(false);
  }
};
```

### 2. Loading States
```javascript
// Loading state components
const LoadingSpinner = ({ size = 'medium' }) => (
  <div className={`spinner ${size}`}>
    <div className="spinner-circle" />
  </div>
);

const SkeletonCard = () => (
  <div className="skeleton-card">
    <div className="skeleton-header" />
    <div className="skeleton-content" />
    <div className="skeleton-footer" />
  </div>
);

// Usage patterns
const DataComponent = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  if (loading) return <SkeletonCard />;
  if (error) return <ErrorMessage error={error} onRetry={fetchData} />;
  if (!data) return <EmptyState />;
  
  return <DataDisplay data={data} />;
};
```

---

## Real-time Updates

### 1. Test Timer Updates
```javascript
// Timer hook for test interface
const useTestTimer = (initialTime, onTimeUp) => {
  const [timeRemaining, setTimeRemaining] = useState(initialTime);
  const [isRunning, setIsRunning] = useState(false);

  useEffect(() => {
    let interval;
    
    if (isRunning && timeRemaining > 0) {
      interval = setInterval(() => {
        setTimeRemaining(prev => {
          if (prev <= 1) {
            setIsRunning(false);
            onTimeUp();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }

    return () => clearInterval(interval);
  }, [isRunning, timeRemaining, onTimeUp]);

  return { timeRemaining, isRunning, setIsRunning };
};
```

### 2. Auto-save Response
```javascript
// Auto-save hook for test responses
const useAutoSave = (data, saveFunction, delay = 5000) => {
  const [isSaving, setIsSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState(null);

  useEffect(() => {
    const timeoutId = setTimeout(async () => {
      if (data && Object.keys(data).length > 0) {
        setIsSaving(true);
        try {
          await saveFunction(data);
          setLastSaved(new Date());
        } catch (error) {
          console.error('Auto-save failed:', error);
        } finally {
          setIsSaving(false);
        }
      }
    }, delay);

    return () => clearTimeout(timeoutId);
  }, [data, saveFunction, delay]);

  return { isSaving, lastSaved };
};
```

---

## Data Visualization Guidelines

### 1. Chart Configuration
```javascript
// Chart.js configurations for different chart types

// Performance trends line chart
const performanceTrendsConfig = {
  type: 'line',
  options: {
    responsive: true,
    interaction: { intersect: false },
    scales: {
      x: { 
        type: 'time',
        time: { unit: 'day' }
      },
      y: {
        beginAtZero: true,
        max: 100,
        title: { display: true, text: 'Score %' }
      }
    },
    plugins: {
      legend: { position: 'top' },
      tooltip: {
        callbacks: {
          label: (context) => `Score: ${context.parsed.y}%`
        }
      }
    }
  }
};

// Subject mastery radar chart
const subjectMasteryConfig = {
  type: 'radar',
  options: {
    responsive: true,
    scales: {
      r: {
        beginAtZero: true,
        max: 100,
        pointLabels: { font: { size: 14 } }
      }
    }
  }
};
```

### 2. Color Schemes
```javascript
// Consistent color palette
const colors = {
  primary: '#3B82F6',      // Blue
  success: '#10B981',       // Green
  warning: '#F59E0B',       // Yellow
  danger: '#EF4444',        // Red
  info: '#6366F1',          // Indigo
  neutral: '#6B7280',       // Gray
  
  // Performance levels
  beginner: '#EF4444',      // Red
  intermediate: '#F59E0B',   // Yellow
  advanced: '#10B981',       // Green
  expert: '#3B82F6',        // Blue
  
  // Subjects
  math: '#8B5CF6',          // Purple
  ebrw: '#06B6D4'           // Cyan
};
```

---

## State Management Recommendations

### 1. Context Providers
```javascript
// Auth context
const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('access_token'));
  
  const login = async (credentials) => {
    const response = await loginAPI(credentials);
    setToken(response.access_token);
    localStorage.setItem('access_token', response.access_token);
    const userData = await getCurrentUser();
    setUser(userData);
  };
  
  const logout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('access_token');
  };
  
  return (
    <AuthContext.Provider value={{ user, token, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

// Test context
const TestContext = createContext();

export const TestProvider = ({ children }) => {
  const [currentTest, setCurrentTest] = useState(null);
  const [testSession, setTestSession] = useState(null);
  const [responses, setResponses] = useState({});
  
  return (
    <TestContext.Provider value={{ 
      currentTest, 
      setCurrentTest,
      testSession,
      setTestSession,
      responses,
      setResponses
    }}>
      {children}
    </TestContext.Provider>
  );
};
```

### 2. Custom Hooks
```javascript
// Custom hooks for common operations
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};

export const useTest = () => {
  const context = useContext(TestContext);
  if (!context) {
    throw new Error('useTest must be used within TestProvider');
  }
  return context;
};

export const useApi = (apiFunction, dependencies = []) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await apiFunction();
      setData(result);
    } catch (err) {
      setError(handleApiError(err));
    } finally {
      setLoading(false);
    }
  };
  
  useEffect(() => {
    fetchData();
  }, dependencies);
  
  return { data, loading, error, refetch: fetchData };
};
```

This comprehensive frontend API documentation provides all the necessary information for building a complete SAT prep system interface, including authentication, test management, analytics dashboards, and recommended UI patterns.