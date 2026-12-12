import type { z } from 'zod';
import { ApiError } from './errors';

const BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4500';

// Set EXPO_PUBLIC_API_URL to use the real server; without it screens fall back to sample data.
export const LIVE_API = !!process.env.EXPO_PUBLIC_API_URL;

// Typed fetch: every response is parsed with a Zod schema before the UI sees it.
export async function apiGet<T extends z.ZodType>(path: string, schema: T, signal?: AbortSignal): Promise<z.infer<T>> {
  let res: Response;
  try {
    res = await fetch(`${BASE_URL}${path}`, { signal });
  } catch {
    throw new ApiError('offline');
  }
  if (res.status === 404 || res.status === 400) throw new ApiError('not_found');
  if (res.status === 429) throw new ApiError('rate_limited', undefined, Number(res.headers.get('retry-after')) || 30);
  if (!res.ok) throw new ApiError('server', `HTTP ${res.status}`);
  const parsed = schema.safeParse(await res.json());
  if (!parsed.success) throw new ApiError('invalid_data', parsed.error.message);
  return parsed.data;
}

export async function apiPost<T extends z.ZodType>(path: string, body: unknown, schema: T): Promise<z.infer<T>> {
  let res: Response;
  try {
    res = await fetch(`${BASE_URL}${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  } catch {
    throw new ApiError('offline');
  }
  if (!res.ok) throw new ApiError(res.status === 400 ? 'not_found' : 'server', `HTTP ${res.status}`);
  const parsed = schema.safeParse(await res.json());
  if (!parsed.success) throw new ApiError('invalid_data', parsed.error.message);
  return parsed.data;
}
