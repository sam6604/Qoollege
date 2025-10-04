# Test System Implementation Plan

## Overview
Implement a comprehensive test-taking system with session management, typed response handling, and result evaluation. The system will support multiple question types with different response structures and provide APIs for starting tests, saving responses, and viewing results.

## Architecture Overview
- **4-Endpoint System**: Session management, individual questions, response saving, and test submission
- **Optimized Payloads**: Separate question content from session data to reduce API response sizes
- **Typed Responses**: Different response structures for different question visual types
- **State Management**: Clear test lifecycle (not_started → in_progress → completed)

---

## Task 1: Database Schema Enhancements ✅ COMPLETED
**Description**: Update database schema to support the new test system functionality

### Subtasks:
1.1. **Add TestResponse table columns** ✅
   - `is_correct: BOOLEAN DEFAULT NULL` - NULL = not evaluated, TRUE/FALSE = evaluated result
   - `evaluation_metadata: JSONB` - Store additional evaluation data
   - `evaluated_at: TIMESTAMP` - When the response was evaluated
   - `time_spent: INTEGER` - Time spent on question in seconds

1.2. **Create database migration** ✅
   - Migration files: 
     - `b312ca5cd908_add_test_response_enhancement_columns.py` (add columns)
     - `f664caed1cfb_remove_response_type_column_from_test_.py` (remove response_type)

---

## Task 2: Response Type System ✅ COMPLETED
**Description**: Create typed response classes for different question visual types

### Subtasks:
2.1. **Define base response model** (`app/models/test_response.py`) ✅
   - `BaseQuestionResponse` class with common fields
   - Response timestamp and time tracking

2.2. **Create specific response type classes** ✅
   - `MCQResponse` - selected options, confidence level for MCQ questions
   - `ParagraphMCQResponse` - selected options, confidence level for paragraph MCQ questions

2.3. **Create union type for validation** ✅
   - `QuestionResponse` union type for API validation
   - Type discriminator based on `questionVisualType` field

2.4. **Add API request/response models** ✅
   - `SaveResponseRequest` model
   - `SaveResponseResponse` model

---

## Task 3: TestQuestion CRUD Operations ✅ COMPLETED
**Description**: Create CRUD operations for managing test-question relationships

### Subtasks:
3.1. **Create TestQuestion CRUD file** (`app/cruds/test_question.py`) ✅
   - `CRUDTestQuestion` class extending `CRUDBase`

3.2. **Implement question generation logic** ✅
   - `generate_test_questions()` - Create TestQuestion entries based on test config
   - Parse test.config for subjects and number_of_questions
   - Query Question table for available questions matching criteria
   - Randomly select questions per subject based on config

3.3. **Implement retrieval methods** ✅
   - `get_test_question_ids()` - Return ordered question IDs for a test
   - `get_by_test_id()` - Check if questions exist for a test
   - `get_single_test_question()` - Get specific question with user response

---

## Task 4: Response Validation Service ✅ COMPLETED
**Description**: Create service for validating different response types

### Subtasks:
4.1. **Create response validator service** (`app/services/response_validator.py`) ✅
   - `ResponseValidator` class with validation methods

4.2. **Implement validation logic** ✅
   - Validate response type matches question visual_type
   - Ensure required fields are present for each response type
   - Business rule validation for MCQ option bounds and selections

4.3. **Add compatibility checking** ✅
   - Check response type compatibility with question type
   - Return detailed validation errors with ValidationResult class

---

## Task 5: TestResponse CRUD Enhancements ✅ COMPLETED
**Description**: Create/enhance CRUD operations for managing test responses

### Subtasks:
5.1. **Create TestResponse CRUD file** (`app/cruds/test_response.py`) ✅
   - `CRUDTestResponse` class extending `CRUDBase`

5.2. **Implement response management methods** ✅
   - `save_response()` - Upsert response with validation
   - `get_user_response()` - Retrieve typed response for user/question
   - `get_test_responses()` - Get all responses for a test

5.3. **Implement evaluation methods** ✅
   - `evaluate_response()` - Compare response with correct answer
   - `bulk_evaluate_test()` - Evaluate all responses for a test
   - `calculate_score()` - Calculate final test score

---

## Task 6: Enhanced UserTest CRUD Operations ✅ COMPLETED
**Description**: Add session management and test completion logic to UserTest CRUD

### Subtasks:
6.1. **Add session management methods** (`app/cruds/user_test.py`) ✅
   - `initialize_test_session()` - Create/update UserTest record when test starts
   - `get_session_progress()` - Return answered question IDs and progress
   - `calculate_time_remaining()` - Based on started_at + total_duration

6.2. **Add test completion methods** ✅
   - `submit_test()` - Handle test submission and evaluation
   - `mark_test_completed()` - Update status to completed with final score
   - `get_test_summary()` - Return completed test statistics

---

## Task 7: API Endpoints Implementation
**Description**: Implement the four main API endpoints for the test system

### Subtasks:
7.1. **Session Management Endpoint** (`GET /tests/{test_id}/session`) ✅ COMPLETED
   - Check test exists and user has access
   - Generate TestQuestion entries if they don't exist
   - Create UserTest record if first time
   - Return lightweight response with question IDs and progress
   - Handle different states: not_started, in_progress, completed

7.2. **Individual Question Endpoint** (`GET /tests/{test_id}/questions/{question_id}`) ✅ COMPLETED
   - Validate question belongs to test
   - Return question content with user response if exists
   - Show correctness only if test is completed
   - Include question metadata (number, total questions)

