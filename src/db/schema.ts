import {
  pgTable,
  foreignKey,
  varchar,
  uuid,
  timestamp,
  index,
  uniqueIndex,
  unique,
  doublePrecision,
  boolean,
  integer,
  json,
  check,
  jsonb,
  primaryKey,
  pgEnum,
  text,
  date,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

import { relations } from "drizzle-orm";

export const subscriptionStatus = pgEnum("subscription_status", [
  "active",
  "canceled",
  "inactive",
]);

export const genderAllowed = pgEnum("gender_allowed", [
  "MALE",
  "FEMALE",
  "UNISEX",
]);

export const linkageType = pgEnum("linkage_type", ["GENERAL", "COUNSELOR"]);

export const difficulty = pgEnum("difficulty", ["EASY", "MEDIUM", "HARD"]);
export const invitationstatus = pgEnum("invitationstatus", [
  "PENDING",
  "ACCEPTED",
  "EXPIRED",
  "REJECTED",
]);
export const questionstatus = pgEnum("questionstatus", ["PUBLISHED", "DRAFT"]);
export const relationshiptype = pgEnum("relationshiptype", [
  "PARENT",
  "GUARDIAN",
  "OTHER",
]);
export const roletype = pgEnum("roletype", ["PARENT", "STUDENT"]);
export const subject = pgEnum("subject", ["MATH", "EBRW"]);
export const testtype = pgEnum("testtype", ["SAT", "ACT", "PSAT"]);
export const testvisibility = pgEnum("testvisibility", ["PUBLIC", "PRIVATE"]);
export const userteststatus = pgEnum("userteststatus", [
  "NOT_STARTED",
  "IN_PROGRESS",
  "COMPLETED",
  "EXPIRED",
]);

// Better-auth Tables

export const user = pgTable(
  "user",
  {
    // Better-auth core fields
    id: uuid().primaryKey().notNull(),
    name: varchar({ length: 255 }),
    email: varchar({ length: 255 }).notNull().unique(),
    emailVerified: boolean("email_verified").default(false).notNull(),
    image: varchar(),
    createdAt: timestamp("created_at", { mode: "string" })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { mode: "string" })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date().toISOString()),

    // Better-auth admin fields
    role: varchar("role"),
    banned: boolean("banned").default(false),
    banReason: varchar("ban_reason"),
    banExpires: timestamp("ban_expires"),

    // Existing custom fields
    isActive: boolean("is_active").default(true).notNull(),
    firstName: varchar("first_name", { length: 150 }),
    lastName: varchar("last_name", { length: 150 }),
    googleId: varchar("google_id"),
    hashedPassword: varchar("hashed_password"),
    dateOfBirth: varchar("date_of_birth"),
    gender: varchar({ length: 100 }),
    phoneNumber: varchar("phone_number", { length: 100 }),
    parentEmail: varchar("parent_email", { length: 255 }),
    about: varchar(),
    submittedAt: timestamp("submitted_at", { mode: "string" }),
    state: varchar().notNull().default(""),
    preference: varchar(),
    stripeCustomerId: varchar("stripe_customer_id"),
    stripeSubscriptionId: varchar("stripe_subscription_id"),
    stripeSubscriptionStatus: subscriptionStatus("stripe_subscription_status"),
    currentPeriodEnd: varchar("current_period_end"),
    subscriptionType: varchar("subscription_type"),
    phoneStatus: varchar("phone_status", { length: 50 }),
    currentGrade: integer("current_grade"),
    oneTimePurchases: varchar("one_time_purchases"),
    totalSpent: doublePrecision("total_spent"),
    isAffiliate: boolean("is_affiliate").default(false),
    metadata: jsonb("metadata"),
  },
  (table) => [
    uniqueIndex("ix_user_email").using(
      "btree",
      table.email.asc().nullsLast().op("text_ops")
    ),
    uniqueIndex("ix_user_google_id").using(
      "btree",
      table.googleId.asc().nullsLast().op("text_ops")
    ),
  ]
);

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at").notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    impersonatedBy: text("impersonated_by"),
  },
  (table) => [index("session_userId_idx").on(table.userId)]
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at"),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [index("account_userId_idx").on(table.userId)]
);

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [index("verification_identifier_idx").on(table.identifier)]
);

export const userRelations = relations(user, ({ many }) => ({
  sessions: many(session),
  accounts: many(account),
}));

export const sessionRelations = relations(session, ({ one }) => ({
  user: one(user, {
    fields: [session.userId],
    references: [user.id],
  }),
}));

export const accountRelations = relations(account, ({ one }) => ({
  user: one(user, {
    fields: [account.userId],
    references: [user.id],
  }),
}));

export const notificationEntityType = pgEnum("notification_entity_type", [
  "ADMIN_COLLEGE_COMMENT_REPLY",
  "ADMIN_COLLEGE_COMMENT_MENTION",
  "UNIVERSITY_ASSIGNED",
  "UNIVERSITY_UNASSIGNED",
  "TASK_ASSIGNED",
  "TASK_UPDATED",
  "TASK_COMPLETED",
  "TASK_OVERDUE",
  "TASK_DUE_SOON",
  "STAFF_INVITATION",
  "UNIVERSITY_APPROVED",
  "UNIVERSITY_REJECTED",
  "TEST_SHARED",
  "SYSTEM_ANNOUNCEMENT",
]);

