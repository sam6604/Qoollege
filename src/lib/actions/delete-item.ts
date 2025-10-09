"use server";

import { db } from "@/db/db";
import { questions } from "@/db/schema";
import { eq, isNull } from "drizzle-orm";
import { tryCatch } from "@/lib/try-catch";

export interface DeleteItemResult {
  success: boolean;
  error?: string;
}

export async function deleteItem(id: string): Promise<DeleteItemResult> {
  // Soft delete by setting deletedAt timestamp
  const result = await tryCatch(
    db
      .update(questions)
      .set({ 
        deletedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      })
      .where(eq(questions.id, id))
  );

  if (result.error) {
    return {
      success: false,
      error: result.error.message || "Failed to delete item",
    };
  }

  return {
    success: true,
  };
}
