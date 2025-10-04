# API Testing Documentation for Qoollege Backend System

## Overview
This document provides comprehensive testing guidelines for the Qoollege Backend System's REST API endpoints, including unit tests, integration tests, and test scenarios covering different code flows and complexity levels. The system includes test preparation, university recommendations, essay generation, counselor workflow, and payment processing features.

## Table of Contents
1. [Test Environment Setup](#test-environment-setup)
2. [Authentication Testing](#authentication-testing)
3. [Core Test System API Testing](#core-test-system-api-testing)
4. [Analytics & Scoring API Testing](#analytics--scoring-api-testing)
5. [User Management Testing](#user-management-testing)
6. [University & Recommendations Testing](#university--recommendations-testing)
7. [Essay Generation System Testing](#essay-generation-system-testing)
8. [Counselor Workflow System Testing](#counselor-workflow-system-testing)
9. [Payment & Subscription Testing](#payment--subscription-testing)
10. [Pricing Rules Management Testing](#pricing-rules-management-testing)
11. [Parent-Student Invitation System Testing](#parent-student-invitation-system-testing)
12. [University Dashboard Analytics Testing](#university-dashboard-analytics-testing)
13. [Integration Test Scenarios](#integration-test-scenarios)
14. [Performance & Load Testing](#performance--load-testing)
15. [Error Handling & Edge Cases](#error-handling--edge-cases)
16. [Database Testing Considerations](#database-testing-considerations)

---

## Test Environment Setup

### Prerequisites
- Python 3.11+ with pytest
- PostgreSQL test database
- Docker for isolated testing
- JWT tokens for authentication

### Test Configuration
```python
# conftest.py
import pytest
from sqlmodel import Session, create_engine
from app.core.config import settings
from app.api.deps import get_db

@pytest.fixture
def test_db():
    engine = create_engine(settings.SQLALCHEMY_DATABASE_URI)
    with Session(engine) as session:
        yield session
        session.rollback()

@pytest.fixture
def test_client():
    from fastapi.testclient import TestClient
    from app.main import app
    return TestClient(app)

@pytest.fixture
def authenticated_user_token():
    # Create test user and return JWT token
    return "test_jwt_token_here"
```

---

## Authentication Testing

### Unit Tests
```python
class TestAuthentication:
    def test_login_access_token_success(self, test_client):
        """Test successful login with valid credentials"""
        response = test_client.post("/login/access-token", 
            data={"username": "test@example.com", "password": "testpass"})
        assert response.status_code == 200
        assert "access_token" in response.json()
    
    def test_login_invalid_credentials(self, test_client):
        """Test login failure with invalid credentials"""
        response = test_client.post("/login/access-token",
            data={"username": "invalid@test.com", "password": "wrong"})
        assert response.status_code == 400
    
    def test_google_oauth_login(self, test_client):
        """Test Google OAuth login flow"""
        response = test_client.post("/login/google",
            json={"id_token": "valid_google_token"})
        assert response.status_code in [200, 201]
    
    def test_token_validation(self, test_client, authenticated_user_token):
        """Test JWT token validation"""
        headers = {"Authorization": f"Bearer {authenticated_user_token}"}
        response = test_client.post("/login/test-token", headers=headers)
        assert response.status_code == 200
```

### Integration Tests
```python
class TestAuthenticationIntegration:
    def test_full_signup_login_flow(self, test_client, test_db):
        """Test complete user registration and login process"""
        # 1. Sign up new user
        signup_data = {
            "email": "newuser@test.com",
            "password": "securepass123",
            "full_name": "Test User"
        }
        signup_response = test_client.post("/signup", json=signup_data)
        assert signup_response.status_code == 200
        
        # 2. Login with new credentials
        login_response = test_client.post("/login/access-token",
            data={"username": "newuser@test.com", "password": "securepass123"})
        assert login_response.status_code == 200
        token = login_response.json()["access_token"]
        
        # 3. Access protected endpoint
        headers = {"Authorization": f"Bearer {token}"}
        profile_response = test_client.get("/users/me", headers=headers)
        assert profile_response.status_code == 200
```

---

## Core Test System API Testing

### Test Management APIs

#### Unit Tests
```python
class TestTestManagement:
    def test_create_test_success(self, test_client, authenticated_user_token):
        """Test successful test creation"""
        headers = {"Authorization": f"Bearer {authenticated_user_token}"}
        test_data = {
            "name": "SAT Practice Test 1",
            "config": {
                "subjects": ["math", "ebrw"],
                "number_of_questions": 20,
                "total_duration": 3600
            },
            "test_type": "sat",
            "visibility": "public"
        }
        response = test_client.post("/tests/", json=test_data, headers=headers)
        assert response.status_code == 200
        assert response.json()["name"] == "SAT Practice Test 1"
    
    def test_get_my_tests(self, test_client, authenticated_user_token):
        """Test retrieving user's tests"""
        headers = {"Authorization": f"Bearer {authenticated_user_token}"}
        response = test_client.get("/tests/my-tests", headers=headers)
        assert response.status_code == 200
        assert "tests" in response.json()
    
    def test_delete_test_authorization(self, test_client, authenticated_user_token):
        """Test test deletion requires proper authorization"""
        headers = {"Authorization": f"Bearer {authenticated_user_token}"}
        # Try to delete test not owned by user
        response = test_client.delete("/tests/non-existent-id", headers=headers)
        assert response.status_code in [403, 404]
```

### Test Session Management APIs

#### Unit Tests
```python
class TestSessionManagement:
    def test_start_test_session(self, test_client, authenticated_user_token, test_id):
        """Test starting a new test session"""
        headers = {"Authorization": f"Bearer {authenticated_user_token}"}
        response = test_client.get(f"/tests/{test_id}/session", headers=headers)
        assert response.status_code == 200
        session_data = response.json()
        assert session_data["status"] in ["not_started", "in_progress"]
        assert "question_ids" in session_data
    
    def test_get_question_content(self, test_client, authenticated_user_token, test_id, question_id):
        """Test retrieving individual question content"""
        headers = {"Authorization": f"Bearer {authenticated_user_token}"}
        response = test_client.get(f"/tests/{test_id}/questions/{question_id}", headers=headers)
        assert response.status_code == 200
        question_data = response.json()
        assert "content" in question_data
        assert "question_number" in question_data
    
    def test_save_response_valid(self, test_client, authenticated_user_token, test_id, question_id):
        """Test saving valid question response"""
        headers = {"Authorization": f"Bearer {authenticated_user_token}"}
        response_data = {
            "questionVisualType": "MCQ",
            "selectedOptions": [1],
            "confidenceLevel": "high",
            "timeSpent": 90
        }
        response = test_client.post(f"/tests/{test_id}/questions/{question_id}/response",
                                   json=response_data, headers=headers)
        assert response.status_code == 200
    
    def test_submit_test_completion(self, test_client, authenticated_user_token, test_id):
        """Test test submission and evaluation"""
        headers = {"Authorization": f"Bearer {authenticated_user_token}"}
        response = test_client.post(f"/tests/{test_id}/submit", headers=headers)
        assert response.status_code == 200
        result = response.json()
        assert "final_score" in result
        assert "evaluation_summary" in result
```

#### Integration Tests
```python
class TestCompleteTestFlow:
    def test_full_test_taking_workflow(self, test_client, authenticated_user_token):
        """Test complete end-to-end test taking process"""
        headers = {"Authorization": f"Bearer {authenticated_user_token}"}
        
        # 1. Create a new test
        test_data = {"name": "Integration Test", "config": {"subjects": ["math"], "number_of_questions": 5}}
        create_response = test_client.post("/tests/", json=test_data, headers=headers)
        test_id = create_response.json()["id"]
        
        # 2. Start test session
        session_response = test_client.get(f"/tests/{test_id}/session", headers=headers)
        assert session_response.status_code == 200
        question_ids = session_response.json()["question_ids"]
        
        # 3. Answer each question
        for i, question_id in enumerate(question_ids):
            question_response = test_client.get(f"/tests/{test_id}/questions/{question_id}", headers=headers)
            assert question_response.status_code == 200
            
            # Save response
            response_data = {
                "questionVisualType": "MCQ",
                "selectedOptions": [1],
                "confidenceLevel": "medium",
                "timeSpent": 60 + i * 10
            }
            save_response = test_client.post(f"/tests/{test_id}/questions/{question_id}/response",
                                           json=response_data, headers=headers)
            assert save_response.status_code == 200
        
        # 4. Submit test
        submit_response = test_client.post(f"/tests/{test_id}/submit", headers=headers)
        assert submit_response.status_code == 200
        
        # 5. Verify final results
        final_result = submit_response.json()
        assert final_result["status"] == "completed"
        assert isinstance(final_result["final_score"], int)
        assert final_result["final_score"] >= 0
```

---

## Analytics & Scoring API Testing

### Test Statistics APIs

#### Unit Tests
```python
class TestStatistics:
    def test_overview_stats(self, test_client, authenticated_user_token):
        """Test test statistics overview"""
        headers = {"Authorization": f"Bearer {authenticated_user_token}"}
        response = test_client.get("/test-stats/overview", headers=headers)
        assert response.status_code == 200
        stats = response.json()
        required_fields = ["total_tests_taken", "average_score", "completion_rate"]
        assert all(field in stats for field in required_fields)
    
    def test_performance_trends_with_period(self, test_client, authenticated_user_token):
        """Test performance trends with different time periods"""
        headers = {"Authorization": f"Bearer {authenticated_user_token}"}
        for period in ["30d", "90d", "180d"]:
            response = test_client.get(f"/test-stats/performance-trends?period={period}", headers=headers)
            assert response.status_code == 200
            trends = response.json()
            assert "trend_data" in trends
    
    def test_subject_mastery_analysis(self, test_client, authenticated_user_token):
        """Test subject mastery calculations"""
        headers = {"Authorization": f"Bearer {authenticated_user_token}"}
        response = test_client.get("/test-stats/subject-mastery", headers=headers)
        assert response.status_code == 200
        mastery = response.json()
        assert "subjects" in mastery
        for subject_data in mastery["subjects"]:
            assert "accuracy_percentage" in subject_data
            assert 0 <= subject_data["accuracy_percentage"] <= 100
```

### Test Scoring APIs

#### Unit Tests
```python
class TestScoring:
    def test_score_comparisons(self, test_client, authenticated_user_token):
        """Test score comparison functionality"""
        headers = {"Authorization": f"Bearer {authenticated_user_token}"}
        response = test_client.get("/test-scoring/score-comparisons", headers=headers)
        assert response.status_code == 200
        comparisons = response.json()
        assert "comparisons" in comparisons
        assert "overall_trend" in comparisons
    
    def test_mastery_levels_calculation(self, test_client, authenticated_user_token):
        """Test mastery level assessments"""
        headers = {"Authorization": f"Bearer {authenticated_user_token}"}
        response = test_client.get("/test-scoring/mastery-levels", headers=headers)
        assert response.status_code == 200
        mastery = response.json()
        assert "current_levels" in mastery
        assert "overall_level" in mastery
        valid_levels = ["beginner", "intermediate", "advanced", "expert"]
        assert mastery["overall_level"] in valid_levels
    
    def test_improvement_rate_tracking(self, test_client, authenticated_user_token):
        """Test improvement rate calculations"""
        headers = {"Authorization": f"Bearer {authenticated_user_token}"}
        for period in ["30d", "60d", "90d", "180d"]:
            response = test_client.get(f"/test-scoring/improvement-rate?period={period}", headers=headers)
            assert response.status_code == 200
            improvement = response.json()
            assert "current_rate" in improvement
            assert "learning_velocity" in improvement
```

### Test Analytics APIs

#### Unit Tests
```python
class TestAnalytics:
    def test_time_efficiency_metrics(self, test_client, authenticated_user_token):
        """Test time efficiency analysis"""
        headers = {"Authorization": f"Bearer {authenticated_user_token}"}
        response = test_client.get("/test-analytics/time-efficiency", headers=headers)
        assert response.status_code == 200
        efficiency = response.json()
        assert "overall_efficiency" in efficiency
        assert "subject_breakdown" in efficiency
    
    def test_weakness_analysis(self, test_client, authenticated_user_token):
        """Test weakness identification"""
        headers = {"Authorization": f"Bearer {authenticated_user_token}"}
        response = test_client.get("/test-analytics/weakness-analysis?threshold=70", headers=headers)
        assert response.status_code == 200
        analysis = response.json()
        assert "weakness_areas" in analysis
        assert "study_plan_suggestions" in analysis
    
    def test_progress_tracking(self, test_client, authenticated_user_token):
        """Test progress tracking across attempts"""
        headers = {"Authorization": f"Bearer {authenticated_user_token}"}
        response = test_client.get("/test-analytics/progress-tracking", headers=headers)
        assert response.status_code == 200
        progress = response.json()
        assert "progress_data" in progress
        assert "improvement_velocity" in progress
```

---

## User Management Testing

### User Profile APIs

#### Unit Tests
```python
class TestUserManagement:
    def test_get_user_profile(self, test_client, authenticated_user_token):
        """Test user profile retrieval"""
        headers = {"Authorization": f"Bearer {authenticated_user_token}"}
        response = test_client.get("/users/me", headers=headers)
        assert response.status_code == 200
        user = response.json()
        assert "email" in user
        assert "full_name" in user
    
    def test_update_user_profile(self, test_client, authenticated_user_token):
        """Test user profile updates"""
        headers = {"Authorization": f"Bearer {authenticated_user_token}"}
        update_data = {"full_name": "Updated Name"}
        response = test_client.patch("/users/me", json=update_data, headers=headers)
        assert response.status_code == 200
        updated_user = response.json()
        assert updated_user["full_name"] == "Updated Name"
    
    def test_change_password(self, test_client, authenticated_user_token):
        """Test password change functionality"""
        headers = {"Authorization": f"Bearer {authenticated_user_token}"}
        password_data = {
            "current_password": "oldpass",
            "new_password": "newpass123"
        }
        response = test_client.patch("/users/me/password", json=password_data, headers=headers)
        assert response.status_code == 200
```

### User Interest Management

#### Unit Tests
```python
class TestUserInterests:
    def test_select_interests(self, test_client, authenticated_user_token):
        """Test interest selection"""
        headers = {"Authorization": f"Bearer {authenticated_user_token}"}
        interests = ["computer_science", "engineering", "medicine"]
        response = test_client.post("/user-interests/select",
                                   json={"interest_ids": interests}, headers=headers)
        assert response.status_code == 200
    
    def test_get_user_interests(self, test_client, authenticated_user_token):
        """Test retrieving user interests"""
        headers = {"Authorization": f"Bearer {authenticated_user_token}"}
        response = test_client.get("/user-interests/me", headers=headers)
        assert response.status_code == 200
        assert isinstance(response.json(), list)
```

---

## Essay Generation System Testing

### PIQ Essay Generation APIs

#### Unit Tests
```python
class TestEssayGeneration:
    def test_generate_piq_questions(self, test_client, authenticated_user_token):
        """Test PIQ question generation"""
        headers = {"Authorization": f"Bearer {authenticated_user_token}"}
        request_data = {
            "university_id": "uuid-here",
            "program_id": "uuid-here"
        }
        response = test_client.post("/essay-genie/piq", json=request_data, headers=headers)
        assert response.status_code == 200
        assert "questions" in response.json()
    
    def test_add_custom_piq(self, test_client, authenticated_user_token):
        """Test adding custom PIQ question"""
        headers = {"Authorization": f"Bearer {authenticated_user_token}"}
        piq_data = {
            "question": "Describe a challenge you overcame",
            "university_id": "uuid-here",
            "word_limit": 350
        }
        response = test_client.post("/essay-genie/add_piq", json=piq_data, headers=headers)
        assert response.status_code == 200
    
    def test_generate_user_context_questions(self, test_client, authenticated_user_token):
        """Test UCQ generation for personalization"""
        headers = {"Authorization": f"Bearer {authenticated_user_token}"}
        response = test_client.post("/essay-genie/generate_ucq", 
                                   json={"piq_submission_id": "uuid-here"}, headers=headers)
        assert response.status_code == 200
        assert "context_questions" in response.json()
    
    def test_generate_essay_drafts(self, test_client, authenticated_user_token):
        """Test essay draft generation with AI"""
        headers = {"Authorization": f"Bearer {authenticated_user_token}"}
        submission_data = {
            "piq_submission_id": "uuid-here",
            "answers": [
                {"question_id": "q1", "answer": "My response to context question 1"},
                {"question_id": "q2", "answer": "My response to context question 2"}
            ]
        }
        response = test_client.post("/essay-genie/submit_answers_and_generate_drafts",
                                   json=submission_data, headers=headers)
        assert response.status_code == 200
        assert "draft_id" in response.json()
```

---

## Counselor Workflow System Testing

### Counselor-Student Management

#### Unit Tests
```python
class TestCounselorWorkflow:
    def test_create_counselor_student_assignment(self, test_client, counselor_token):
        """Test assigning student to counselor"""
        headers = {"Authorization": f"Bearer {counselor_token}"}
        assignment_data = {
            "student_id": "student-uuid",
            "counselor_id": "counselor-uuid"
        }
        response = test_client.post("/counselor-students/", json=assignment_data, headers=headers)
        assert response.status_code == 200
    
    def test_get_assigned_students(self, test_client, counselor_token):
        """Test retrieving counselor's assigned students"""
        headers = {"Authorization": f"Bearer {counselor_token}"}
        response = test_client.get("/counselor-students/assigned-students", headers=headers)
        assert response.status_code == 200
        assert isinstance(response.json(), list)
```

### Task Management

#### Unit Tests
```python
class TestTaskManagement:
    def test_create_task_category(self, test_client, admin_token):
        """Test creating task category"""
        headers = {"Authorization": f"Bearer {admin_token}"}
        category_data = {
            "name": "College Applications",
            "description": "Tasks related to college application process"
        }
        response = test_client.post("/task-categories/", json=category_data, headers=headers)
        assert response.status_code == 200
    
    def test_create_task_type(self, test_client, admin_token):
        """Test creating task type within category"""
        headers = {"Authorization": f"Bearer {admin_token}"}
        task_type_data = {
            "category_id": "category-uuid",
            "name": "Essay Review",
            "description": "Review and provide feedback on application essays"
        }
        response = test_client.post("/task-types/", json=task_type_data, headers=headers)
        assert response.status_code == 200
    
    def test_create_task(self, test_client, counselor_token):
        """Test creating a task for student"""
        headers = {"Authorization": f"Bearer {counselor_token}"}
        task_data = {
            "title": "Review Common App Essay",
            "description": "Please review the student's Common App essay draft",
            "type_id": "task-type-uuid",
            "assigned_to": "student-uuid",
            "university_id": "university-uuid",
            "status": "TODO"
        }
        response = test_client.post("/tasks/", json=task_data, headers=headers)
        assert response.status_code == 200
    
    def test_add_comment_to_task(self, test_client, authenticated_user_token):
        """Test adding comment to task"""
        headers = {"Authorization": f"Bearer {authenticated_user_token}"}
        comment_data = {
            "task_id": "task-uuid",
            "content": "I've completed the first draft. Please review."
        }
        response = test_client.post("/comments/", json=comment_data, headers=headers)
        assert response.status_code == 200
```

---

## Payment & Subscription Testing

### Stripe Integration

#### Unit Tests
```python
class TestPaymentSystem:
    def test_get_subscription_status(self, test_client, authenticated_user_token):
        """Test retrieving user's subscription status"""
        headers = {"Authorization": f"Bearer {authenticated_user_token}"}
        response = test_client.get("/subscription/me", headers=headers)
        assert response.status_code == 200
        subscription = response.json()
        assert "subscription_status" in subscription
        assert "current_period_end" in subscription
        assert "payment_history" in subscription
    
    def test_stripe_webhook_handling(self, test_client):
        """Test Stripe webhook event processing"""
        stripe_signature = "test_signature"
        webhook_data = {
            "type": "customer.subscription.updated",
            "data": {
                "object": {
                    "id": "sub_test123",
                    "customer": "cus_test123",
                    "status": "active"
                }
            }
        }
        headers = {"Stripe-Signature": stripe_signature}
        response = test_client.post("/subscription/webhook", 
                                   json=webhook_data, headers=headers)
        assert response.status_code == 200
```

#### Integration Tests
```python
class TestPaymentFlow:
    def test_complete_subscription_flow(self, test_client, authenticated_user_token):
        """Test complete subscription purchase flow"""
        headers = {"Authorization": f"Bearer {authenticated_user_token}"}
        
        # 1. Check current subscription status
        status_response = test_client.get("/subscription/me", headers=headers)
        assert status_response.json()["subscription_status"] == "inactive"
        
        # 2. Simulate Stripe subscription creation webhook
        webhook_data = {
            "type": "customer.subscription.created",
            "data": {"object": {"customer": "cus_test", "status": "active"}}
        }
        test_client.post("/subscription/webhook", json=webhook_data)
        
        # 3. Verify subscription is now active
        updated_status = test_client.get("/subscription/me", headers=headers)
        assert updated_status.json()["subscription_status"] == "active"
```

---

## Pricing Rules Management Testing

### Pricing Configuration

#### Unit Tests
```python
class TestPricingRules:
    def test_create_default_pricing_rules(self, test_client, admin_token):
        """Test setting default pricing rules"""
        headers = {"Authorization": f"Bearer {admin_token}"}
        pricing_data = {
            "designation": "BACHELORS",
            "cost_per_credit_in_state": 500.00,
            "cost_per_credit_out_of_state": 1200.00
        }
        response = test_client.post("/pricing-rules/default", json=pricing_data, headers=headers)
        assert response.status_code == 200
    
    def test_create_university_pricing_override(self, test_client, admin_token):
        """Test creating university-specific pricing override"""
        headers = {"Authorization": f"Bearer {admin_token}"}
        override_data = {
            "university_id": "university-uuid",
            "designation": "MASTERS",
            "cost_per_credit_in_state": 800.00,
            "cost_per_credit_out_of_state": 1500.00
        }
        response = test_client.post("/pricing-rules/overrides", json=override_data, headers=headers)
        assert response.status_code == 200
    
    def test_get_effective_pricing(self, test_client):
        """Test retrieving effective pricing with overrides"""
        response = test_client.get("/pricing-rules/effective?university_id=uuid&designation=BACHELORS")
        assert response.status_code == 200
        pricing = response.json()
        assert "in_state" in pricing
        assert "out_of_state" in pricing
```

---

## Parent-Student Invitation System Testing

### Invitation Management

#### Unit Tests
```python
class TestParentStudentInvitations:
    def test_send_invitation(self, test_client, student_token):
        """Test sending parent invitation"""
        headers = {"Authorization": f"Bearer {student_token}"}
        invitation_data = {
            "recipient_email": "parent@example.com",
            "recipient_first_name": "John",
            "recipient_last_name": "Doe",
            "relationship_type": "parent"
        }
        response = test_client.post("/parent-student/invitations/send", 
                                   json=invitation_data, headers=headers)
        assert response.status_code == 200
        assert "invitation_code" in response.json()
    
    def test_accept_invitation(self, test_client, parent_token):
        """Test accepting student invitation"""
        headers = {"Authorization": f"Bearer {parent_token}"}
        acceptance_data = {"invitation_code": "ABC123"}
        response = test_client.post("/parent-student/invitations/accept",
                                   json=acceptance_data, headers=headers)
        assert response.status_code == 200
    
    def test_get_relationships(self, test_client, authenticated_user_token):
        """Test retrieving parent-student relationships"""
        headers = {"Authorization": f"Bearer {authenticated_user_token}"}
        response = test_client.get("/parent-student/relationships", headers=headers)
        assert response.status_code == 200
        relationships = response.json()
        assert isinstance(relationships, list)
```

---

## University Dashboard Analytics Testing

### Dashboard Metrics

#### Unit Tests
```python
class TestUniversityDashboard:
    def test_dashboard_summary(self, test_client, admin_token):
        """Test dashboard summary statistics"""
        headers = {"Authorization": f"Bearer {admin_token}"}
        response = test_client.get("/uni-dashboard/summary", headers=headers)
        assert response.status_code == 200
        summary = response.json()
        assert "total_universities" in summary
        assert "published_count" in summary
        assert "draft_count" in summary
    
    def test_assignment_heatmap(self, test_client, admin_token):
        """Test assignment heatmap data"""
        headers = {"Authorization": f"Bearer {admin_token}"}
        response = test_client.get("/uni-dashboard/assignment-heatmap", headers=headers)
        assert response.status_code == 200
        assert "heatmap_data" in response.json()
    
    def test_state_level_breakdown(self, test_client, admin_token):
        """Test state-level statistics"""
        headers = {"Authorization": f"Bearer {admin_token}"}
        response = test_client.get("/uni-dashboard/state-level-breakdown", headers=headers)
        assert response.status_code == 200
        breakdown = response.json()
        assert "states" in breakdown
        for state_data in breakdown["states"]:
            assert "state_code" in state_data
            assert "university_count" in state_data
    
    def test_daily_metrics(self, test_client, admin_token):
        """Test daily activity metrics"""
        headers = {"Authorization": f"Bearer {admin_token}"}
        params = {"days": 30}
        response = test_client.get("/uni-dashboard/daily-run-rate", 
                                  params=params, headers=headers)
        assert response.status_code == 200
        metrics = response.json()
        assert "daily_data" in metrics
        assert len(metrics["daily_data"]) <= 30
```

---

## Error Handling & Edge Cases

### Authentication Error Cases
```python
class TestAuthenticationErrors:
    def test_missing_authorization_header(self, test_client):
        """Test requests without authorization header"""
        response = test_client.get("/users/me")
        assert response.status_code == 401
    
    def test_invalid_jwt_token(self, test_client):
        """Test requests with invalid JWT token"""
        headers = {"Authorization": "Bearer invalid_token"}
        response = test_client.get("/users/me", headers=headers)
        assert response.status_code == 401
    
    def test_expired_jwt_token(self, test_client):
        """Test requests with expired JWT token"""
        expired_token = "expired_jwt_token_here"
        headers = {"Authorization": f"Bearer {expired_token}"}
        response = test_client.get("/users/me", headers=headers)
        assert response.status_code == 401
```

### Test System Edge Cases
```python
class TestSystemEdgeCases:
    def test_access_nonexistent_test(self, test_client, authenticated_user_token):
        """Test accessing non-existent test"""
        headers = {"Authorization": f"Bearer {authenticated_user_token}"}
        response = test_client.get("/tests/nonexistent-id", headers=headers)
        assert response.status_code == 404
    
    def test_submit_test_twice(self, test_client, authenticated_user_token, completed_test_id):
        """Test attempting to submit already completed test"""
        headers = {"Authorization": f"Bearer {authenticated_user_token}"}
        response = test_client.post(f"/tests/{completed_test_id}/submit", headers=headers)
        assert response.status_code == 400
    
    def test_invalid_response_type(self, test_client, authenticated_user_token, test_id, question_id):
        """Test saving response with invalid type"""
        headers = {"Authorization": f"Bearer {authenticated_user_token}"}
        invalid_response = {
            "questionVisualType": "INVALID_TYPE",
            "selectedOptions": [1]
        }
        response = test_client.post(f"/tests/{test_id}/questions/{question_id}/response",
                                   json=invalid_response, headers=headers)
        assert response.status_code == 422
    
    def test_answer_question_after_test_submission(self, test_client, authenticated_user_token, completed_test_id, question_id):
        """Test attempting to answer question after test submission"""
        headers = {"Authorization": f"Bearer {authenticated_user_token}"}
        response_data = {"questionVisualType": "MCQ", "selectedOptions": [1]}
        response = test_client.post(f"/tests/{completed_test_id}/questions/{question_id}/response",
                                   json=response_data, headers=headers)
        assert response.status_code == 400
```

---

## Performance & Load Testing

### Performance Test Cases
```python
class TestPerformance:
    def test_concurrent_test_sessions(self, test_client):
        """Test multiple concurrent test sessions"""
        import concurrent.futures
        import threading
        
        def start_session(token, test_id):
            headers = {"Authorization": f"Bearer {token}"}
            return test_client.get(f"/tests/{test_id}/session", headers=headers)
        
        # Simulate 10 concurrent users
        with concurrent.futures.ThreadPoolExecutor(max_workers=10) as executor:
            futures = [executor.submit(start_session, f"token_{i}", "test_id")
                      for i in range(10)]
            results = [future.result() for future in futures]
        
        # All requests should succeed
        assert all(result.status_code == 200 for result in results)
    
    def test_large_response_payload(self, test_client, authenticated_user_token):
        """Test handling of large response payloads"""
        headers = {"Authorization": f"Bearer {authenticated_user_token}"}
        # Test analytics endpoint that might return large datasets
        response = test_client.get("/test-data/time-series?period=1y&granularity=daily", headers=headers)
        assert response.status_code == 200
        # Verify response size is manageable
        assert len(response.content) < 5 * 1024 * 1024  # Less than 5MB
```

---

## Database Testing Considerations

### Database State Management
```python
class TestDatabaseState:
    def test_transaction_rollback_on_error(self, test_client, test_db):
        """Test database rollback on API errors"""
        # Create scenario that should cause rollback
        # Verify database state remains consistent
        pass
    
    def test_concurrent_response_saving(self, test_client):
        """Test concurrent response saving doesn't create conflicts"""
        # Test multiple responses being saved simultaneously
        # Verify no race conditions or data corruption
        pass
    
    def test_test_generation_idempotency(self, test_client, authenticated_user_token):
        """Test that test question generation is idempotent"""
        headers = {"Authorization": f"Bearer {authenticated_user_token}"}
        
        # Call session endpoint multiple times
        response1 = test_client.get(f"/tests/{test_id}/session", headers=headers)
        response2 = test_client.get(f"/tests/{test_id}/session", headers=headers)
        
        # Should return same question set
        assert response1.json()["question_ids"] == response2.json()["question_ids"]
```

---

## Integration Test Scenarios

### Complete User Journey Tests
```python
class TestUserJourneys:
    def test_new_user_onboarding_to_first_test(self, test_client):
        """Test complete new user journey"""
        # 1. Sign up
        # 2. Select interests
        # 3. Take first test
        # 4. View results and analytics
        # 5. Get recommendations
        pass
    
    def test_returning_user_progress_tracking(self, test_client):
        """Test returning user experience"""
        # 1. Login
        # 2. View progress dashboard
        # 3. Take another test
        # 4. Compare with previous attempts
        # 5. View improvement analytics
        pass
```

---

## Test Data Management

### Fixtures and Test Data
```python
# fixtures.py
@pytest.fixture
def sample_user():
    return {
        "email": "test@example.com",
        "full_name": "Test User",
        "password": "testpass123"
    }

@pytest.fixture
def sample_test():
    return {
        "name": "Sample SAT Test",
        "config": {
            "subjects": ["math", "ebrw"],
            "number_of_questions": 10,
            "total_duration": 1800
        },
        "test_type": "sat",
        "visibility": "public"
    }

@pytest.fixture
def sample_questions():
    return [
        {
            "content": {"question": "What is 2+2?", "options": ["3", "4", "5", "6"]},
            "correct_answer": {"selected_options": [1]},
            "subject": "math",
            "difficulty": "easy",
            "visual_type": "MCQ"
        }
    ]
```

---

## Running the Tests

### Test Execution Commands
```bash
# Run all tests
pytest

# Run specific test categories
pytest -m "unit"
pytest -m "integration"
pytest -m "performance"

# Run tests with coverage
pytest --cov=app --cov-report=html

# Run tests in parallel
pytest -n 4

# Run specific test file
pytest tests/test_authentication.py

# Run with verbose output
pytest -v

# Run tests matching pattern
pytest -k "test_authentication"
```

### Test Configuration
```ini
# pytest.ini
[tool:pytest]
testpaths = tests
python_files = test_*.py
python_classes = Test*
python_functions = test_*
markers =
    unit: Unit tests
    integration: Integration tests
    performance: Performance tests
    slow: Slow running tests
addopts = 
    --strict-markers
    --disable-warnings
    --tb=short
```

---

## Continuous Integration

### GitHub Actions Workflow
```yaml
# .github/workflows/test.yml
name: API Tests
on: [push, pull_request]
jobs:
  test:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:13
        env:
          POSTGRES_PASSWORD: testpass
        options: >-
          --health-cmd pg_isready
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5
    steps:
      - uses: actions/checkout@v2
      - name: Set up Python
        uses: actions/setup-python@v2
        with:
          python-version: '3.11'
      - name: Install dependencies
        run: |
          pip install -r requirements.txt
          pip install pytest pytest-cov pytest-asyncio
      - name: Run tests
        run: pytest --cov=app --cov-report=xml
      - name: Upload coverage
        uses: codecov/codecov-action@v1
```

This comprehensive testing documentation covers all major aspects of API testing for the SAT prep system, including unit tests, integration tests, performance considerations, and error handling scenarios.