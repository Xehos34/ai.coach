import { z } from 'zod';

export const sessionSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  status: z.enum(['scheduled', 'in_progress', 'completed', 'skipped', 'rescheduled']),
  day_name: z.string(),
  week_number: z.number(),
});

export const exerciseSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  muscle_group_primary: z.string(),
  video_url: z.string().url().nullable().optional(),
});

export const setSchema = z.object({
  id: z.string().uuid(),
  workout_exercise_id: z.string().uuid(),
  set_number: z.number(),
  weight_kg: z.number().nullable(),
  reps: z.number().nullable(),
  rpe: z.number().nullable(),
  completed: z.boolean(),
});

export type SessionDto = z.infer<typeof sessionSchema>;
export type ExerciseDto = z.infer<typeof exerciseSchema>;
export type SetDto = z.infer<typeof setSchema>;