export const chatMessage = pgTable(
  "chat_message",
  {
    content: varchar().notNull(),
    sender: varchar().notNull(),
    id: uuid().primaryKey().notNull(),
    createdAt: timestamp("created_at", { mode: "string" }).notNull(),
    userId: uuid("user_id"),
  },
  (table) => [
    index("ix_chat_message_user_id").using(
      "btree",
      table.userId.asc().nullsLast().op("uuid_ops")
    ),
    foreignKey({
      columns: [table.userId],
      foreignColumns: [user.id],
      name: "chat_message_user_id_fkey",
    }).onDelete("cascade"),
  ]
);

export const comments = pgTable(
  "comments",
  {
    id: uuid().primaryKey().notNull(),
    taskId: uuid("task_id").notNull(),
    authorId: uuid("author_id").notNull(),
    content: varchar().notNull(),
    createdAt: timestamp("created_at", { mode: "string" }).notNull(),
  },
  (table) => [
    index("ix_comments_id").using(
      "btree",
      table.id.asc().nullsLast().op("uuid_ops")
    ),
    index("ix_comments_task_id").using(
      "btree",
      table.taskId.asc().nullsLast().op("uuid_ops")
    ),
    foreignKey({
      columns: [table.authorId],
      foreignColumns: [user.id],
      name: "comments_author_id_fkey",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.taskId],
      foreignColumns: [tasks.id],
      name: "comments_task_id_fkey",
    }).onDelete("cascade"),
  ]
);

export const universityComments = pgTable(
  "university_comments",
  {
    id: uuid().primaryKey().notNull(),
    universityId: uuid("university_id").notNull(),
    authorId: uuid("author_id").notNull(),
    content: varchar().notNull(),
    createdAt: timestamp("created_at", { mode: "string" }).notNull(),
  },
  (table) => [
    index("ix_university_comments_id").using(
      "btree",
      table.id.asc().nullsLast().op("uuid_ops")
    ),
    index("ix_university_comments_university_id").using(
      "btree",
      table.universityId.asc().nullsLast().op("uuid_ops")
    ),
    foreignKey({
      columns: [table.authorId],
      foreignColumns: [user.id],
      name: "university_comments_author_id_fkey",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.universityId],
      foreignColumns: [universities.id],
      name: "university_comments_university_id_fkey",
    }).onDelete("cascade"),
  ]
);

export const universityCommentMentions = pgTable(
  "university_comment_mentions",
  {
    id: uuid().primaryKey().notNull(),
    commentId: uuid("comment_id").notNull(),
    mentionedUserId: uuid("mentioned_user_id").notNull(),
    mentionText: varchar("mention_text").notNull(),
    startIndex: integer("start_index"),
    endIndex: integer("end_index"),
    createdAt: timestamp("created_at", { mode: "string" }).notNull(),
  },
  (table) => [
    index("ix_ucm_id").using(
      "btree",
      table.id.asc().nullsLast().op("uuid_ops")
    ),
    index("ix_ucm_comment_id").using(
      "btree",
      table.commentId.asc().nullsLast().op("uuid_ops")
    ),
    foreignKey({
      columns: [table.commentId],
      foreignColumns: [universityComments.id],
      name: "ucm_comment_id_fkey",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.mentionedUserId],
      foreignColumns: [user.id],
      name: "ucm_mentioned_user_id_fkey",
    }).onDelete("cascade"),
  ]
);

export const flatFeePricingRules = pgTable(
  "flat_fee_pricing_rules",
  {
    id: uuid().primaryKey().notNull(),
    universityId: uuid("university_id").notNull(),
    designation: varchar({ length: 50 }),
    flatFeeInState: doublePrecision("flat_fee_in_state").notNull(),
    flatFeeOutOfState: doublePrecision("flat_fee_out_of_state").notNull(),
    createdAt: timestamp("created_at", { mode: "string" }).notNull(),
    updatedAt: timestamp("updated_at", { mode: "string" }),
  },
  (table) => [
    index("ix_flat_fee_pricing_rules_id").using(
      "btree",
      table.id.asc().nullsLast().op("uuid_ops")
    ),
    index("ix_flat_fee_pricing_rules_university_id").using(
      "btree",
      table.universityId.asc().nullsLast().op("uuid_ops")
    ),
    foreignKey({
      columns: [table.universityId],
      foreignColumns: [universities.id],
      name: "flat_fee_pricing_rules_university_id_fkey",
    }).onDelete("cascade"),
    unique("uq_university_designation_flat").on(
      table.universityId,
      table.designation
    ),
  ]
);

export const extracurriculars = pgTable(
  "extracurriculars",
  {
    id: uuid().primaryKey().notNull(),
    universityId: uuid("university_id").notNull(),
    title: varchar().notNull(),
  },
  (table) => [
    index("ix_extracurriculars_id").using(
      "btree",
      table.id.asc().nullsLast().op("uuid_ops")
    ),
    index("ix_extracurriculars_university_id").using(
      "btree",
      table.universityId.asc().nullsLast().op("uuid_ops")
    ),
    foreignKey({
      columns: [table.universityId],
      foreignColumns: [universities.id],
      name: "extracurriculars_university_id_fkey",
    }).onDelete("cascade"),
  ]
);

