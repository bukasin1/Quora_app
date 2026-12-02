import { z } from 'zod';
import { notFound } from './errors';

const uuid = z.string().uuid();

/** Validates a route id; malformed ids are reported as not found. */
export function idParam(value: unknown, resource: string): string {
  const parsed = uuid.safeParse(value);
  if (!parsed.success) throw notFound(resource);
  return parsed.data;
}
