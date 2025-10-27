export type ChangeType =
  | "UNIVERSITY_UPDATE"
  | "STATUS_CHANGE"
  | "PROGRAM_ADD"
  | "PROGRAM_UPDATE"
  | "PROGRAM_DELETE"
  | "ATHLETICS_ADD"
  | "ATHLETICS_UPDATE"
  | "ATHLETICS_DELETE"
  | "EXTRACURRICULARS_ADD"
  | "EXTRACURRICULARS_UPDATE"
  | "EXTRACURRICULARS_DELETE"
  | "PRICING_RULE_ADD"
  | "PRICING_RULE_UPDATE"
  | "PRICING_RULE_DELETE"
  | "FLAT_FEE_UPDATE"
  | "FLAT_FEE_DELETE";

export type EntityType =
  | "UNIVERSITY"
  | "PROGRAM"
  | "ATHLETICS"
  | "EXTRACURRICULAR"
  | "PRICING_RULE"
  | "FLAT_FEE_PRICING_RULE";

export interface FieldChange {
  old: any;
  new: any;
}

export interface UniversityHistoryEntry {
  id: string;
  universityId: string;
  userId: string;
  changeType: ChangeType;
  entityType: EntityType;
  entityId: string | null;
  fieldChanges: Record<string, FieldChange>;
  metadata: Record<string, any> | null;
  createdAt: string;
  // Populated from join
  userName?: string;
  userEmail?: string;
}

export interface HistoryFilters {
  changeType?: ChangeType;
  entityType?: EntityType;
  startDate?: string;
  endDate?: string;
  userId?: string;
}

export interface HistoryResponse {
  count: number;
  results: UniversityHistoryEntry[];
  page: number;
  totalPages: number;
  totalCount: number;
}