export const piqs = pgTable(
  "piqs",
  {
    id: uuid().primaryKey().notNull(),
    universityId: uuid("university_id"),
    programId: uuid("program_id"),
    question: varchar().notNull(),
    wordLimit: integer("word_limit"),
    isActive: boolean("is_active").notNull(),
    createdBy: uuid("created_by"),
    createdAt: timestamp("created_at", { mode: "string" }).notNull(),
    extraData: json("extra_data"),
  },
  (table) => [
    index("ix_piqs_id").using(
      "btree",
      table.id.asc().nullsLast().op("uuid_ops")
    ),
    foreignKey({
      columns: [table.createdBy],
      foreignColumns: [user.id],
      name: "piqs_created_by_fkey",
    }).onDelete("set null"),
    foreignKey({
      columns: [table.programId],
      foreignColumns: [programs.id],
      name: "piqs_program_id_fkey",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.universityId],
      foreignColumns: [universities.id],
      name: "piqs_university_id_fkey",
    }).onDelete("cascade"),
  ]
);

export const programs = pgTable(
  "programs",
  {
    id: uuid().primaryKey().notNull(),
    universityId: uuid("university_id").notNull(),
    title: varchar().notNull(),
    level: integer().notNull(),
    duration: varchar(),
    credits: integer(),
    cipCode: doublePrecision("cip_code"),
    pricingType: varchar("pricing_type", { length: 20 })
      .default("UNKNOWN")
      .notNull(),
    flatFeeInState: doublePrecision("flat_fee_in_state"),
    flatFeeOutOfState: doublePrecision("flat_fee_out_of_state"),
    isEstimated: boolean("is_estimated").default(false).notNull(),
  },
  (table) => [
    index("ix_programs_id").using(
      "btree",
      table.id.asc().nullsLast().op("uuid_ops")
    ),
    index("ix_programs_university_id").using(
      "btree",
      table.universityId.asc().nullsLast().op("uuid_ops")
    ),
    foreignKey({
      columns: [table.universityId],
      foreignColumns: [universities.id],
      name: "programs_university_id_fkey",
    }).onDelete("cascade"),
  ]
);

export const pricingRules = pgTable(
  "pricing_rules",
  {
    id: uuid().primaryKey().notNull(),
    universityId: uuid("university_id").notNull(),
    designation: varchar({ length: 50 }),
    costPerCreditInState: doublePrecision("cost_per_credit_in_state").notNull(),
    costPerCreditOutOfState: doublePrecision(
      "cost_per_credit_out_of_state"
    ).notNull(),
  },
  (table) => [
    index("ix_pricing_rules_id").using(
      "btree",
      table.id.asc().nullsLast().op("uuid_ops")
    ),
    foreignKey({
      columns: [table.universityId],
      foreignColumns: [universities.id],
      name: "pricing_rules_university_id_fkey",
    }).onDelete("cascade"),
    unique("uq_university_designation").on(
      table.universityId,
      table.designation
    ),
  ]
);

export const interest = pgTable(
  "interest",
  {
    id: uuid().primaryKey().notNull(),
    name: varchar().unique(),
  },
  (table) => [
    uniqueIndex("ix_interest_name_normalized").on(
      sql`LOWER(REGEXP_REPLACE(TRIM(name), '\\s+', ' ', 'g'))`
    ),
  ]
);

export const athletics = pgTable(
  "athletics",
  {
    id: uuid().primaryKey().notNull(),
    universityId: uuid("university_id").notNull(),
    title: varchar().notNull(),
    gender: varchar().notNull(),
    division: varchar().notNull(),
  },
  (table) => [
    index("ix_athletics_id").using(
      "btree",
      table.id.asc().nullsLast().op("uuid_ops")
    ),
    index("ix_athletics_university_id").using(
      "btree",
      table.universityId.asc().nullsLast().op("uuid_ops")
    ),
    index("ix_athletics_gender").using(
      "btree",
      table.gender.asc().nullsLast().op("text_ops")
    ),
    foreignKey({
      columns: [table.universityId],
      foreignColumns: [universities.id],
      name: "athletics_university_id_fkey",
    }).onDelete("cascade"),
  ]
);

export const highschool = pgTable("highschool", {
  name: varchar({ length: 150 }),
  city: varchar({ length: 150 }),
  state: varchar({ length: 150 }),
  type: varchar({ length: 150 }),
  website: varchar({ length: 150 }),
  id: uuid().primaryKey().notNull(),
});

export const piqSubmissions = pgTable(
  "piq_submissions",
  {
    id: uuid().primaryKey().notNull(),
    userId: uuid("user_id").notNull(),
    piqId: uuid("piq_id").notNull(),
    generationStatus: varchar("generation_status"),
  },
  (table) => [
    index("ix_piq_submissions_id").using(
      "btree",
      table.id.asc().nullsLast().op("uuid_ops")
    ),
    index("ix_piq_submissions_user_id").using(
      "btree",
      table.userId.asc().nullsLast().op("uuid_ops")
    ),
    foreignKey({
      columns: [table.piqId],
      foreignColumns: [piqs.id],
      name: "piq_submissions_piq_id_fkey",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.userId],
      foreignColumns: [user.id],
      name: "piq_submissions_user_id_fkey",
    }).onDelete("cascade"),
    check(
      "ck_piq_submission_status",
      sql`(generation_status)::text = ANY (ARRAY[('processing'::character varying)::text, ('complete'::character varying)::text, ('error'::character varying)::text])`
    ),
  ]
);

