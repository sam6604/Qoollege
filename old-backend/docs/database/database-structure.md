# Qoollege Backend Database Structure

## Overview
The Qoollege backend uses SQLModel (SQLAlchemy + Pydantic) with PostgreSQL as the database. The system is designed to support a comprehensive educational platform connecting students, parents, counselors, and universities.

## Database Models

### Core User System

#### User (`app/models/user.py`)
Central user entity containing authentication and profile information.
- **Fields**: id, email, first_name, last_name, google_id, date_of_birth, gender, phone_number, phone_status, about, parent_email, current_grade (9-12), state (onboarding state), preference, submitted_at
- **Authentication**: hashed_password, is_active
- **Subscription**: stripe_customer_id, stripe_subscription_id, stripe_subscription_status, current_period_end, subscription_type, one_time_purchases, total_spent
- **Relationships**: Works with most other models in the system

#### UserRole (`app/models/user_role.py`)
Defines user roles in the system.
- **Fields**: id, user_id, role
- **Available Roles**: STAFF, STUDENT, PARENT, COUNSELOR

#### ParentStudent (`app/models/parent_student.py`)
Manages parent-student relationships.
- **Fields**: id, parent_id, student_id, relationship_type (parent/guardian/other), is_primary, relationship_invitation_id
- **Constraints**: Unique constraint on parent_id + student_id

#### ParentStudentInvitation (`app/models/parent_invitation.py`)
Invitation system for connecting parents and students.
- **Fields**: id, sender_id, sender_role, recipient_email, recipient_first_name, recipient_last_name, invitation_code, recipient_role, status, expires_at
- **Statuses**: PENDING, ACCEPTED, EXPIRED, REJECTED

### Education & Profile

#### Education (`app/models/education.py`)
Student education records.
- **Fields**: id, owner_id, highschool_id, graduation_year, cgpa, sat, act, currently_studying

#### HighSchool (`app/models/highschool.py`)
High school information database.
- **Fields**: id, name, city, state, type, website

#### Work (`app/models/work.py`)
Work experience records.
- **Fields**: id, owner_id, job_title, job_description, employer, currently_working, years_of_experience

#### Interest (`app/models/interest.py`)
Catalog of available interests.
- **Fields**: id, name

#### UserInterest (`app/models/user_interest.py`)
Many-to-many relationship between users and interests.
- **Fields**: user_id, interest_id, created_at

### University System

#### University (`app/models/university.py`)
Comprehensive university information.
- **Basic Info**: id, s_card_id, name, version, website, school_size, campus_setting
- **Contact**: contact_phone, contact_email
- **Media**: logo_url, banner_image_url
- **Location**: latitude, longitude, address, city, state, region, division
- **Academics**: ownership, cost_per_credit_in_state, cost_per_credit_out_of_state, admission_rate, graduation_rate
- **Deadlines**: early_action_deadline, regular_deadline, transfer_deadline
- **Admissions Stats**: 
  - SAT: sat_optional, sat_min, sat_avg, sat_perc25, sat_perc50, sat_perc75
  - ACT: act_min, act_avg, act_perc25, act_perc50, act_perc75
  - GPA: cgpa_min, cgpa_avg, cgpa_perc25, cgpa_perc50, cgpa_perc75
- **Other**: is_rigor, status (DRAFT/PUBLISHED), created_by, updated_by, assigned_to, approved_by

#### Program (`app/models/university.py`)
Academic programs offered by universities.
- **Fields**: id, university_id, title, level, cip_code, duration, credits

#### Athletics (`app/models/university.py`)
Sports programs at universities.
- **Fields**: id, university_id, title, gender, division

#### Extracurricular (`app/models/university.py`)
Student activities and clubs.
- **Fields**: id, university_id, title, type

#### PricingRule (`app/models/pricing_rules.py`)
University-specific pricing by designation.
- **Fields**: id, university_id, designation, cost_per_credit_in_state, cost_per_credit_out_of_state
- **Designations**: UNDERGRADUATE_CERTIFICATE, ASSOCIATES, BACHELORS, POST_BACCALAUREATE_CERTIFICATE, MASTERS, DOCTORAL, FIRST_PROFESSIONAL, GRADUATE_PROFESSIONAL_CERTIFICATE

#### Source (`app/models/university.py`)
Data sources for university information.
- **Fields**: id, university_id, field, source (JSON array)

### Recommendation System

#### Recommendation (`app/models/recommendation.py`)
User recommendation sessions.
- **Fields**: id, user_id, created_at, status (ACTIVE)

#### RecommendedUniversity (`app/models/recommendation.py`)
Universities recommended to users with scoring.
- **Fields**: id, recommendation_id, university_id, user_score, min_score, max_score, acceptance_rate, classification, zone, extra_data (JSONB)

