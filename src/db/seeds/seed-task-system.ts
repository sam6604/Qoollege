import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { randomUUID } from "crypto";

/**
 * Seed script for task categories and types
 * 
 * Categories and types are simplified - each category has exactly one task type with the same name.
 * This creates a 1:1 mapping for easier management.
 */

const TASK_CATEGORIES_AND_TYPES = [
  {
    name: "Applications & Essays",
    description:
      "Everything related to filling out applications, writing personal statements, supplemental essays, and submitting application materials to colleges.",
    config: { priority: "critical", color: "purple" },
  },
  {
    name: "Testing & Academics",
    description:
      "SAT/ACT prep and registration, AP exams, subject tests, transcript requests, grade management, and academic milestone tracking.",
    config: { priority: "high", color: "blue" },
  },
  {
    name: "Financial Aid & Scholarships",
    description:
      "FAFSA/CSS Profile completion, scholarship applications, financial aid document submissions, and aid package comparisons.",
    config: { priority: "high", color: "orange" },
  },
  {
    name: "Recommendations & Supporting Materials",
    description:
      "Requesting letters of recommendation, following up with recommenders, submitting portfolios, activity lists, resumes, and other supporting documents.",
    config: { priority: "medium", color: "green" },
  },
  {
    name: "Miscellaneous",
    description:
      "Any other tasks that don't fit the above categories (college visits, interviews, waitlist management, enrollment deposits, etc.).",
    config: { priority: "medium", color: "gray" },
  },
];

export async function seedTaskSystem() {
  try {
    console.log("🌱 Starting task system seed...");

    // Check if categories already exist
    const existingCategories = await db.select().from(schema.taskCategories);

    if (existingCategories.length > 0) {
      console.log(
        `⚠️  Found ${existingCategories.length} existing categories. Skipping seed to avoid duplicates.`
      );
      console.log("💡 To reseed, first delete existing categories and types from the database.");
      return;
    }

    const now = new Date().toISOString();
    const categoriesCreated: Array<{ id: string; name: string }> = [];
    const taskTypesCreated: Array<{ id: string; name: string; categoryId: string }> = [];

    // Create categories and their corresponding task types
    for (const item of TASK_CATEGORIES_AND_TYPES) {
      // Create category
      const categoryId = randomUUID();
      await db.insert(schema.taskCategories).values({
        id: categoryId,
        name: item.name,
        description: item.description,
        config: item.config,
        createdAt: now,
        updatedAt: now,
      });

      categoriesCreated.push({ id: categoryId, name: item.name });

      // Create corresponding task type with same name
      const taskTypeId = randomUUID();
      await db.insert(schema.taskTypes).values({
        id: taskTypeId,
        categoryId: categoryId,
        name: item.name, // Same name as category
        description: item.description, // Same description as category
        config: {}, // Task types don't need additional config since they match categories
        createdAt: now,
        updatedAt: now,
      });

      taskTypesCreated.push({ id: taskTypeId, name: item.name, categoryId });

      console.log(`✅ Created category and task type: "${item.name}"`);
    }

    console.log("\n📊 Seed Summary:");
    console.log(`   Categories created: ${categoriesCreated.length}`);
    console.log(`   Task types created: ${taskTypesCreated.length}`);
    console.log("\n✨ Task system seeded successfully!");

    return {
      categories: categoriesCreated,
      taskTypes: taskTypesCreated,
    };
  } catch (error) {
    console.error("❌ Error seeding task system:", error);
    throw error;
  }
}

// If running directly (not imported)
if (require.main === module) {
  seedTaskSystem()
    .then(() => {
      console.log("\n✅ Seed completed");
      process.exit(0);
    })
    .catch((error) => {
      console.error("\n❌ Seed failed:", error);
      process.exit(1);
    });
}
