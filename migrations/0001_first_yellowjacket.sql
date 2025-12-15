CREATE TYPE "public"."linkage_type" AS ENUM('GENERAL', 'COUNSELOR');--> statement-breakpoint
DROP TABLE "counselor_students" CASCADE;--> statement-breakpoint
ALTER TABLE "linked_account_access" ADD COLUMN "linkage_type" "linkage_type" DEFAULT 'GENERAL' NOT NULL;