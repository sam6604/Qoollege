import { relations } from "drizzle-orm/relations";
import { user, chatMessage, comments, tasks, counselorStudents, universities, flatFeePricingRules, extracurriculars, parentStudents, parentStudentInvitations, piqs, programs, pricingRules, athletics, piqSubmissions, piqDrafts, recommendation, recommendeduniversity, sources, taskTypes, userContextQnas, tests, universitiesExtraData, userRoles, work, highschool, education, taskCategories, questions, testQuestions, interest, userInterest, userTests, testResponses } from "./schema";

export const chatMessageRelations = relations(chatMessage, ({one}) => ({
	user: one(user, {
		fields: [chatMessage.userId],
		references: [user.id]
	}),
}));

export const userRelations = relations(user, ({many}) => ({
	chatMessages: many(chatMessage),
	comments: many(comments),
	counselorStudents_counselorId: many(counselorStudents, {
		relationName: "counselorStudents_counselorId_user_id"
	}),
	counselorStudents_studentId: many(counselorStudents, {
		relationName: "counselorStudents_studentId_user_id"
	}),
	parentStudents_parentId: many(parentStudents, {
		relationName: "parentStudents_parentId_user_id"
	}),
	parentStudents_studentId: many(parentStudents, {
		relationName: "parentStudents_studentId_user_id"
	}),
	piqs: many(piqs),
	parentStudentInvitations_recipientId: many(parentStudentInvitations, {
		relationName: "parentStudentInvitations_recipientId_user_id"
	}),
	parentStudentInvitations_senderId: many(parentStudentInvitations, {
		relationName: "parentStudentInvitations_senderId_user_id"
	}),
	piqSubmissions: many(piqSubmissions),
	recommendations: many(recommendation),
	tasks_assignedBy: many(tasks, {
		relationName: "tasks_assignedBy_user_id"
	}),
	tasks_assignedTo: many(tasks, {
		relationName: "tasks_assignedTo_user_id"
	}),
	tests: many(tests),
	userRoles: many(userRoles),
	works: many(work),
	universities_approvedBy: many(universities, {
		relationName: "universities_approvedBy_user_id"
	}),
	universities_assignedTo: many(universities, {
		relationName: "universities_assignedTo_user_id"
	}),
	universities_createdBy: many(universities, {
		relationName: "universities_createdBy_user_id"
	}),
	universities_updatedBy: many(universities, {
		relationName: "universities_updatedBy_user_id"
	}),
	educations: many(education),
	userInterests: many(userInterest),
	userTests: many(userTests),
	testResponses: many(testResponses),
}));

export const commentsRelations = relations(comments, ({one}) => ({
	user: one(user, {
		fields: [comments.authorId],
		references: [user.id]
	}),
	task: one(tasks, {
		fields: [comments.taskId],
		references: [tasks.id]
	}),
}));

export const tasksRelations = relations(tasks, ({one, many}) => ({
	comments: many(comments),
	user_assignedBy: one(user, {
		fields: [tasks.assignedBy],
		references: [user.id],
		relationName: "tasks_assignedBy_user_id"
	}),
	user_assignedTo: one(user, {
		fields: [tasks.assignedTo],
		references: [user.id],
		relationName: "tasks_assignedTo_user_id"
	}),
	taskType: one(taskTypes, {
		fields: [tasks.typeId],
		references: [taskTypes.id]
	}),
	university: one(universities, {
		fields: [tasks.universityId],
		references: [universities.id]
	}),
}));

export const counselorStudentsRelations = relations(counselorStudents, ({one}) => ({
	user_counselorId: one(user, {
		fields: [counselorStudents.counselorId],
		references: [user.id],
		relationName: "counselorStudents_counselorId_user_id"
	}),
	user_studentId: one(user, {
		fields: [counselorStudents.studentId],
		references: [user.id],
		relationName: "counselorStudents_studentId_user_id"
	}),
}));

