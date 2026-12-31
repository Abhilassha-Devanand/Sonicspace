import { z } from 'zod';

export const analyticsRangeQuerySchema = z.object({
  range: z.enum(['7d', '30d', '90d', 'all']).default('30d'),
  limit: z.coerce.number().int().min(1).max(25).default(10),
});

export const analyticsTrendsQuerySchema = z.object({
  range: z.enum(['7d', '30d', '90d', 'all']).default('30d'),
  granularity: z.enum(['day', 'week', 'month']).default('day'),
});