export const piqDrafts = pgTable(
  "piq_drafts",
  {
    id: uuid().primaryKey().notNull(),
    submissionId: uuid("submission_id").notNull(),
    content: varchar().notNull(),
    createdAt: timestamp("created_at", { mode: "string" }).notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.submissionId],
      foreignColumns: [piqSubmissions.id],
      name: "piq_drafts_submission_id_fkey",
    }).onDelete("cascade"),
  ]
);

export const recommendeduniversity = pgTable(
  "recommendeduniversity",
  {
    id: uuid().primaryKey().notNull(),
    recommendationId: uuid("recommendation_id").notNull(),
    universityId: uuid("university_id").notNull(),
    userScore: doublePrecision("user_score").notNull(),
    minScore: doublePrecision("min_score"),
    maxScore: doublePrecision("max_score"),
    acceptanceRate: doublePrecision("acceptance_rate"),
    extraData: jsonb("extra_data"),
    classification: varchar(),
    zone: varchar(),
  },
  (table) => [
    index("ix_recommendeduniversity_recommendation_id").using(
      "btree",
      table.recommendationId.asc().nullsLast().op("uuid_ops")
    ),
    foreignKey({
      columns: [table.recommendationId],
      foreignColumns: [recommendation.id],
      name: "recommendeduniversity_recommendation_id_fkey",
    }).onDelete("cascade"),
  ]
);

export const sources = pgTable(
  "sources",
  {
    id: uuid().primaryKey().notNull(),
    universityId: uuid("university_id").notNull(),
    field: varchar().notNull(),
    source: json(),
  },
  (table) => [
    index("ix_sources_university_id").using(
      "btree",
      table.universityId.asc().nullsLast().op("uuid_ops")
    ),
    foreignKey({
      columns: [table.universityId],
      foreignColumns: [universities.id],
      name: "sources_university_id_fkey",
    }).onDelete("cascade"),
  ]
);

export const taskCategories = pgTable(
  "task_categories",
  {
    id: uuid().primaryKey().notNull(),
    name: varchar({ length: 100 }).notNull(),
    description: varchar(),
    config: jsonb().notNull(),
    createdAt: timestamp("created_at", { mode: "string" }).notNull(),
    updatedAt: timestamp("updated_at", { mode: "string" }).notNull(),
  },
  (table) => [
    index("ix_task_categories_id").using(
      "btree",
      table.id.asc().nullsLast().op("uuid_ops")
    ),
    index("ix_task_categories_name").using(
      "btree",
      table.name.asc().nullsLast().op("text_ops")
    ),
  ]
);

export const questions = pgTable(
  "questions",
  {
    content: json(),
    testType: testtype("test_type").notNull(),
    subject: subject().notNull(),
    category: varchar({ length: 100 }),
    difficulty: difficulty().notNull(),
    userId: uuid("user_id"),
    tags: json(),
    status: questionstatus().notNull(),
    needsCal: boolean("needs_cal").notNull(),
    id: uuid().primaryKey().notNull(),
    createdAt: timestamp("created_at", { mode: "string" }).notNull(),
    updatedAt: timestamp("updated_at", { mode: "string" }).notNull(),
    deletedAt: timestamp("deleted_at", { mode: "string" }),
  },
  (table) => [
    foreignKey({
      columns: [table.userId],
      foreignColumns: [user.id],
      name: "questions_user_id_fkey",
    }).onDelete("set null"),
  ]
);

export const recommendation = pgTable(
  "recommendation",
  {
    id: uuid().primaryKey().notNull(),
    userId: uuid("user_id").notNull(),
    createdAt: timestamp("created_at", { mode: "string" }).notNull(),
    status: varchar().notNull(),
  },
  (table) => [
    index("ix_recommendation_status").using(
      "btree",
      table.status.asc().nullsLast().op("text_ops")
    ),
    index("ix_recommendation_user_status").using(
      "btree",
      table.status.asc().nullsLast().op("text_ops"),
      table.userId.asc().nullsLast().op("uuid_ops"),
      table.createdAt.asc().nullsLast().op("timestamp_ops")
    ),
    index("ix_recommendation_user_id").using(
      "btree",
      table.userId.asc().nullsLast().op("uuid_ops")
    ),
    foreignKey({
      columns: [table.userId],
      foreignColumns: [user.id],
      name: "recommendation_user_id_fkey",
    }).onDelete("cascade"),
  ]
);

