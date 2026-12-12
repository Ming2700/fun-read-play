/**
 * API 请求体校验（zod）
 * 所有写入类接口都必须先过这里，禁止直接把请求体塞进 SQL。
 */
import { z } from 'zod';

export const readerIdSchema = z
  .string()
  .min(8)
  .max(64)
  .regex(/^[a-z0-9-]+$/i, '只能包含字母、数字与连字符');

export const bookIdSchema = z.string().min(1).max(64).regex(/^[a-z0-9_-]+$/i);

export const chapterIndexSchema = z.coerce.number().int().min(1).max(1000);

export const progressInputSchema = z.object({
  bookId: bookIdSchema,
  chapterIdx: chapterIndexSchema,
  percent: z.coerce.number().min(0).max(1).default(0)
});

export const scoreInputSchema = z.object({
  gameId: z.string().min(1).max(64),
  roundId: z.string().min(8).max(64),
  score: z.coerce.number().int().min(0).max(10_000_000),
  difficulty: z.enum(['easy', 'normal', 'hard']).default('normal'),
  durationSec: z.coerce.number().int().min(0).max(86_400).optional(),
  meta: z.record(z.string(), z.unknown()).optional()
});

export type ProgressInput = z.infer<typeof progressInputSchema>;
export type ScoreInput = z.infer<typeof scoreInputSchema>;