7.3. **Save Response Endpoint** (`POST /tests/{test_id}/questions/{question_id}/response`) ✅ COMPLETED
   - Validate user access and test status
   - Validate response type matches question visual_type
   - Save/update response in TestResponse table
   - Return success confirmation

7.4. **Test Submission Endpoint** (`POST /tests/{test_id}/submit`) ✅ COMPLETED
   - Evaluate all TestResponse entries for the test
   - Calculate final score and update UserTest
   - Mark test as completed with timestamp
   - Return test results summary

---

## Task 8: Response Models and API Documentation
**Description**: Create comprehensive response models for all API endpoints

### Subtasks:
8.1. **Session endpoint models** (`app/models/test.py`) ✅ COMPLETED
   - `TestSessionResponse` - unified response for all test states
   - `TestProgressInfo` - test metadata and progress tracking
   - `TestResultsSummary` - completion statistics for finished tests

8.2. **Question endpoint models** ✅ COMPLETED
   - `SingleQuestionResponse` - question content with user response
   - `QuestionWithResponse` - combined question and response data

8.3. **Response saving models** ✅ COMPLETED
   - Request/response models for save response endpoint
   - Validation error models

8.4. **Submission models** ✅ COMPLETED
   - `TestSubmissionResponse` - results after test completion
   - `TestEvaluationSummary` - detailed scoring breakdown

---

## Future Enhancements - No Database Changes Required

### 9. Enhanced API Endpoints
9.1. **Test Statistics API**
   - **Aggregate user performance data from existing tables**
     - *Data*: `user_tests.final_score`, `user_tests.status`, `user_tests.created_at`
     - *API*: `GET /test-stats/overview` → overall completion rates, average scores
     - *UI/UX*: Dashboard summary cards with total tests, completion rate, average score
   
   - **Performance trends calculation from test_responses data**
     - *Data*: `test_responses.is_correct`, `test_responses.created_at` aggregated by date
     - *API*: `GET /test-stats/performance-trends?period=30d` → Time-series data showing accuracy improvements over time
     - *UI/UX*: Line charts showing performance trends, progress indicators
   
   - **Subject mastery analysis using existing score breakdowns**
     - *Data*: `test_responses.is_correct` joined with `questions.subject`
     - *API*: `GET /test-stats/subject-mastery` → Subject-wise accuracy percentages and question counts
     - *UI/UX*: Subject mastery meters, radar charts, strength/weakness indicators
   
   - **Historical performance comparisons from user_tests table**
     - *Data*: `user_tests.final_score`, `user_tests.finished_at` ordered chronologically
     - *API*: `GET /test-stats/performance-history?limit=10` → Score progression data with test dates and improvements
     - *UI/UX*: Comparison charts showing current vs previous test performance

9.2. **Advanced Analytics Endpoints**
   - **Time efficiency metrics from existing time_spent data**
     - *Data*: `test_responses.time_spent`, `questions.subject`, `questions.difficulty`
     - *API*: `GET /test-analytics/time-efficiency?subject=math` → Average time per question by subject, efficiency ratios, speed insights
     - *UI/UX*: Time efficiency charts, speed vs accuracy scatter plots, timing alerts
   
   - **Progress tracking across multiple test attempts**
     - *Data*: `user_tests.final_score`, `user_tests.finished_at` across multiple tests
     - *API*: `GET /test-analytics/progress-tracking?test_type=sat` → Progress curves, improvement rates, consistency metrics
     - *UI/UX*: Progress tracking graphs, milestone achievements, improvement badges
   

### 10. Enhanced Scoring Logic
   - **Performance comparisons between current vs previous attempts**
     - *Data*: `user_tests.final_score`, `user_tests.finished_at` for same user over time
     - *API*: `GET /test-scoring/score-comparisons?latest=true` → Score improvements, performance trends, best/worst comparisons
     - *UI/UX*: Before/after score cards, improvement arrows, progress celebrations


10.2. **Advanced Performance Metrics**
   - **Calculate mastery levels from response patterns**
     - *Data*: `test_responses.is_correct` patterns, `questions.difficulty` correlations
     - *API*: `GET /test-scoring/mastery-levels?subject=math` → Mastery classifications (beginner/intermediate/advanced), confidence scores
     - *UI/UX*: Skill level badges, mastery progress bars, competency indicators
   
   
   - **Improvement rate calculations over time**
     - *Data*: `user_tests.final_score` deltas between consecutive test attempts
     - *API*: `GET /test-scoring/improvement-rate?period=90d` → Learning velocity metrics, improvement trajectories, plateau detection
     - *UI/UX*: Improvement rate graphs, learning velocity indicators, trend predictions


### 11. Enhanced Response Models
11.1. **Detailed Analytics Models**
   - **Historical performance time-series models**
     - *Data*: `user_tests.finished_at` + `user_tests.final_score` time-ordered sequences
     - *API*: `GET /test-data/time-series?granularity=weekly` → Time-series arrays optimized for trending charts and analytics
     - *UI/UX*: Historical performance line charts, trend analysis, date range selectors
   
   - **Subject mastery progression models**
     - *Data*: `test_responses.is_correct` aggregated by `questions.subject` over time
     - *API*: `GET /test-data/subject-progression?subject=ebrw&period=6m` → Subject-specific progress tracking with mastery level transitions
     - *UI/UX*: Subject progress charts, mastery level progressions, skill development tracking