export const tasks = pgTable(
  "tasks",
  {
    id: uuid().primaryKey().notNull(),
    title: varchar({ length: 255 }).notNull(),
    description: varchar(),
    typeId: uuid("type_id").notNull(),
    status: varchar({ length: 50 }).notNull(),
    assignedBy: uuid("assigned_by"),
    assignedTo: uuid("assigned_to"),
    universityId: uuid("university_id"),
    dueDate: timestamp("due_date", { mode: "string" }),
    isArchived: boolean("is_archived").default(false),
    archivedAt: timestamp("archived_at", { mode: "string" }),
    createdAt: timestamp("created_at", { mode: "string" }).notNull(),
    updatedAt: timestamp("updated_at", { mode: "string" }).notNull(),
  },
  (table) => [
    index("ix_tasks_id").using(
      "btree",
      table.id.asc().nullsLast().op("uuid_ops")
    ),
    index("ix_tasks_status").using(
      "btree",
      table.status.asc().nullsLast().op("text_ops")
    ),
    index("ix_tasks_type_id").using(
      "btree",
      table.typeId.asc().nullsLast().op("uuid_ops")
    ),
    // Composite index for counselor queries (assignedBy, assignedTo, status)
    index("ix_tasks_assigned_by_to_status").using(
      "btree",
      table.assignedBy.asc().nullsLast().op("uuid_ops"),
      table.assignedTo.asc().nullsLast().op("uuid_ops"),
      table.status.asc().nullsLast().op("text_ops")
    ),
    // Composite index for cron job queries (due_date + status)
    index("idx_tasks_due_status").using(
      "btree",
      table.dueDate.asc().nullsLast().op("timestamp_ops"),
      table.status.asc().nullsLast().op("text_ops")
    ),
    foreignKey({
      columns: [table.assignedBy],
      foreignColumns: [user.id],
      name: "tasks_assigned_by_fkey",
    }).onDelete("set null"),
    foreignKey({
      columns: [table.assignedTo],
      foreignColumns: [user.id],
      name: "tasks_assigned_to_fkey",
    }).onDelete("set null"),
    foreignKey({
      columns: [table.typeId],
      foreignColumns: [taskTypes.id],
      name: "tasks_type_id_fkey",
    }),
    foreignKey({
      columns: [table.universityId],
      foreignColumns: [universities.id],
      name: "tasks_university_id_fkey",
    }).onDelete("cascade"),
  ]
);

export const userContextQnas = pgTable(
  "user_context_qnas",
  {
    id: uuid().primaryKey().notNull(),
    piqSubmissionId: uuid("piq_submission_id").notNull(),
    question: varchar().notNull(),
    answer: varchar(),
    createdAt: timestamp("created_at", { mode: "string" }).notNull(),
    updatedAt: timestamp("updated_at", { mode: "string" }).notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.piqSubmissionId],
      foreignColumns: [piqSubmissions.id],
      name: "user_context_qnas_piq_submission_id_fkey",
    }).onDelete("cascade"),
  ]
);

export const tests = pgTable(
  "tests",
  {
    testType: testtype("test_type").notNull(),
    totalDuration: integer("total_duration"),
    config: json(),
    visibility: testvisibility().notNull(),
    id: uuid().primaryKey().notNull(),
    createdBy: uuid("created_by"),
    createdAt: timestamp("created_at", { mode: "string" }).notNull(),
    updatedAt: timestamp("updated_at", { mode: "string" }).notNull(),
    deletedAt: timestamp("deleted_at", { mode: "string" }),
  },
  (table) => [
    foreignKey({
      columns: [table.createdBy],
      foreignColumns: [user.id],
      name: "tests_created_by_fkey",
    }).onDelete("set null"),
  ]
);

export const universitiesExtraData = pgTable(
  "universities_extra_data",
  {
    id: uuid().primaryKey().notNull(),
    universityId: uuid("university_id").notNull(),
    key: varchar().notNull(),
    value: varchar().notNull(),
    createdAt: timestamp("created_at", { mode: "string" }).notNull(),
    updatedAt: timestamp("updated_at", { mode: "string" }),
  },
  (table) => [
    index("ix_universities_extra_data_id").using(
      "btree",
      table.id.asc().nullsLast().op("uuid_ops")
    ),
    index("ix_universities_extra_data_key").using(
      "btree",
      table.key.asc().nullsLast().op("text_ops")
    ),
    index("ix_universities_extra_data_university_id").using(
      "btree",
      table.universityId.asc().nullsLast().op("uuid_ops")
    ),
    foreignKey({
      columns: [table.universityId],
      foreignColumns: [universities.id],
      name: "universities_extra_data_university_id_fkey",
    }).onDelete("cascade"),
  ]
);

export const userRoles = pgTable(
  "user_roles",
  {
    id: uuid().primaryKey().notNull(),
    userId: uuid("user_id").notNull(),
    role: varchar().notNull(),
  },
  (table) => [
    index("ix_user_roles_user_id").using(
      "btree",
      table.userId.asc().nullsLast().op("uuid_ops")
    ),
    index("ix_user_roles_userid_role").using(
      "btree",
      table.userId.asc().nullsLast().op("uuid_ops"),
      table.role.asc().nullsLast().op("text_ops")
    ),
    foreignKey({
      columns: [table.userId],
      foreignColumns: [user.id],
      name: "user_roles_user_id_fkey",
    }).onDelete("cascade"),
  ]
);

export const work = pgTable(
  "work",
  {
    jobTitle: varchar("job_title", { length: 255 }).notNull(),
    employer: varchar({ length: 255 }).notNull(),
    jobDescription: varchar("job_description", { length: 1000 }),
    currentlyWorking: boolean("currently_working").notNull(),
    id: uuid().primaryKey().notNull(),
    ownerId: uuid("owner_id").notNull(),
    yearsOfExperience: varchar("years_of_experience", { length: 50 }),
  },
  (table) => [
    foreignKey({
      columns: [table.ownerId],
      foreignColumns: [user.id],
      name: "work_owner_id_fkey",
    }).onDelete("cascade"),
  ]
);

