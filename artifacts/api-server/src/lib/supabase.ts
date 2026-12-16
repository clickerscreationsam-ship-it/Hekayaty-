import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.SUPABASE_URL || 'https://naxqsbyupqrljciubvyx.supabase.co';
const SUPABASE_ANON_KEY =
  process.env.SUPABASE_PUBLISHABLE_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5heHFzYnl1cHFybGpjaXVidnl4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTUyNDMxNzYsImV4cCI6MjExMDgxOTE3Nn0.BaRd-HZPjx0DrowZ_hBuCOyY2sJ-B9iteSGdJNFU9NM';
const SUPABASE_SERVICE_ROLE_KEY =
  process.env.SUPABASE_SECRET_KEY ||
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5heHFzYnl1cHFybGpjaXVidnl4Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc5NTI0MzE3NiwiZXhwIjoyMTEwODE5MTc2fQ.1CcbMsJGoU48F2w4v1TU7Kle3jq_Jyx-LU3HCTGPL0Y';

// Privileged Service-Role client for backend administration & entitlements
export const supabaseAdmin: SupabaseClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

// User-scoped client factory (RLS enforced based on user token)
export function createUserScopedClient(jwtToken: string): SupabaseClient {
  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: {
      headers: {
        Authorization: `Bearer ${jwtToken}`,
      },
    },
  });
}

/**
 * Splits large arrays into safe chunks for PostgREST `.in()` filters
 * to avoid URL length / parameter count limits.
 */
export function chunkArray<T>(items: readonly T[], chunkSize = 500): T[][] {
  const safeSize = Math.max(1, Math.floor(chunkSize));
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += safeSize) {
    chunks.push(items.slice(i, i + safeSize));
  }
  return chunks;
}

/**
 * Fetches all matching rows across PostgREST pages (capped at PostgREST's
 * 1,000-row per-request limit) without returning partial data on error.
 * Always supply a deterministic `.order(..., ...).order('id', ...)` in `buildPageQuery`.
 */
export async function fetchAllRows<T = any>(
  buildPageQuery: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: any }>,
  requestedPageSize = 1000
): Promise<{ data: T[]; error: any }> {
  const pageSize = Math.max(1, Math.min(1000, Math.floor(requestedPageSize)));
  const all: T[] = [];
  let from = 0;

  while (true) {
    const { data, error } = await buildPageQuery(from, from + pageSize - 1);
    if (error) {
      // Never return silently truncated partial pages as if they succeeded
      return { data: [], error };
    }
    const chunk = Array.isArray(data) ? data : [];
    all.push(...chunk);
    if (chunk.length < pageSize) {
      break;
    }
    from += pageSize;
  }

  return { data: all, error: null };
}

/**
 * Strict variant of `fetchAllRows` that throws on any database error so
 * callers cannot accidentally treat a failed query as an empty result.
 */
export async function fetchAllRowsOrThrow<T = any>(
  buildPageQuery: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: any }>,
  pageSize = 1000
): Promise<T[]> {
  const { data, error } = await fetchAllRows<T>(buildPageQuery, pageSize);
  if (error) {
    throw new Error(error?.message || 'Database pagination query failed');
  }
  return data;
}