### Communication

#### ChatMessage (`app/models/chat_messeage_history.py`)
Chat history between users and the AI bot.
- **Table Name**: chat_message
- **Fields**: id, user_id, content, sender (user/bot), created_at

### PIQ Essay System

#### PIQ (`app/models/piq_essay.py`)
Personal Insight Questions for university applications.
- **Fields**: id, university_id, program_id, question, word_limit, is_active, created_by

#### PIQSubmission (`app/models/piq_essay.py`)
User submissions for PIQ essays.
- **Fields**: id, user_id, piq_id, generation_status (processing/complete/error)

#### PIQDraft (`app/models/piq_essay.py`)
Essay drafts for PIQ submissions.
- **Fields**: id, submission_id, content, created_at

#### UserContextQNA (`app/models/piq_essay.py`)
Q&A context for PIQ essay generation.
- **Fields**: id, piq_submission_id, question, answer, created_at, updated_at

### Testing Platform System

The SAT prep system has been redesigned into a comprehensive testing platform supporting multiple test types and subjects.

#### Question (`app/models/question.py`)
Generic question model for various test types.
- **Fields**: id (UUID), content (JSONB), test_type (enum), subject (enum), category (string), difficulty (enum), tags (JSONB), status (enum), needs_cal (boolean), created_at, updated_at, deleted_at (datetime)

#### Test (`app/models/test.py`)
Test configuration and management.
- **Fields**: id (UUID), test_type (enum), created_by (UUID FK to user), config (JSONB), visibility (enum: public/private), created_at, updated_at, deleted_at (datetime)

#### TestQuestion (`app/models/test_question.py`)
Many-to-many relationship between tests and questions.
- **Fields**: test_id (UUID, FK to test), question_id (UUID, FK to question), created_at
- **Constraints**: Composite primary key on test_id + question_id

#### TestResponse (`app/models/test_response.py`)
User responses to specific test questions.
- **Fields**: user_id (UUID, FK to user), test_id (UUID, FK to test), question_id (UUID, FK to question), response (JSONB), created_at, updated_at
- **Constraints**: Composite primary key on user_id + test_id + question_id

#### UserTest (`app/models/user_test.py`)
User test sessions and scoring.
- **Fields**: user_id (UUID, FK to user), test_id (UUID, FK to test), final_score (integer), duration (integer - seconds), status (enum), created_at, started_at, finished_at, updated_at
- **Constraints**: Composite primary key on user_id + test_id

### Counselor System

#### CounselorStudent (`app/models/counselor/counselor_student.py`)
Counselor-student assignment relationships.
- **Table Name**: counselor_student
- **Fields**: id, counselor_id (FK to user), student_id (FK to user, unique), created_at, updated_at
- **Relationships**: Links counselors with their assigned students
- **Constraints**: Unique constraint on student_id ensuring one counselor per student

#### TaskCategory (`app/models/counselor/task_category.py`)
Categories for organizing tasks.
- **Table Name**: task_category
- **Fields**: id, name (unique), description, config (JSONB), created_at, updated_at
- **Relationships**: One-to-many with TaskTypes

#### TaskType (`app/models/counselor/task_type.py`)
Specific task types within categories.
- **Table Name**: task_type
- **Fields**: id, category_id (FK to task_category), name, description, config (JSONB), created_at, updated_at
- **Relationships**: Many-to-one with TaskCategory, One-to-many with Tasks

#### Task (`app/models/counselor/task.py`)
Tasks in the counselor workflow system.
- **Table Name**: task
- **Fields**: id, title, description, type_id (FK to task_type), status (enum), assigned_by (FK to user), assigned_to (FK to user), university_id (FK to university), created_at, updated_at
- **Statuses**: TODO, IN_PROGRESS, COMPLETED, BLOCKED
- **Relationships**: Many-to-one with TaskType, User (creator/assignee), University

#### Comment (`app/models/counselor/comment.py`)
Comments on tasks.
- **Table Name**: comment
- **Fields**: id, task_id (FK to task), author_id (FK to user), content, created_at
- **Relationships**: Many-to-one with Task and User

## Key Relationships

### User-Centric Relationships
- User → Works (one-to-many)
- User → Educations (one-to-many)
- User → UserInterests → Interests (many-to-many)
- User → ChatMessages (one-to-many)
- User → Recommendations (one-to-many)
- User → PIQSubmissions (one-to-many)
- User → TestResponses (one-to-many)
- User → UserTests (one-to-many)
- User → Tests (as creator, one-to-many)
- User → UserRoles (one-to-many)
- User → ParentStudent (as parent or student)
- User → Tasks (as creator or assignee)
- User → Comments (as author)

