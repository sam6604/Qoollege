import { z } from "zod";

export const createTaskSchema = z.object({
    title: z.string(),
    description: z.string(),
    type_id: z.string(),
    status: z.string(),
    assigned_to: z.string(),
    due_date: z.string().optional(),
});

export type CreateTaskSchema = z.infer<typeof createTaskSchema>;