export const universities = pgTable(
  "universities",
  {
    id: uuid().primaryKey().notNull(),
    sCardId: integer("s_card_id").notNull(),
    name: varchar().notNull(),
    slug: varchar("slug").notNull().unique(),
    version: varchar(),
    website: varchar(),
    contactPhone: varchar("contact_phone"),
    contactEmail: varchar("contact_email"),
    genderAllowed: genderAllowed("gender_allowed").notNull().default("UNISEX"),
    logoUrl: varchar("logo_url"),
    bannerImageUrl: varchar("banner_image_url"),
    latitude: doublePrecision(),
    longitude: doublePrecision(),
    address: varchar(),
    city: varchar(),
    state: varchar(),
    region: varchar(),
    division: varchar(),
    ownership: varchar(),
    commonAppUrl: varchar("common_app_url"),
    institutionUrl: varchar("institution_url"),
    admissionRate: doublePrecision("admission_rate"),
    graduationRate: doublePrecision("graduation_rate"),
    earlyActionDeadline: varchar("early_action_deadline"),
    regularDeadline: varchar("regular_deadline"),
    transferDeadline: varchar("transfer_deadline"),
    satOptional: boolean("sat_optional").notNull(),
    satMin: integer("sat_min"),
    satAvg: integer("sat_avg"),
    satPerc25: integer("sat_perc25"),
    satPerc50: integer("sat_perc50"),
    satPerc75: integer("sat_perc75"),
    actMin: integer("act_min"),
    actAvg: integer("act_avg"),
    actPerc25: integer("act_perc25"),
    actPerc50: integer("act_perc50"),
    actPerc75: integer("act_perc75"),
    cgpaMin: doublePrecision("cgpa_min"),
    cgpaAvg: doublePrecision("cgpa_avg"),
    cgpaPerc25: doublePrecision("cgpa_perc25"),
    cgpaPerc50: doublePrecision("cgpa_perc50"),
    cgpaPerc75: doublePrecision("cgpa_perc75"),
    createdBy: uuid("created_by"),
    updatedBy: uuid("updated_by"),
    createdAt: timestamp("created_at", { mode: "string" }).notNull(),
    updatedAt: timestamp("updated_at", { mode: "string" }),
    assignedTo: uuid("assigned_to"),
    approvedBy: uuid("approved_by"),
    approvedAt: timestamp("approved_at", { mode: "string" }),
    status: varchar().default("DRAFT").notNull(),
    schoolSize: integer("school_size"),
    campusSetting: varchar("campus_setting"),
    isRigor: boolean("is_rigor").default(false).notNull(),
    universityGroup: varchar("university_group"),
    publicTags: jsonb("public_tags").$type<string[]>(),
    internalTags: jsonb("internal_tags").$type<string[]>(),
  },
  (table) => [
    index("ix_universities_name").using(
      "btree",
      table.name.asc().nullsLast().op("text_ops")
    ),
    index("ix_universities_university_group").using(
      "btree",
      table.universityGroup.asc().nullsLast().op("text_ops")
    ),
    // GIN indexes for JSONB tag columns - optimizes tag filtering queries
    index("idx_universities_public_tags_gin").using("gin", table.publicTags),
    index("idx_universities_internal_tags_gin").using(
      "gin",
      table.internalTags
    ),
    index("universities_slug_prefix_idx").using(
      "btree",
      table.slug.op("varchar_pattern_ops")
    ),
    foreignKey({
      columns: [table.approvedBy],
      foreignColumns: [user.id],
      name: "universities_approved_by_fkey",
    }).onDelete("set null"),
    foreignKey({
      columns: [table.assignedTo],
      foreignColumns: [user.id],
      name: "universities_assigned_to_fkey",
    }).onDelete("set null"),
    foreignKey({
      columns: [table.createdBy],
      foreignColumns: [user.id],
      name: "universities_created_by_fkey",
    }).onDelete("set null"),
    foreignKey({
      columns: [table.updatedBy],
      foreignColumns: [user.id],
      name: "universities_updated_by_fkey",
    }).onDelete("set null"),
    unique("universities_s_card_id_key").on(table.sCardId),
    unique("universities_slug_uidx").on(table.slug),
  ]
);

export const education = pgTable(
  "education",
  {
    graduationYear: integer("graduation_year"),
    cgpa: doublePrecision(),
    sat: doublePrecision(),
    act: doublePrecision(),
    currentlyStudying: boolean("currently_studying").notNull(),
    id: uuid().primaryKey().notNull(),
    ownerId: uuid("owner_id").notNull(),
    highschoolId: uuid("highschool_id").notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.highschoolId],
      foreignColumns: [highschool.id],
      name: "education_highschool_id_fkey",
    }),
    foreignKey({
      columns: [table.ownerId],
      foreignColumns: [user.id],
      name: "education_owner_id_fkey",
    }).onDelete("cascade"),
  ]
);

export const taskTypes = pgTable(
  "task_types",
  {
    id: uuid().primaryKey().notNull(),
    categoryId: uuid("category_id").notNull(),
    name: varchar({ length: 100 }).notNull(),
    description: varchar(),
    config: jsonb().notNull(),
    createdAt: timestamp("created_at", { mode: "string" }).notNull(),
    updatedAt: timestamp("updated_at", { mode: "string" }).notNull(),
  },
  (table) => [
    index("ix_task_types_category_id").using(
      "btree",
      table.categoryId.asc().nullsLast().op("uuid_ops")
    ),
    index("ix_task_types_id").using(
      "btree",
      table.id.asc().nullsLast().op("uuid_ops")
    ),
    index("ix_task_types_name").using(
      "btree",
      table.name.asc().nullsLast().op("text_ops")
    ),
    foreignKey({
      columns: [table.categoryId],
      foreignColumns: [taskCategories.id],
      name: "task_types_category_id_fkey",
    }),
  ]
);

