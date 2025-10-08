-- Current sql file was generated after introspecting the database
-- If you want to run this migration please uncomment this code before executing migrations
/*
CREATE TYPE "public"."difficulty" AS ENUM('EASY', 'MEDIUM', 'HARD');--> statement-breakpoint
CREATE TYPE "public"."invitationstatus" AS ENUM('PENDING', 'ACCEPTED', 'EXPIRED', 'REJECTED');--> statement-breakpoint
CREATE TYPE "public"."questionstatus" AS ENUM('PUBLISHED', 'DRAFT');--> statement-breakpoint
CREATE TYPE "public"."relationshiptype" AS ENUM('PARENT', 'GUARDIAN', 'OTHER');--> statement-breakpoint
CREATE TYPE "public"."roletype" AS ENUM('PARENT', 'STUDENT');--> statement-breakpoint
CREATE TYPE "public"."subject" AS ENUM('MATH', 'EBRW');--> statement-breakpoint
CREATE TYPE "public"."testtype" AS ENUM('SAT', 'ACT', 'PSAT');--> statement-breakpoint
CREATE TYPE "public"."testvisibility" AS ENUM('PUBLIC', 'PRIVATE');--> statement-breakpoint
CREATE TYPE "public"."userteststatus" AS ENUM('NOT_STARTED', 'IN_PROGRESS', 'COMPLETED', 'EXPIRED');--> statement-breakpoint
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
CREATE TABLE "extracurriculars" (
	"id" uuid PRIMARY KEY NOT NULL,
	"university_id" uuid NOT NULL,
	"title" varchar NOT NULL
);
--> statement-breakpoint
CREATE TABLE "parent_students" (
	"id" uuid PRIMARY KEY NOT NULL,
	"parent_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"relationship_type" "relationshiptype" NOT NULL,
	"is_primary" boolean NOT NULL,
	"created_at" timestamp NOT NULL,
	"relationship_invitation_id" uuid NOT NULL,
	CONSTRAINT "uq_parent_student" UNIQUE("parent_id","student_id")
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
CREATE TABLE "pricing_rules" (
	"id" uuid PRIMARY KEY NOT NULL,
	"university_id" uuid NOT NULL,
	"designation" varchar(50),
	"cost_per_credit_in_state" double precision NOT NULL,
	"cost_per_credit_out_of_state" double precision NOT NULL,
	CONSTRAINT "uq_university_designation" UNIQUE("university_id","designation")
);
--> statement-breakpoint
CREATE TABLE "interest" (
	"id" uuid PRIMARY KEY NOT NULL,
	"name" varchar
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
CREATE TABLE "highschool" (
	"name" varchar(150),
	"city" varchar(150),
	"state" varchar(150),
	"type" varchar(150),
	"website" varchar(150),
	"id" uuid PRIMARY KEY NOT NULL
);
--> statement-breakpoint
CREATE TABLE "parent_student_invitations" (
	"id" uuid PRIMARY KEY NOT NULL,
	"sender_id" uuid NOT NULL,
	"sender_role" "roletype" NOT NULL,
	"recipient_email" varchar NOT NULL,
	"recipient_first_name" varchar(150) NOT NULL,
	"recipient_last_name" varchar(150) NOT NULL,
	"invitation_code" varchar NOT NULL,
	"recipient_role" "roletype" NOT NULL,
	"status" "invitationstatus" NOT NULL,
	"created_at" timestamp NOT NULL,
	"expires_at" timestamp NOT NULL,
	"accepted_at" timestamp,
	"rejected_at" timestamp,
	"recipient_id" uuid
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
CREATE TABLE "piq_drafts" (
	"id" uuid PRIMARY KEY NOT NULL,
	"submission_id" uuid NOT NULL,
	"content" varchar NOT NULL,
	"created_at" timestamp NOT NULL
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
CREATE TABLE "questions" (
	"content" json,
	"test_type" "testtype" NOT NULL,
	"subject" "subject" NOT NULL,
	"category" varchar(100),
	"difficulty" "difficulty" NOT NULL,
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
CREATE TABLE "tasks" (
	"id" uuid PRIMARY KEY NOT NULL,
	"title" varchar(255) NOT NULL,
	"description" varchar,
	"type_id" uuid NOT NULL,
	"status" varchar(50) NOT NULL,
	"assigned_by" uuid NOT NULL,
	"assigned_to" uuid,
	"university_id" uuid,
	"created_at" timestamp NOT NULL,
	"updated_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user" (
	"email" varchar(255) NOT NULL,
	"is_active" boolean NOT NULL,
	"first_name" varchar(150),
	"last_name" varchar(150),
	"google_id" varchar,
	"id" uuid PRIMARY KEY NOT NULL,
	"hashed_password" varchar,
	"date_of_birth" varchar,
	"gender" varchar(100),
	"phone_number" varchar(100),
	"parent_email" varchar(255),
	"about" varchar,
	"submitted_at" timestamp,
	"state" varchar NOT NULL,
	"preference" varchar,
	"stripe_customer_id" varchar,
	"stripe_subscription_id" varchar,
	"stripe_subscription_status" varchar,
	"current_period_end" varchar,
	"subscription_type" varchar,
	"phone_status" varchar(50),
	"current_grade" integer,
	"one_time_purchases" varchar,
	"total_spent" double precision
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
CREATE TABLE "universities_extra_data" (
	"id" uuid PRIMARY KEY NOT NULL,
	"university_id" uuid NOT NULL,
	"key" varchar NOT NULL,
	"value" varchar NOT NULL,
	"created_at" timestamp NOT NULL,
	"updated_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "user_roles" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"role" varchar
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
CREATE TABLE "universities" (
	"id" uuid PRIMARY KEY NOT NULL,
	"s_card_id" integer NOT NULL,
	"name" varchar NOT NULL,
	"version" varchar,
	"website" varchar,
	"contact_phone" varchar,
	"contact_email" varchar,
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
	CONSTRAINT "universities_s_card_id_key" UNIQUE("s_card_id")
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
CREATE TABLE "test_questions" (
	"test_id" uuid NOT NULL,
	"question_id" uuid NOT NULL,
	"created_at" timestamp NOT NULL,
	CONSTRAINT "test_questions_pkey" PRIMARY KEY("test_id","question_id")
);
--> statement-breakpoint
CREATE TABLE "user_interest" (
	"user_id" uuid NOT NULL,
	"interest_id" uuid NOT NULL,
	"created_at" timestamp NOT NULL,
	CONSTRAINT "user_interest_pkey" PRIMARY KEY("user_id","interest_id")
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
ALTER TABLE "chat_message" ADD CONSTRAINT "chat_message_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "comments" ADD CONSTRAINT "comments_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "comments" ADD CONSTRAINT "comments_task_id_fkey" FOREIGN KEY ("task_id") REFERENCES "public"."tasks"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "counselor_students" ADD CONSTRAINT "counselor_students_counselor_id_fkey" FOREIGN KEY ("counselor_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "counselor_students" ADD CONSTRAINT "counselor_students_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "flat_fee_pricing_rules" ADD CONSTRAINT "flat_fee_pricing_rules_university_id_fkey" FOREIGN KEY ("university_id") REFERENCES "public"."universities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "extracurriculars" ADD CONSTRAINT "extracurriculars_university_id_fkey" FOREIGN KEY ("university_id") REFERENCES "public"."universities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "parent_students" ADD CONSTRAINT "parent_students_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "parent_students" ADD CONSTRAINT "parent_students_relationship_invitation_id_fkey" FOREIGN KEY ("relationship_invitation_id") REFERENCES "public"."parent_student_invitations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "parent_students" ADD CONSTRAINT "parent_students_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "piqs" ADD CONSTRAINT "piqs_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "piqs" ADD CONSTRAINT "piqs_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "public"."programs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "piqs" ADD CONSTRAINT "piqs_university_id_fkey" FOREIGN KEY ("university_id") REFERENCES "public"."universities"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "programs" ADD CONSTRAINT "programs_university_id_fkey" FOREIGN KEY ("university_id") REFERENCES "public"."universities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pricing_rules" ADD CONSTRAINT "pricing_rules_university_id_fkey" FOREIGN KEY ("university_id") REFERENCES "public"."universities"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "athletics" ADD CONSTRAINT "athletics_university_id_fkey" FOREIGN KEY ("university_id") REFERENCES "public"."universities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "parent_student_invitations" ADD CONSTRAINT "parent_student_invitations_recipient_id_fkey" FOREIGN KEY ("recipient_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "parent_student_invitations" ADD CONSTRAINT "parent_student_invitations_sender_id_fkey" FOREIGN KEY ("sender_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "piq_submissions" ADD CONSTRAINT "piq_submissions_piq_id_fkey" FOREIGN KEY ("piq_id") REFERENCES "public"."piqs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "piq_submissions" ADD CONSTRAINT "piq_submissions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "piq_drafts" ADD CONSTRAINT "piq_drafts_submission_id_fkey" FOREIGN KEY ("submission_id") REFERENCES "public"."piq_submissions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recommendeduniversity" ADD CONSTRAINT "recommendeduniversity_recommendation_id_fkey" FOREIGN KEY ("recommendation_id") REFERENCES "public"."recommendation"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sources" ADD CONSTRAINT "sources_university_id_fkey" FOREIGN KEY ("university_id") REFERENCES "public"."universities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recommendation" ADD CONSTRAINT "recommendation_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_assigned_by_fkey" FOREIGN KEY ("assigned_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_assigned_to_fkey" FOREIGN KEY ("assigned_to") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_type_id_fkey" FOREIGN KEY ("type_id") REFERENCES "public"."task_types"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_university_id_fkey" FOREIGN KEY ("university_id") REFERENCES "public"."universities"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_context_qnas" ADD CONSTRAINT "user_context_qnas_piq_submission_id_fkey" FOREIGN KEY ("piq_submission_id") REFERENCES "public"."piq_submissions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tests" ADD CONSTRAINT "tests_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "universities_extra_data" ADD CONSTRAINT "universities_extra_data_university_id_fkey" FOREIGN KEY ("university_id") REFERENCES "public"."universities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work" ADD CONSTRAINT "work_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "universities" ADD CONSTRAINT "universities_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "universities" ADD CONSTRAINT "universities_assigned_to_fkey" FOREIGN KEY ("assigned_to") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "universities" ADD CONSTRAINT "universities_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "universities" ADD CONSTRAINT "universities_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "education" ADD CONSTRAINT "education_highschool_id_fkey" FOREIGN KEY ("highschool_id") REFERENCES "public"."highschool"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "education" ADD CONSTRAINT "education_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_types" ADD CONSTRAINT "task_types_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "public"."task_categories"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "test_questions" ADD CONSTRAINT "test_questions_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "public"."questions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "test_questions" ADD CONSTRAINT "test_questions_test_id_fkey" FOREIGN KEY ("test_id") REFERENCES "public"."tests"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_interest" ADD CONSTRAINT "user_interest_interest_id_fkey" FOREIGN KEY ("interest_id") REFERENCES "public"."interest"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_interest" ADD CONSTRAINT "user_interest_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_tests" ADD CONSTRAINT "user_tests_test_id_fkey" FOREIGN KEY ("test_id") REFERENCES "public"."tests"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_tests" ADD CONSTRAINT "user_tests_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "test_responses" ADD CONSTRAINT "test_responses_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "public"."questions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "test_responses" ADD CONSTRAINT "test_responses_test_id_fkey" FOREIGN KEY ("test_id") REFERENCES "public"."tests"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "test_responses" ADD CONSTRAINT "test_responses_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ix_comments_id" ON "comments" USING btree ("id" uuid_ops);--> statement-breakpoint
CREATE INDEX "ix_comments_task_id" ON "comments" USING btree ("task_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "ix_counselor_students_counselor_id" ON "counselor_students" USING btree ("counselor_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "ix_counselor_students_id" ON "counselor_students" USING btree ("id" uuid_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "ix_counselor_students_student_id" ON "counselor_students" USING btree ("student_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "ix_flat_fee_pricing_rules_id" ON "flat_fee_pricing_rules" USING btree ("id" uuid_ops);--> statement-breakpoint
CREATE INDEX "ix_extracurriculars_id" ON "extracurriculars" USING btree ("id" uuid_ops);--> statement-breakpoint
CREATE INDEX "ix_parent_students_id" ON "parent_students" USING btree ("id" uuid_ops);--> statement-breakpoint
CREATE INDEX "ix_parent_students_parent_id" ON "parent_students" USING btree ("parent_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "ix_parent_students_relationship_invitation_id" ON "parent_students" USING btree ("relationship_invitation_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "ix_parent_students_student_id" ON "parent_students" USING btree ("student_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "ix_piqs_id" ON "piqs" USING btree ("id" uuid_ops);--> statement-breakpoint
CREATE INDEX "ix_programs_id" ON "programs" USING btree ("id" uuid_ops);--> statement-breakpoint
CREATE INDEX "ix_pricing_rules_id" ON "pricing_rules" USING btree ("id" uuid_ops);--> statement-breakpoint
CREATE INDEX "ix_athletics_id" ON "athletics" USING btree ("id" uuid_ops);--> statement-breakpoint
CREATE INDEX "ix_parent_student_invitations_id" ON "parent_student_invitations" USING btree ("id" uuid_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "ix_parent_student_invitations_invitation_code" ON "parent_student_invitations" USING btree ("invitation_code" text_ops);--> statement-breakpoint
CREATE INDEX "ix_parent_student_invitations_recipient_email" ON "parent_student_invitations" USING btree ("recipient_email" text_ops);--> statement-breakpoint
CREATE INDEX "ix_parent_student_invitations_recipient_id" ON "parent_student_invitations" USING btree ("recipient_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "ix_parent_student_invitations_sender_id" ON "parent_student_invitations" USING btree ("sender_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "ix_piq_submissions_id" ON "piq_submissions" USING btree ("id" uuid_ops);--> statement-breakpoint
CREATE INDEX "ix_task_categories_id" ON "task_categories" USING btree ("id" uuid_ops);--> statement-breakpoint
CREATE INDEX "ix_task_categories_name" ON "task_categories" USING btree ("name" text_ops);--> statement-breakpoint
CREATE INDEX "ix_recommendation_status" ON "recommendation" USING btree ("status" text_ops);--> statement-breakpoint
CREATE INDEX "ix_tasks_id" ON "tasks" USING btree ("id" uuid_ops);--> statement-breakpoint
CREATE INDEX "ix_tasks_status" ON "tasks" USING btree ("status" text_ops);--> statement-breakpoint
CREATE INDEX "ix_tasks_type_id" ON "tasks" USING btree ("type_id" uuid_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "ix_user_email" ON "user" USING btree ("email" text_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "ix_user_google_id" ON "user" USING btree ("google_id" text_ops);--> statement-breakpoint
CREATE INDEX "ix_universities_extra_data_id" ON "universities_extra_data" USING btree ("id" uuid_ops);--> statement-breakpoint
CREATE INDEX "ix_universities_extra_data_key" ON "universities_extra_data" USING btree ("key" text_ops);--> statement-breakpoint
CREATE INDEX "ix_universities_extra_data_university_id" ON "universities_extra_data" USING btree ("university_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "ix_universities_name" ON "universities" USING btree ("name" text_ops);--> statement-breakpoint
CREATE INDEX "ix_universities_university_group" ON "universities" USING btree ("university_group" text_ops);--> statement-breakpoint
CREATE INDEX "ix_task_types_category_id" ON "task_types" USING btree ("category_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "ix_task_types_id" ON "task_types" USING btree ("id" uuid_ops);--> statement-breakpoint
CREATE INDEX "ix_task_types_name" ON "task_types" USING btree ("name" text_ops);
*/