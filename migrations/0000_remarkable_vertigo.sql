CREATE TYPE "public"."difficulty" AS ENUM('EASY', 'MEDIUM', 'HARD');--> statement-breakpoint
CREATE TYPE "public"."gender_allowed" AS ENUM('MALE', 'FEMALE', 'UNISEX');--> statement-breakpoint
CREATE TYPE "public"."invitationstatus" AS ENUM('PENDING', 'ACCEPTED', 'EXPIRED', 'REJECTED');--> statement-breakpoint
CREATE TYPE "public"."questionstatus" AS ENUM('PUBLISHED', 'DRAFT');--> statement-breakpoint
CREATE TYPE "public"."relationshiptype" AS ENUM('PARENT', 'GUARDIAN', 'OTHER');--> statement-breakpoint
CREATE TYPE "public"."roletype" AS ENUM('PARENT', 'STUDENT');--> statement-breakpoint
CREATE TYPE "public"."subject" AS ENUM('MATH', 'EBRW');--> statement-breakpoint
CREATE TYPE "public"."subscription_status" AS ENUM('active', 'canceled', 'inactive');--> statement-breakpoint
CREATE TYPE "public"."testtype" AS ENUM('SAT', 'ACT', 'PSAT');--> statement-breakpoint
CREATE TYPE "public"."testvisibility" AS ENUM('PUBLIC', 'PRIVATE');--> statement-breakpoint
CREATE TYPE "public"."userteststatus" AS ENUM('NOT_STARTED', 'IN_PROGRESS', 'COMPLETED', 'EXPIRED');--> statement-breakpoint
CREATE TABLE "account" (
	"id" text PRIMARY KEY NOT NULL,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"user_id" uuid NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp,
	"refresh_token_expires_at" timestamp,
	"scope" text,
	"password" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "athletics" (
	"id" uuid PRIMARY KEY NOT NULL,
	"university_id" uuid NOT NULL,
	"title" varchar NOT NULL,
	"gender" varchar NOT NULL,
	"division" varchar NOT NULL
);
--> statement-breakpoint
CREATE TABLE "chat_message" (
	"content" varchar NOT NULL,
	"sender" varchar NOT NULL,
	"id" uuid PRIMARY KEY NOT NULL,
	"created_at" timestamp NOT NULL,
	"user_id" uuid
);
--> statement-breakpoint
CREATE TABLE "comments" (
	"id" uuid PRIMARY KEY NOT NULL,
	"task_id" uuid NOT NULL,
	"author_id" uuid NOT NULL,
	"content" varchar NOT NULL,
	"created_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "counselor_students" (
	"id" uuid PRIMARY KEY NOT NULL,
	"counselor_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"created_at" timestamp NOT NULL,
	"updated_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "education" (
	"graduation_year" integer,
	"cgpa" double precision,
	"sat" double precision,
	"act" double precision,
	"currently_studying" boolean NOT NULL,
	"id" uuid PRIMARY KEY NOT NULL,
	"owner_id" uuid NOT NULL,
	"highschool_id" uuid NOT NULL
);
--> statement-breakpoint
CREATE TABLE "extracurriculars" (
	"id" uuid PRIMARY KEY NOT NULL,
	"university_id" uuid NOT NULL,
	"title" varchar NOT NULL
);
--> statement-breakpoint
CREATE TABLE "flat_fee_pricing_rules" (
	"id" uuid PRIMARY KEY NOT NULL,
	"university_id" uuid NOT NULL,
	"designation" varchar(50),
	"flat_fee_in_state" double precision NOT NULL,
	"flat_fee_out_of_state" double precision NOT NULL,
	"created_at" timestamp NOT NULL,
	"updated_at" timestamp,
	CONSTRAINT "uq_university_designation_flat" UNIQUE("university_id","designation")
);
--> statement-breakpoint
CREATE TABLE "highschool" (
	"name" varchar(150),
	"city" varchar(150),
	"state" varchar(150),
	"type" varchar(150),
	"website" varchar(150),
	"id" uuid PRIMARY KEY NOT NULL
);
--> statement-breakpoint
CREATE TABLE "interest" (
	"id" uuid PRIMARY KEY NOT NULL,
	"name" varchar,
	CONSTRAINT "interest_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "linked_account_access" (
	"id" uuid PRIMARY KEY NOT NULL,
	"linked_user_id" uuid NOT NULL,
	"student_user_id" uuid NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "unique_linked_student_pair" UNIQUE("linked_user_id","student_user_id")
);
--> statement-breakpoint
CREATE TABLE "linked_account_invitations" (
	"id" uuid PRIMARY KEY NOT NULL,
	"inviter_id" uuid NOT NULL,
	"invitee_email" varchar(255) NOT NULL,
	"invitee_name" varchar(255),
	"token" varchar(255) NOT NULL,
	"status" "invitationstatus" DEFAULT 'PENDING' NOT NULL,
	"expires_at" timestamp NOT NULL,
	"accepted_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "linked_account_invitations_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "piq_drafts" (
	"id" uuid PRIMARY KEY NOT NULL,
	"submission_id" uuid NOT NULL,
	"content" varchar NOT NULL,
	"created_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "piq_submissions" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"piq_id" uuid NOT NULL,
	"generation_status" varchar,
	CONSTRAINT "ck_piq_submission_status" CHECK ((generation_status)::text = ANY (ARRAY[('processing'::character varying)::text, ('complete'::character varying)::text, ('error'::character varying)::text]))
);
--> statement-breakpoint
CREATE TABLE "piqs" (
	"id" uuid PRIMARY KEY NOT NULL,
	"university_id" uuid,
	"program_id" uuid,
	"question" varchar NOT NULL,
	"word_limit" integer,
	"is_active" boolean NOT NULL,
	"created_by" uuid,
	"created_at" timestamp NOT NULL,
	"extra_data" json
);
--> statement-breakpoint
CREATE TABLE "practice_question_details" (
	"practice_session_id" uuid NOT NULL,
	"question_id" uuid NOT NULL,
	"order_index" integer NOT NULL,
	"user_answer" json,
	"is_correct" boolean,
	"is_skipped" boolean DEFAULT false NOT NULL,
	"hint_revealed" boolean DEFAULT false NOT NULL,
	"explanation_revealed" boolean DEFAULT false NOT NULL,
	"answer_revealed" boolean DEFAULT false NOT NULL,
	"served_at" timestamp NOT NULL,
	"answered_at" timestamp,
	"skipped_at" timestamp,
	"created_at" timestamp NOT NULL,
	CONSTRAINT "practice_question_details_practice_session_id_question_id_pk" PRIMARY KEY("practice_session_id","question_id")
);
--> statement-breakpoint
CREATE TABLE "practice_sessions" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"questions_served" integer DEFAULT 0 NOT NULL,
	"questions_attempted" integer DEFAULT 0 NOT NULL,
	"questions_correct" integer DEFAULT 0 NOT NULL,
	"questions_incorrect" integer DEFAULT 0 NOT NULL,
	"questions_skipped" integer DEFAULT 0 NOT NULL,
	"completed_at" timestamp,
	"created_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pricing_rules" (
	"id" uuid PRIMARY KEY NOT NULL,
	"university_id" uuid NOT NULL,
	"designation" varchar(50),
	"cost_per_credit_in_state" double precision NOT NULL,
	"cost_per_credit_out_of_state" double precision NOT NULL,
	CONSTRAINT "uq_university_designation" UNIQUE("university_id","designation")
);
--> statement-breakpoint
CREATE TABLE "programs" (
	"id" uuid PRIMARY KEY NOT NULL,
	"university_id" uuid NOT NULL,
	"title" varchar NOT NULL,
	"level" integer NOT NULL,
	"duration" varchar,
	"credits" integer,
	"cip_code" double precision,
	"pricing_type" varchar(20) DEFAULT 'UNKNOWN' NOT NULL,
	"flat_fee_in_state" double precision,
	"flat_fee_out_of_state" double precision
);
--> statement-breakpoint
CREATE TABLE "questions" (
	"content" json,
	"test_type" "testtype" NOT NULL,
	"subject" "subject" NOT NULL,
	"category" varchar(100),
	"difficulty" "difficulty" NOT NULL,
	"user_id" uuid,
	"tags" json,
	"status" "questionstatus" NOT NULL,
	"needs_cal" boolean NOT NULL,
	"id" uuid PRIMARY KEY NOT NULL,
	"created_at" timestamp NOT NULL,
	"updated_at" timestamp NOT NULL,
	"deleted_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "recommendation" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"created_at" timestamp NOT NULL,
	"status" varchar NOT NULL
);
--> statement-breakpoint
CREATE TABLE "recommendeduniversity" (
	"id" uuid PRIMARY KEY NOT NULL,
	"recommendation_id" uuid NOT NULL,
	"university_id" uuid NOT NULL,
	"user_score" double precision NOT NULL,
	"min_score" double precision,
	"max_score" double precision,
	"acceptance_rate" double precision,
	"extra_data" jsonb,
	"classification" varchar,
	"zone" varchar
);
--> statement-breakpoint
CREATE TABLE "saved_universities" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"university_id" uuid NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "unique_user_university_saved" UNIQUE("user_id","university_id")
);
--> statement-breakpoint
CREATE TABLE "session" (
	"id" text PRIMARY KEY NOT NULL,
	"expires_at" timestamp NOT NULL,
	"token" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"user_id" uuid NOT NULL,
	"impersonated_by" text,
	CONSTRAINT "session_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "sources" (
	"id" uuid PRIMARY KEY NOT NULL,
	"university_id" uuid NOT NULL,
	"field" varchar NOT NULL,
	"source" json
);
--> statement-breakpoint
CREATE TABLE "task_categories" (
	"id" uuid PRIMARY KEY NOT NULL,
	"name" varchar(100) NOT NULL,
	"description" varchar,
	"config" jsonb NOT NULL,
	"created_at" timestamp NOT NULL,
	"updated_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "task_types" (
	"id" uuid PRIMARY KEY NOT NULL,
	"category_id" uuid NOT NULL,
	"name" varchar(100) NOT NULL,
	"description" varchar,
	"config" jsonb NOT NULL,
	"created_at" timestamp NOT NULL,
	"updated_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tasks" (
	"id" uuid PRIMARY KEY NOT NULL,
	"title" varchar(255) NOT NULL,
	"description" varchar,
	"type_id" uuid NOT NULL,
	"status" varchar(50) NOT NULL,
	"assigned_by" uuid NOT NULL,
	"assigned_to" uuid,
	"university_id" uuid,
	"due_date" timestamp,
	"created_at" timestamp NOT NULL,
	"updated_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "test_questions" (
	"test_id" uuid NOT NULL,
	"question_id" uuid NOT NULL,
	"created_at" timestamp NOT NULL,
	CONSTRAINT "test_questions_pkey" PRIMARY KEY("test_id","question_id")
);
--> statement-breakpoint
CREATE TABLE "test_responses" (
	"response" json,
	"is_correct" boolean,
	"evaluation_metadata" json,
	"evaluated_at" timestamp,
	"time_spent" integer,
	"user_id" uuid NOT NULL,
	"test_id" uuid NOT NULL,
	"question_id" uuid NOT NULL,
	"created_at" timestamp NOT NULL,
	"updated_at" timestamp NOT NULL,
	CONSTRAINT "test_responses_pkey" PRIMARY KEY("user_id","test_id","question_id")
);
--> statement-breakpoint
CREATE TABLE "tests" (
	"test_type" "testtype" NOT NULL,
	"total_duration" integer,
	"config" json,
	"visibility" "testvisibility" NOT NULL,
	"id" uuid PRIMARY KEY NOT NULL,
	"created_by" uuid NOT NULL,
	"created_at" timestamp NOT NULL,
	"updated_at" timestamp NOT NULL,
	"deleted_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "universities" (
	"id" uuid PRIMARY KEY NOT NULL,
	"s_card_id" integer NOT NULL,
	"name" varchar NOT NULL,
	"version" varchar,
	"website" varchar,
	"contact_phone" varchar,
	"contact_email" varchar,
	"gender_allowed" "gender_allowed" DEFAULT 'UNISEX' NOT NULL,
	"logo_url" varchar,
	"banner_image_url" varchar,
	"latitude" double precision,
	"longitude" double precision,
	"address" varchar,
	"city" varchar,
	"state" varchar,
	"region" varchar,
	"division" varchar,
	"ownership" varchar,
	"common_app_url" varchar,
	"institution_url" varchar,
	"admission_rate" double precision,
	"graduation_rate" double precision,
	"early_action_deadline" varchar,
	"regular_deadline" varchar,
	"transfer_deadline" varchar,
	"sat_optional" boolean NOT NULL,
	"sat_min" integer,
	"sat_avg" integer,
	"sat_perc25" integer,
	"sat_perc50" integer,
	"sat_perc75" integer,
	"act_min" integer,
	"act_avg" integer,
	"act_perc25" integer,
	"act_perc50" integer,
	"act_perc75" integer,
	"cgpa_min" double precision,
	"cgpa_avg" double precision,
	"cgpa_perc25" double precision,
	"cgpa_perc50" double precision,
	"cgpa_perc75" double precision,
	"created_by" uuid NOT NULL,
	"updated_by" uuid,
	"created_at" timestamp NOT NULL,
	"updated_at" timestamp,
	"assigned_to" uuid,
	"approved_by" uuid,
	"approved_at" timestamp,
	"status" varchar DEFAULT 'DRAFT' NOT NULL,
	"school_size" integer,
	"campus_setting" varchar,
	"is_rigor" boolean DEFAULT false NOT NULL,
	"university_group" varchar,
	"public_tags" jsonb,
	"internal_tags" jsonb,
	CONSTRAINT "universities_s_card_id_key" UNIQUE("s_card_id")
);
--> statement-breakpoint
CREATE TABLE "universities_extra_data" (
	"id" uuid PRIMARY KEY NOT NULL,
	"university_id" uuid NOT NULL,
	"key" varchar NOT NULL,
	"value" varchar NOT NULL,
	"created_at" timestamp NOT NULL,
	"updated_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "university_comment_mentions" (
	"id" uuid PRIMARY KEY NOT NULL,
	"comment_id" uuid NOT NULL,
	"mentioned_user_id" uuid NOT NULL,
	"mention_text" varchar NOT NULL,
	"start_index" integer,
	"end_index" integer,
	"created_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "university_comments" (
	"id" uuid PRIMARY KEY NOT NULL,
	"university_id" uuid NOT NULL,
	"author_id" uuid NOT NULL,
	"content" varchar NOT NULL,
	"created_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "university_edit_history" (
	"id" uuid PRIMARY KEY NOT NULL,
	"university_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"change_type" varchar NOT NULL,
	"entity_type" varchar NOT NULL,
	"entity_id" varchar,
	"field_changes" jsonb NOT NULL,
	"metadata" jsonb,
	"created_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user" (
	"id" uuid PRIMARY KEY NOT NULL,
	"name" varchar(255),
	"email" varchar(255) NOT NULL,
	"email_verified" boolean DEFAULT false NOT NULL,
	"image" varchar,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"role" varchar,
	"banned" boolean DEFAULT false,
	"ban_reason" varchar,
	"ban_expires" timestamp,
	"is_active" boolean DEFAULT true NOT NULL,
	"first_name" varchar(150),
	"last_name" varchar(150),
	"google_id" varchar,
	"hashed_password" varchar,
	"date_of_birth" varchar,
	"gender" varchar(100),
	"phone_number" varchar(100),
	"parent_email" varchar(255),
	"about" varchar,
	"submitted_at" timestamp,
	"state" varchar DEFAULT '' NOT NULL,
	"preference" varchar,
	"stripe_customer_id" varchar,
	"stripe_subscription_id" varchar,
	"stripe_subscription_status" "subscription_status",
	"current_period_end" varchar,
	"subscription_type" varchar,
	"phone_status" varchar(50),
	"current_grade" integer,
	"one_time_purchases" varchar,
	"total_spent" double precision,
	"is_affiliate" boolean DEFAULT false,
	"metadata" jsonb,
	CONSTRAINT "user_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "user_context_qnas" (
	"id" uuid PRIMARY KEY NOT NULL,
	"piq_submission_id" uuid NOT NULL,
	"question" varchar NOT NULL,
	"answer" varchar,
	"created_at" timestamp NOT NULL,
	"updated_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user_interest" (
	"user_id" uuid NOT NULL,
	"interest_id" uuid NOT NULL,
	"created_at" timestamp NOT NULL,
	CONSTRAINT "user_interest_pkey" PRIMARY KEY("user_id","interest_id")
);
--> statement-breakpoint
CREATE TABLE "user_roles" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"role" varchar NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user_tests" (
	"final_score" integer,
	"duration" integer,
	"status" "userteststatus" NOT NULL,
	"user_id" uuid NOT NULL,
	"test_id" uuid NOT NULL,
	"created_at" timestamp NOT NULL,
	"started_at" timestamp,
	"finished_at" timestamp,
	"updated_at" timestamp NOT NULL,
	CONSTRAINT "user_tests_pkey" PRIMARY KEY("user_id","test_id")
);
--> statement-breakpoint
CREATE TABLE "verification" (
	"id" text PRIMARY KEY NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "work" (
	"job_title" varchar(255) NOT NULL,
	"employer" varchar(255) NOT NULL,
	"job_description" varchar(1000),
	"currently_working" boolean NOT NULL,
	"id" uuid PRIMARY KEY NOT NULL,
	"owner_id" uuid NOT NULL,
	"years_of_experience" varchar(50)
);
--> statement-breakpoint
ALTER TABLE "account" ADD CONSTRAINT "account_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "athletics" ADD CONSTRAINT "athletics_university_id_fkey" FOREIGN KEY ("university_id") REFERENCES "public"."universities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chat_message" ADD CONSTRAINT "chat_message_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "comments" ADD CONSTRAINT "comments_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "comments" ADD CONSTRAINT "comments_task_id_fkey" FOREIGN KEY ("task_id") REFERENCES "public"."tasks"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "counselor_students" ADD CONSTRAINT "counselor_students_counselor_id_fkey" FOREIGN KEY ("counselor_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "counselor_students" ADD CONSTRAINT "counselor_students_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "education" ADD CONSTRAINT "education_highschool_id_fkey" FOREIGN KEY ("highschool_id") REFERENCES "public"."highschool"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "education" ADD CONSTRAINT "education_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "extracurriculars" ADD CONSTRAINT "extracurriculars_university_id_fkey" FOREIGN KEY ("university_id") REFERENCES "public"."universities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "flat_fee_pricing_rules" ADD CONSTRAINT "flat_fee_pricing_rules_university_id_fkey" FOREIGN KEY ("university_id") REFERENCES "public"."universities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "linked_account_access" ADD CONSTRAINT "linked_account_access_linked_user_id_user_id_fk" FOREIGN KEY ("linked_user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "linked_account_access" ADD CONSTRAINT "linked_account_access_student_user_id_user_id_fk" FOREIGN KEY ("student_user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "linked_account_invitations" ADD CONSTRAINT "linked_account_invitations_inviter_id_user_id_fk" FOREIGN KEY ("inviter_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "piq_drafts" ADD CONSTRAINT "piq_drafts_submission_id_fkey" FOREIGN KEY ("submission_id") REFERENCES "public"."piq_submissions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "piq_submissions" ADD CONSTRAINT "piq_submissions_piq_id_fkey" FOREIGN KEY ("piq_id") REFERENCES "public"."piqs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "piq_submissions" ADD CONSTRAINT "piq_submissions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "piqs" ADD CONSTRAINT "piqs_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "piqs" ADD CONSTRAINT "piqs_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "public"."programs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "piqs" ADD CONSTRAINT "piqs_university_id_fkey" FOREIGN KEY ("university_id") REFERENCES "public"."universities"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "practice_question_details" ADD CONSTRAINT "practice_question_details_practice_session_id_tests_id_fk" FOREIGN KEY ("practice_session_id") REFERENCES "public"."tests"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "practice_question_details" ADD CONSTRAINT "practice_question_details_question_id_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."questions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "practice_sessions" ADD CONSTRAINT "practice_sessions_id_tests_id_fk" FOREIGN KEY ("id") REFERENCES "public"."tests"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "practice_sessions" ADD CONSTRAINT "practice_sessions_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pricing_rules" ADD CONSTRAINT "pricing_rules_university_id_fkey" FOREIGN KEY ("university_id") REFERENCES "public"."universities"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "programs" ADD CONSTRAINT "programs_university_id_fkey" FOREIGN KEY ("university_id") REFERENCES "public"."universities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "questions" ADD CONSTRAINT "questions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recommendation" ADD CONSTRAINT "recommendation_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recommendeduniversity" ADD CONSTRAINT "recommendeduniversity_recommendation_id_fkey" FOREIGN KEY ("recommendation_id") REFERENCES "public"."recommendation"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "saved_universities" ADD CONSTRAINT "saved_universities_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "saved_universities" ADD CONSTRAINT "saved_universities_university_id_universities_id_fk" FOREIGN KEY ("university_id") REFERENCES "public"."universities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sources" ADD CONSTRAINT "sources_university_id_fkey" FOREIGN KEY ("university_id") REFERENCES "public"."universities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_types" ADD CONSTRAINT "task_types_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "public"."task_categories"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_assigned_by_fkey" FOREIGN KEY ("assigned_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_assigned_to_fkey" FOREIGN KEY ("assigned_to") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_type_id_fkey" FOREIGN KEY ("type_id") REFERENCES "public"."task_types"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_university_id_fkey" FOREIGN KEY ("university_id") REFERENCES "public"."universities"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "test_questions" ADD CONSTRAINT "test_questions_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "public"."questions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "test_questions" ADD CONSTRAINT "test_questions_test_id_fkey" FOREIGN KEY ("test_id") REFERENCES "public"."tests"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "test_responses" ADD CONSTRAINT "test_responses_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "public"."questions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "test_responses" ADD CONSTRAINT "test_responses_test_id_fkey" FOREIGN KEY ("test_id") REFERENCES "public"."tests"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "test_responses" ADD CONSTRAINT "test_responses_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tests" ADD CONSTRAINT "tests_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "universities" ADD CONSTRAINT "universities_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "universities" ADD CONSTRAINT "universities_assigned_to_fkey" FOREIGN KEY ("assigned_to") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "universities" ADD CONSTRAINT "universities_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "universities" ADD CONSTRAINT "universities_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "universities_extra_data" ADD CONSTRAINT "universities_extra_data_university_id_fkey" FOREIGN KEY ("university_id") REFERENCES "public"."universities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "university_comment_mentions" ADD CONSTRAINT "ucm_comment_id_fkey" FOREIGN KEY ("comment_id") REFERENCES "public"."university_comments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "university_comment_mentions" ADD CONSTRAINT "ucm_mentioned_user_id_fkey" FOREIGN KEY ("mentioned_user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "university_comments" ADD CONSTRAINT "university_comments_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "university_comments" ADD CONSTRAINT "university_comments_university_id_fkey" FOREIGN KEY ("university_id") REFERENCES "public"."universities"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "university_edit_history" ADD CONSTRAINT "university_edit_history_university_id_universities_id_fk" FOREIGN KEY ("university_id") REFERENCES "public"."universities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "university_edit_history" ADD CONSTRAINT "university_edit_history_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_context_qnas" ADD CONSTRAINT "user_context_qnas_piq_submission_id_fkey" FOREIGN KEY ("piq_submission_id") REFERENCES "public"."piq_submissions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_interest" ADD CONSTRAINT "user_interest_interest_id_fkey" FOREIGN KEY ("interest_id") REFERENCES "public"."interest"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_interest" ADD CONSTRAINT "user_interest_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_tests" ADD CONSTRAINT "user_tests_test_id_fkey" FOREIGN KEY ("test_id") REFERENCES "public"."tests"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_tests" ADD CONSTRAINT "user_tests_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work" ADD CONSTRAINT "work_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "account_userId_idx" ON "account" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "ix_athletics_id" ON "athletics" USING btree ("id" uuid_ops);--> statement-breakpoint
CREATE INDEX "ix_athletics_university_id" ON "athletics" USING btree ("university_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "ix_chat_message_user_id" ON "chat_message" USING btree ("user_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "ix_comments_id" ON "comments" USING btree ("id" uuid_ops);--> statement-breakpoint
CREATE INDEX "ix_comments_task_id" ON "comments" USING btree ("task_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "ix_counselor_students_counselor_id" ON "counselor_students" USING btree ("counselor_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "ix_counselor_students_id" ON "counselor_students" USING btree ("id" uuid_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "ix_counselor_students_student_id" ON "counselor_students" USING btree ("student_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "ix_extracurriculars_id" ON "extracurriculars" USING btree ("id" uuid_ops);--> statement-breakpoint
CREATE INDEX "ix_extracurriculars_university_id" ON "extracurriculars" USING btree ("university_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "ix_flat_fee_pricing_rules_id" ON "flat_fee_pricing_rules" USING btree ("id" uuid_ops);--> statement-breakpoint
CREATE INDEX "ix_flat_fee_pricing_rules_university_id" ON "flat_fee_pricing_rules" USING btree ("university_id" uuid_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "ix_interest_name_normalized" ON "interest" USING btree (LOWER(REGEXP_REPLACE(TRIM(name), '\s+', ' ', 'g')));--> statement-breakpoint
CREATE INDEX "ix_linked_account_access_linked_user_id" ON "linked_account_access" USING btree ("linked_user_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "ix_linked_account_access_student_user_id" ON "linked_account_access" USING btree ("student_user_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "ix_linked_account_invitations_inviter_id" ON "linked_account_invitations" USING btree ("inviter_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "ix_linked_account_invitations_token" ON "linked_account_invitations" USING btree ("token" text_ops);--> statement-breakpoint
CREATE INDEX "ix_piq_submissions_id" ON "piq_submissions" USING btree ("id" uuid_ops);--> statement-breakpoint
CREATE INDEX "ix_piq_submissions_user_id" ON "piq_submissions" USING btree ("user_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "ix_piqs_id" ON "piqs" USING btree ("id" uuid_ops);--> statement-breakpoint
CREATE INDEX "idx_practice_session_id" ON "practice_question_details" USING btree ("practice_session_id");--> statement-breakpoint
CREATE INDEX "idx_practice_session_order" ON "practice_question_details" USING btree ("practice_session_id","order_index");--> statement-breakpoint
CREATE INDEX "idx_practice_user_id" ON "practice_sessions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "ix_pricing_rules_id" ON "pricing_rules" USING btree ("id" uuid_ops);--> statement-breakpoint
CREATE INDEX "ix_programs_id" ON "programs" USING btree ("id" uuid_ops);--> statement-breakpoint
CREATE INDEX "ix_programs_university_id" ON "programs" USING btree ("university_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "ix_recommendation_status" ON "recommendation" USING btree ("status" text_ops);--> statement-breakpoint
CREATE INDEX "ix_recommendation_user_status" ON "recommendation" USING btree ("status" text_ops,"user_id" uuid_ops,"created_at" timestamp_ops);--> statement-breakpoint
CREATE INDEX "ix_recommendation_user_id" ON "recommendation" USING btree ("user_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "ix_recommendeduniversity_recommendation_id" ON "recommendeduniversity" USING btree ("recommendation_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "ix_saved_universities_user_id" ON "saved_universities" USING btree ("user_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "ix_saved_universities_university_id" ON "saved_universities" USING btree ("university_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "session_userId_idx" ON "session" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "ix_sources_university_id" ON "sources" USING btree ("university_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "ix_task_categories_id" ON "task_categories" USING btree ("id" uuid_ops);--> statement-breakpoint
CREATE INDEX "ix_task_categories_name" ON "task_categories" USING btree ("name" text_ops);--> statement-breakpoint
CREATE INDEX "ix_task_types_category_id" ON "task_types" USING btree ("category_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "ix_task_types_id" ON "task_types" USING btree ("id" uuid_ops);--> statement-breakpoint
CREATE INDEX "ix_task_types_name" ON "task_types" USING btree ("name" text_ops);--> statement-breakpoint
CREATE INDEX "ix_tasks_id" ON "tasks" USING btree ("id" uuid_ops);--> statement-breakpoint
CREATE INDEX "ix_tasks_status" ON "tasks" USING btree ("status" text_ops);--> statement-breakpoint
CREATE INDEX "ix_tasks_type_id" ON "tasks" USING btree ("type_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "ix_universities_name" ON "universities" USING btree ("name" text_ops);--> statement-breakpoint
CREATE INDEX "ix_universities_university_group" ON "universities" USING btree ("university_group" text_ops);--> statement-breakpoint
CREATE INDEX "idx_universities_public_tags_gin" ON "universities" USING gin ("public_tags");--> statement-breakpoint
CREATE INDEX "idx_universities_internal_tags_gin" ON "universities" USING gin ("internal_tags");--> statement-breakpoint
CREATE INDEX "ix_universities_extra_data_id" ON "universities_extra_data" USING btree ("id" uuid_ops);--> statement-breakpoint
CREATE INDEX "ix_universities_extra_data_key" ON "universities_extra_data" USING btree ("key" text_ops);--> statement-breakpoint
CREATE INDEX "ix_universities_extra_data_university_id" ON "universities_extra_data" USING btree ("university_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "ix_ucm_id" ON "university_comment_mentions" USING btree ("id" uuid_ops);--> statement-breakpoint
CREATE INDEX "ix_ucm_comment_id" ON "university_comment_mentions" USING btree ("comment_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "ix_university_comments_id" ON "university_comments" USING btree ("id" uuid_ops);--> statement-breakpoint
CREATE INDEX "ix_university_comments_university_id" ON "university_comments" USING btree ("university_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "ix_university_edit_history_university_id" ON "university_edit_history" USING btree ("university_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "ix_university_edit_history_user_id" ON "university_edit_history" USING btree ("user_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "ix_university_edit_history_change_type" ON "university_edit_history" USING btree ("change_type" text_ops);--> statement-breakpoint
CREATE INDEX "ix_university_edit_history_created_at" ON "university_edit_history" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "ix_university_edit_history_entity_type" ON "university_edit_history" USING btree ("entity_type" text_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "ix_user_email" ON "user" USING btree ("email" text_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "ix_user_google_id" ON "user" USING btree ("google_id" text_ops);--> statement-breakpoint
CREATE INDEX "ix_user_roles_user_id" ON "user_roles" USING btree ("user_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "ix_user_roles_userid_role" ON "user_roles" USING btree ("user_id" uuid_ops,"role" text_ops);--> statement-breakpoint
CREATE INDEX "verification_identifier_idx" ON "verification" USING btree ("identifier");