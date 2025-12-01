import { sql, SQL } from "drizzle-orm";
import * as schema from "@/db/schema";
import { user } from "@/db/schema";

/**
 * Returns a SQL fragment that checks if a user has a pending survey.
 * A pending survey is one that:
 * Has a non-empty surveyId
 * Has a firstSurveySentAt timestamp
 * Has mailSent set to false
 * 
 * @param metadataColumn - The metadata column reference (e.g., schema.user.metadata)
 * @returns SQL fragment for use in WHERE clauses
 */
export function hasPendingSurvey(metadataColumn: typeof schema.user.metadata): SQL {
    return sql`
    EXISTS (
      SELECT 1 
      FROM jsonb_array_elements(${metadataColumn}->'surveys') elem 
      WHERE (elem->>'surveyId') IS NOT NULL 
        AND (elem->>'surveyId') <> '' 
        AND (elem->>'firstSurveySentAt') IS NOT NULL 
        AND (elem->>'mailSent')::boolean = false
    )
  `;
}