### University-Centric Relationships
- University → Programs (one-to-many)
- University → Athletics (one-to-many)
- University → Extracurriculars (one-to-many)
- University → Sources (one-to-many)
- University → PricingRules (one-to-many)
- University → PIQs (one-to-many)
- University → Tasks (one-to-many)

### PIQ Essay Workflow
- PIQ → PIQSubmissions (one-to-many)
- PIQSubmission → PIQDrafts (one-to-many)
- PIQSubmission → UserContextQNAs (one-to-many)

### Task Management
- TaskCategory → TaskTypes (one-to-many)
- TaskType → Tasks (one-to-many)
- Task → Comments (one-to-many)

### Testing Platform Relationships
- Test → TestQuestions → Questions (many-to-many)
- Test → TestResponses (one-to-many)
- Test → UserTests (one-to-many)
- Question → TestQuestions → Tests (many-to-many)
- Question → TestResponses (one-to-many)
- User → TestResponses (one-to-many)
- User → UserTests (one-to-many)

### Educational Relationships
- HighSchool → Educations (one-to-many)
- Education → User (many-to-one)

## Enums and Constants

### Testing Platform Enums
- **TestType**: SAT, ACT, PSAT
- **Subject**: MATH, EBRW (Evidence-Based Reading and Writing)
- **Difficulty**: EASY, MEDIUM, HARD
- **QuestionStatus**: PUBLISHED, DRAFT
- **TestVisibility**: PUBLIC, PRIVATE
- **UserTestStatus**: NOT_STARTED, IN_PROGRESS, COMPLETED, EXPIRED

## Database Features

### PostgreSQL-Specific Features
- JSONB columns for flexible data storage (config, extra_data, source, tags)
- Array types for storing lists (correct_options, selected_options)
- Unique constraints and indexes for performance

### SQLModel Features
- Automatic table creation from model definitions
- Type validation through Pydantic
- Relationship management with back_populates
- Field constraints and validations

## Common Patterns

### Timestamps
Most models include:
- `created_at`: Record creation timestamp
- `updated_at`: Last modification timestamp (where applicable)

### UUID Primary Keys
All tables use UUID v4 as primary keys for better distribution and security.

### Soft Relationships
Some relationships use foreign keys without hard constraints to allow flexibility (e.g., assigned_to, approved_by in University model).

### Status Fields
Many models include status fields for workflow management:
- User: state (onboarding state)
- University: status (DRAFT/PUBLISHED)
- PIQSubmission: generation_status
- ParentStudentInvitation: status

## Additional Models & Features

### Recommendation System Extended Models
The recommendation system includes additional Pydantic models for request/response handling (`app/models/recommendation_models.py`):
- **AcademicProfile**: Student's academic profile with GPA, SAT/ACT scores, AP courses
- **StudentPreferences**: Preferences for location, size, cost, program interests
- **UniversityScores**: Detailed scoring breakdown for university matching
- **UniversityMatch**: Complete match information with scores and rankings
- **SearchCriteria**: Advanced search parameters for university filtering
- **PerformanceMetrics**: System performance metrics for recommendation generation

### User Extended Models
- **UserPublicComplete** (`app/models/usersmodel.py`): Extended user model with complete profile data including all relationships

## System Features

### AI-Powered Essay Generation System
The system includes a comprehensive Personal Insight Question (PIQ) essay generation system using Google Gemini API:
- Automated PIQ question generation based on university and program
- User Context Question (UCQ) generation for personalized essays
- AI-powered essay draft generation with multiple variations
- Integration with Google Search for real PIQ questions
- Essay version tracking and workflow management

### Payment Processing Integration
Complete Stripe integration for subscription and one-time payments:
- Webhook handling for subscription lifecycle events
- Customer management and billing portal integration
- Support for both subscription and one-time purchase models
- Payment history tracking and reporting

### Advanced Analytics Dashboard
Comprehensive analytics system for administrators:
- University data management dashboard
- User assignment tracking with heatmaps
- State-level breakdowns and metrics
- Daily activity and publishing rate monitoring
- Data quality and validation metrics

### Workflow Management System
Complete task management for educational counselors:
- Hierarchical task organization (Categories → Types → Tasks)
- Comment system for collaboration
- Status tracking and workflow automation
- Integration with university data management

## Notes

1. The system uses cascade deletes for maintaining referential integrity
2. Many fields are nullable to support progressive data collection
3. The schema supports multi-role users (student can also be a parent)
4. Subscription management is built into the User model
5. The system tracks data provenance (created_by, updated_by fields)
6. Extensive use of JSONB columns for flexible data storage
7. AI integration for content generation and recommendations
8. Payment processing with Stripe for monetization
9. Complex role-based access control system
10. Support for parent-student relationships and family accounts