export const flatFeePricingRulesRelations = relations(flatFeePricingRules, ({one}) => ({
	university: one(universities, {
		fields: [flatFeePricingRules.universityId],
		references: [universities.id]
	}),
}));

export const universitiesRelations = relations(universities, ({one, many}) => ({
	flatFeePricingRules: many(flatFeePricingRules),
	extracurriculars: many(extracurriculars),
	piqs: many(piqs),
	programs: many(programs),
	pricingRules: many(pricingRules),
	athletics: many(athletics),
	sources: many(sources),
	tasks: many(tasks),
	universitiesExtraData: many(universitiesExtraData),
	user_approvedBy: one(user, {
		fields: [universities.approvedBy],
		references: [user.id],
		relationName: "universities_approvedBy_user_id"
	}),
	user_assignedTo: one(user, {
		fields: [universities.assignedTo],
		references: [user.id],
		relationName: "universities_assignedTo_user_id"
	}),
	user_createdBy: one(user, {
		fields: [universities.createdBy],
		references: [user.id],
		relationName: "universities_createdBy_user_id"
	}),
	user_updatedBy: one(user, {
		fields: [universities.updatedBy],
		references: [user.id],
		relationName: "universities_updatedBy_user_id"
	}),
}));

export const extracurricularsRelations = relations(extracurriculars, ({one}) => ({
	university: one(universities, {
		fields: [extracurriculars.universityId],
		references: [universities.id]
	}),
}));

export const parentStudentsRelations = relations(parentStudents, ({one}) => ({
	user_parentId: one(user, {
		fields: [parentStudents.parentId],
		references: [user.id],
		relationName: "parentStudents_parentId_user_id"
	}),
	parentStudentInvitation: one(parentStudentInvitations, {
		fields: [parentStudents.relationshipInvitationId],
		references: [parentStudentInvitations.id]
	}),
	user_studentId: one(user, {
		fields: [parentStudents.studentId],
		references: [user.id],
		relationName: "parentStudents_studentId_user_id"
	}),
}));

export const parentStudentInvitationsRelations = relations(parentStudentInvitations, ({one, many}) => ({
	parentStudents: many(parentStudents),
	user_recipientId: one(user, {
		fields: [parentStudentInvitations.recipientId],
		references: [user.id],
		relationName: "parentStudentInvitations_recipientId_user_id"
	}),
	user_senderId: one(user, {
		fields: [parentStudentInvitations.senderId],
		references: [user.id],
		relationName: "parentStudentInvitations_senderId_user_id"
	}),
}));

export const piqsRelations = relations(piqs, ({one, many}) => ({
	user: one(user, {
		fields: [piqs.createdBy],
		references: [user.id]
	}),
	program: one(programs, {
		fields: [piqs.programId],
		references: [programs.id]
	}),
	university: one(universities, {
		fields: [piqs.universityId],
		references: [universities.id]
	}),
	piqSubmissions: many(piqSubmissions),
}));

export const programsRelations = relations(programs, ({one, many}) => ({
	piqs: many(piqs),
	university: one(universities, {
		fields: [programs.universityId],
		references: [universities.id]
	}),
}));

export const pricingRulesRelations = relations(pricingRules, ({one}) => ({
	university: one(universities, {
		fields: [pricingRules.universityId],
		references: [universities.id]
	}),
}));

export const athleticsRelations = relations(athletics, ({one}) => ({
	university: one(universities, {
		fields: [athletics.universityId],
		references: [universities.id]
	}),
}));

export const piqSubmissionsRelations = relations(piqSubmissions, ({one, many}) => ({
	piq: one(piqs, {
		fields: [piqSubmissions.piqId],
		references: [piqs.id]
	}),
	user: one(user, {
		fields: [piqSubmissions.userId],
		references: [user.id]
	}),
	piqDrafts: many(piqDrafts),
	userContextQnas: many(userContextQnas),
}));