export const testQuestions = pgTable(
  "test_questions",
  {
    testId: uuid("test_id").notNull(),
    questionId: uuid("question_id").notNull(),
    createdAt: timestamp("created_at", { mode: "string" }).notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.questionId],
      foreignColumns: [questions.id],
      name: "test_questions_question_id_fkey",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.testId],
      foreignColumns: [tests.id],
      name: "test_questions_test_id_fkey",
    }).onDelete("cascade"),
    primaryKey({
      columns: [table.testId, table.questionId],
      name: "test_questions_pkey",
    }),
  ]
);

export const userInterest = pgTable(
  "user_interest",
  {
    userId: uuid("user_id").notNull(),
    interestId: uuid("interest_id").notNull(),
    createdAt: timestamp("created_at", { mode: "string" }).notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.interestId],
      foreignColumns: [interest.id],
      name: "user_interest_interest_id_fkey",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.userId],
      foreignColumns: [user.id],
      name: "user_interest_user_id_fkey",
    }).onDelete("cascade"),
    index("ix_user_interest_user_id").using(
      "btree",
      table.userId.asc().nullsLast().op("uuid_ops")
    ),
    index("ix_user_interest_interest_id").using(
      "btree",
      table.interestId.asc().nullsLast().op("uuid_ops")
    ),
    primaryKey({
      columns: [table.userId, table.interestId],
      name: "user_interest_pkey",
    }),
  ]
);

export const userTests = pgTable(
  "user_tests",
  {
    finalScore: integer("final_score"),
    duration: integer(),
    status: userteststatus().notNull(),
    userId: uuid("user_id").notNull(),
    testId: uuid("test_id").notNull(),
    createdAt: timestamp("created_at", { mode: "string" }).notNull(),
    startedAt: timestamp("started_at", { mode: "string" }),
    finishedAt: timestamp("finished_at", { mode: "string" }),
    updatedAt: timestamp("updated_at", { mode: "string" }).notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.testId],
      foreignColumns: [tests.id],
      name: "user_tests_test_id_fkey",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.userId],
      foreignColumns: [user.id],
      name: "user_tests_user_id_fkey",
    }).onDelete("cascade"),
    primaryKey({
      columns: [table.userId, table.testId],
      name: "user_tests_pkey",
    }),
  ]
);

export const testResponses = pgTable(
  "test_responses",
  {
    response: json(),
    isCorrect: boolean("is_correct"),
    evaluationMetadata: json("evaluation_metadata"),
    evaluatedAt: timestamp("evaluated_at", { mode: "string" }),
    timeSpent: integer("time_spent"),
    userId: uuid("user_id").notNull(),
    testId: uuid("test_id").notNull(),
    questionId: uuid("question_id").notNull(),
    createdAt: timestamp("created_at", { mode: "string" }).notNull(),
    updatedAt: timestamp("updated_at", { mode: "string" }).notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.questionId],
      foreignColumns: [questions.id],
      name: "test_responses_question_id_fkey",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.testId],
      foreignColumns: [tests.id],
      name: "test_responses_test_id_fkey",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.userId],
      foreignColumns: [user.id],
      name: "test_responses_user_id_fkey",
    }).onDelete("cascade"),
    primaryKey({
      columns: [table.userId, table.testId, table.questionId],
      name: "test_responses_pkey",
    }),
  ]
);

