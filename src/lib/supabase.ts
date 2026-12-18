import { createClient, type SupabaseClient } from '@supabase/supabase-js';

function stripWrappingQuotes(value: string): string {
  return value.trim().replace(/^["']+|["']+$/g, '').trim();
}

const rawUrl = stripWrappingQuotes(import.meta.env.VITE_SUPABASE_URL ?? '');
const rawAnonKey = stripWrappingQuotes(
  import.meta.env.VITE_SUPABASE_ANON_KEY ??
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ??
    ''
);

interface NormalizedSupabaseUrlResult {
  baseUrl: string;
  issue: string | null;
}

function normalizeSupabaseProjectUrl(value: string): NormalizedSupabaseUrlResult {
  if (!value) {
    return {
      baseUrl: '',
      issue: 'VITE_SUPABASE_URL is missing.',
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    return {
      baseUrl: '',
      issue:
        'VITE_SUPABASE_URL is not a valid URL. Set it to your Supabase Project URL (https://<project-ref>.supabase.co).',
    };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return {
      baseUrl: '',
      issue:
        'VITE_SUPABASE_URL must use https:// (or http:// for local Supabase).',
    };
  }

  const hostLower = parsed.hostname.toLowerCase();
  if (
    (hostLower === 'supabase.com' || hostLower === 'app.supabase.com') &&
    parsed.pathname.includes('/project/')
  ) {
    return {
      baseUrl: '',
      issue:
        'VITE_SUPABASE_URL is set to a Supabase Dashboard URL instead of your Project API URL (https://<project-ref>.supabase.co). Copy the Project URL from Supabase Settings → Data API.',
    };
  }

  // Always strip extra API paths (e.g. /auth/v1, /rest/v1), query strings, and hashes
  // so @supabase/supabase-js appends /auth/v1 and /rest/v1 cleanly onto the base origin.
  return {
    baseUrl: parsed.origin,
    issue: null,
  };
}

const normalizedUrl = normalizeSupabaseProjectUrl(rawUrl);

export const supabaseUrl = normalizedUrl.baseUrl;
export const supabaseAnonKey = rawAnonKey;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export function getSupabaseConfigIssue(): string | null {
  if (!rawUrl && !rawAnonKey) {
    return 'Supabase environment variables VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are not configured yet.';
  }
  if (normalizedUrl.issue) {
    return normalizedUrl.issue;
  }
  if (!supabaseAnonKey) {
    return 'VITE_SUPABASE_ANON_KEY is missing. Add your Supabase anon/publishable key.';
  }
  return null;
}

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

export function requireSupabase(): SupabaseClient {
  if (!supabase) {
    throw new Error(
      getSupabaseConfigIssue() || 'Supabase client is not configured.'
    );
  }
  return supabase;
}

export function getAuthRedirectUrl(): string {
  if (typeof window === 'undefined' || !window.location?.origin) {
    return '';
  }
  try {
    const parsed = new URL(window.location.origin);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.origin;
    }
  } catch {
    return '';
  }
  return '';
}