export const piqDraftsRelations = relations(piqDrafts, ({one}) => ({
	piqSubmission: one(piqSubmissions, {
		fields: [piqDrafts.submissionId],
		references: [piqSubmissions.id]
	}),
}));

export const recommendeduniversityRelations = relations(recommendeduniversity, ({one}) => ({
	recommendation: one(recommendation, {
		fields: [recommendeduniversity.recommendationId],
		references: [recommendation.id]
	}),
}));

export const recommendationRelations = relations(recommendation, ({one, many}) => ({
	recommendeduniversities: many(recommendeduniversity),
	user: one(user, {
		fields: [recommendation.userId],
		references: [user.id]
	}),
}));

export const sourcesRelations = relations(sources, ({one}) => ({
	university: one(universities, {
		fields: [sources.universityId],
		references: [universities.id]
	}),
}));

export const taskTypesRelations = relations(taskTypes, ({one, many}) => ({
	tasks: many(tasks),
	taskCategory: one(taskCategories, {
		fields: [taskTypes.categoryId],
		references: [taskCategories.id]
	}),
}));

export const userContextQnasRelations = relations(userContextQnas, ({one}) => ({
	piqSubmission: one(piqSubmissions, {
		fields: [userContextQnas.piqSubmissionId],
		references: [piqSubmissions.id]
	}),
}));

export const testsRelations = relations(tests, ({one, many}) => ({
	user: one(user, {
		fields: [tests.createdBy],
		references: [user.id]
	}),
	testQuestions: many(testQuestions),
	userTests: many(userTests),
	testResponses: many(testResponses),
}));

export const universitiesExtraDataRelations = relations(universitiesExtraData, ({one}) => ({
	university: one(universities, {
		fields: [universitiesExtraData.universityId],
		references: [universities.id]
	}),
}));

export const userRolesRelations = relations(userRoles, ({one}) => ({
	user: one(user, {
		fields: [userRoles.userId],
		references: [user.id]
	}),
}));

export const workRelations = relations(work, ({one}) => ({
	user: one(user, {
		fields: [work.ownerId],
		references: [user.id]
	}),
}));

export const educationRelations = relations(education, ({one}) => ({
	highschool: one(highschool, {
		fields: [education.highschoolId],
		references: [highschool.id]
	}),
	user: one(user, {
		fields: [education.ownerId],
		references: [user.id]
	}),
}));

export const highschoolRelations = relations(highschool, ({many}) => ({
	educations: many(education),
}));

export const taskCategoriesRelations = relations(taskCategories, ({many}) => ({
	taskTypes: many(taskTypes),
}));

export const testQuestionsRelations = relations(testQuestions, ({one}) => ({
	question: one(questions, {
		fields: [testQuestions.questionId],
		references: [questions.id]
	}),
	test: one(tests, {
		fields: [testQuestions.testId],
		references: [tests.id]
	}),
}));

export const questionsRelations = relations(questions, ({many}) => ({
	testQuestions: many(testQuestions),
	testResponses: many(testResponses),
}));

export const userInterestRelations = relations(userInterest, ({one}) => ({
	interest: one(interest, {
		fields: [userInterest.interestId],
		references: [interest.id]
	}),
	user: one(user, {
		fields: [userInterest.userId],
		references: [user.id]
	}),
}));

export const interestRelations = relations(interest, ({many}) => ({
	userInterests: many(userInterest),
}));

export const userTestsRelations = relations(userTests, ({one}) => ({
	test: one(tests, {
		fields: [userTests.testId],
		references: [tests.id]
	}),
	user: one(user, {
		fields: [userTests.userId],
		references: [user.id]
	}),
}));

export const testResponsesRelations = relations(testResponses, ({one}) => ({
	question: one(questions, {
		fields: [testResponses.questionId],
		references: [questions.id]
	}),
	test: one(tests, {
		fields: [testResponses.testId],
		references: [tests.id]
	}),
	user: one(user, {
		fields: [testResponses.userId],
		references: [user.id]
	}),
}));