export const linkedAccountInvitations = pgTable(
  "linked_account_invitations",
  {
    id: uuid().primaryKey().notNull(),
    inviterId: uuid("inviter_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    inviteeEmail: varchar("invitee_email", { length: 255 }).notNull(),
    inviteeName: varchar("invitee_name", { length: 255 }),
    token: varchar({ length: 255 }).notNull().unique(),
    status: invitationstatus().notNull().default("PENDING"),
    expiresAt: timestamp("expires_at", { mode: "string" }).notNull(),
    acceptedAt: timestamp("accepted_at", { mode: "string" }),
    createdAt: timestamp("created_at", { mode: "string" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("ix_linked_account_invitations_inviter_id").using(
      "btree",
      table.inviterId.asc().nullsLast().op("uuid_ops")
    ),
    index("ix_linked_account_invitations_token").using(
      "btree",
      table.token.asc().nullsLast().op("text_ops")
    ),
  ]
);

export const linkedAccountAccess = pgTable(
  "linked_account_access",
  {
    id: uuid().primaryKey().notNull(),
    linkedUserId: uuid("linked_user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    studentUserId: uuid("student_user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    linkageType: linkageType("linkage_type").notNull().default("GENERAL"),
    createdAt: timestamp("created_at", { mode: "string" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("ix_linked_account_access_linked_user_id").using(
      "btree",
      table.linkedUserId.asc().nullsLast().op("uuid_ops")
    ),
    index("ix_linked_account_access_student_user_id").using(
      "btree",
      table.studentUserId.asc().nullsLast().op("uuid_ops")
    ),
    // Composite index for counselor lookups (linkageType, linkedUserId)
    index("ix_linked_account_access_type_linked_user").using(
      "btree",
      table.linkageType.asc().nullsLast(),
      table.linkedUserId.asc().nullsLast().op("uuid_ops")
    ),
    unique("unique_linked_student_pair").on(
      table.linkedUserId,
      table.studentUserId
    ),
  ]
);

export const savedUniversities = pgTable(
  "saved_universities",
  {
    id: uuid().primaryKey().notNull(),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    universityId: uuid("university_id")
      .notNull()
      .references(() => universities.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { mode: "string" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("ix_saved_universities_user_id").using(
      "btree",
      table.userId.asc().nullsLast().op("uuid_ops")
    ),
    index("ix_saved_universities_university_id").using(
      "btree",
      table.universityId.asc().nullsLast().op("uuid_ops")
    ),
    unique("unique_user_university_saved").on(table.userId, table.universityId),
  ]
);

export const universityEditHistory = pgTable(
  "university_edit_history",
  {
    id: uuid().primaryKey().notNull(),
    universityId: uuid("university_id")
      .notNull()
      .references(() => universities.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    changeType: varchar("change_type").notNull(),
    entityType: varchar("entity_type").notNull(),
    entityId: varchar("entity_id"),
    fieldChanges: jsonb("field_changes").notNull(),
    metadata: jsonb("metadata"),
    createdAt: timestamp("created_at", { mode: "string" }).notNull(),
  },
  (table) => [
    index("ix_university_edit_history_university_id").using(
      "btree",
      table.universityId.asc().nullsLast().op("uuid_ops")
    ),
    index("ix_university_edit_history_user_id").using(
      "btree",
      table.userId.asc().nullsLast().op("uuid_ops")
    ),
    index("ix_university_edit_history_change_type").using(
      "btree",
      table.changeType.asc().nullsLast().op("text_ops")
    ),
    index("ix_university_edit_history_created_at").using(
      "btree",
      table.createdAt.asc().nullsLast()
    ),
    index("ix_university_edit_history_entity_type").using(
      "btree",
      table.entityType.asc().nullsLast().op("text_ops")
    ),
  ]
);

export const practiceQuestionDetails = pgTable(
  "practice_question_details",
  {
    practiceSessionId: uuid("practice_session_id")
      .references(() => tests.id, { onDelete: "cascade" })
      .notNull(),
    questionId: uuid("question_id")
      .references(() => questions.id, { onDelete: "cascade" })
      .notNull(),
    orderIndex: integer("order_index").notNull(),

    // User interaction
    userAnswer: json("user_answer").$type<number[]>(),
    isCorrect: boolean("is_correct"),
    isSkipped: boolean("is_skipped").notNull().default(false),

    // Reveal tracking
    hintRevealed: boolean("hint_revealed").notNull().default(false),
    explanationRevealed: boolean("explanation_revealed")
      .notNull()
      .default(false),
    answerRevealed: boolean("answer_revealed").notNull().default(false),

    // Timestamps
    servedAt: timestamp("served_at", { mode: "string" }).notNull(),
    answeredAt: timestamp("answered_at", { mode: "string" }),
    skippedAt: timestamp("skipped_at", { mode: "string" }),
    createdAt: timestamp("created_at", { mode: "string" }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.practiceSessionId, table.questionId] }),
    index("idx_practice_session_id").on(table.practiceSessionId),
    index("idx_practice_session_order").on(
      table.practiceSessionId,
      table.orderIndex
    ),
  ]
);

export const practiceSessions = pgTable(
  "practice_sessions",
  {
    id: uuid()
      .primaryKey()
      .references(() => tests.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .references(() => user.id, { onDelete: "cascade" })
      .notNull(),
    questionsServed: integer("questions_served").notNull().default(0),
    questionsAttempted: integer("questions_attempted").notNull().default(0),
    questionsCorrect: integer("questions_correct").notNull().default(0),
    questionsIncorrect: integer("questions_incorrect").notNull().default(0),
    questionsSkipped: integer("questions_skipped").notNull().default(0),
    completedAt: timestamp("completed_at", { mode: "string" }),
    createdAt: timestamp("created_at", { mode: "string" }).notNull(),
  },
  (table) => [index("idx_practice_user_id").on(table.userId)]
);

export const notifications = pgTable(
  "notifications",
  {
    id: uuid()
      .primaryKey()
      .notNull()
      .default(sql`gen_random_uuid()`),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    entityType: notificationEntityType("entity_type").notNull(),
    entityId: uuid("entity_id"), // ID of the entity (comment, task, university, etc.)
    actorId: uuid("actor_id").references(() => user.id, {
      onDelete: "set null",
    }), // User who triggered the notification
    title: varchar({ length: 255 }).notNull(),
    message: varchar({ length: 500 }),
    metadata: jsonb(), // Flexible field for entity-specific data
    isRead: boolean("is_read").default(false).notNull(),
    readAt: timestamp("read_at", { mode: "string" }),
    createdAt: timestamp("created_at", { mode: "string" })
      .defaultNow()
      .notNull(),
    createdAtDay: date("created_at_day").generatedAlwaysAs(
      sql`DATE_TRUNC('day', created_at)::date`
    ),
  },
  (table) => [
    index("idx_notifications_user_id").on(table.userId),
    index("idx_notifications_entity_type").on(table.entityType),
    index("idx_notifications_is_read").on(table.isRead),
    index("idx_notifications_user_read").on(table.userId, table.isRead),
    index("idx_notifications_created_at").on(table.createdAt.desc()),
    index("idx_notifications_entity_user_type").on(
      table.entityType,
      table.entityId,
      table.userId
    ),
    unique("unique_notification_per_entity_user").on(
      table.entityType,
      table.entityId,
      table.userId,
      table.createdAtDay
    ),
  ]
);