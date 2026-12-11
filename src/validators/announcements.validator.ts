import { z } from 'zod';
import { registry } from '../openapi.ts';
import { userSchema } from './auth.validator.ts';

const category = z.enum(['sale', 'service', 'job', 'other']);
const fields = z.object({
  title: z.string().trim().min(5).max(50).openapi({ example: 'Mountain bicycle' }),
  description: z.string().trim().min(10).openapi({ example: 'Mountain bicycle in good condition' }),
  price: z.number().positive().openapi({ example: 8000 }),
  category: category.openapi({ example: 'sale' }),
});
export const createSchema = registry.register('CreateAnnouncement', fields);
export const updateSchema = registry.register('UpdateAnnouncement', fields.partial().refine(data => Object.keys(data).length > 0, 'At least one field is required').openapi({ minProperties: 1 }));
export const idSchema = z.object({ id: z.coerce.number().int().positive().max(2147483647).openapi({ example: 1 }) });
export const querySchema = z.object({
  search: z.string().trim().optional(),
  sort: z.enum(['newest', 'oldest']).default('newest'),
  page: z.coerce.number().int().positive().max(214748365).default(1),
});
export const announcementSchema = registry.register('Announcement', fields.extend({
  id: z.number().int(), createdAt: z.iso.datetime(), updatedAt: z.iso.datetime(), user: userSchema,
}));
export const listSchema = registry.register('AnnouncementList', z.object({
  data: z.array(announcementSchema),
  pagination: z.object({ total: z.number().int(), page: z.number().int(), totalPages: z.number().int(), perPage: z.literal(10) }),
}));
export type CreateInput = z.infer<typeof createSchema>;
export type UpdateInput = z.infer<typeof updateSchema>;
export type ListQuery = z.infer<typeof querySchema>;
