import type { Session } from '@supabase/supabase-js';

/**
 * Synchronously captures URL recovery parameters before Supabase client's
 * detectSessionInUrl mutates window.location.hash/search, and stores any
 * PASSWORD_RECOVERY auth event emitted before lazy-loaded routes mount.
 */

const initialHash = typeof window !== 'undefined' ? window.location.hash : '';
const initialSearch = typeof window !== 'undefined' ? window.location.search : '';
const initialPathname = typeof window !== 'undefined' ? window.location.pathname : '';

let capturedRecoverySession: Session | null = null;
let recoveryEventFired = false;
let capturedConsumed = false;

type RecoveryListener = (session: Session | null) => void;
const listeners = new Set<RecoveryListener>();

export function markRecoverySession(session: Session | null): void {
  capturedRecoverySession = session;
  recoveryEventFired = true;
  for (const listener of listeners) {
    try {
      listener(session);
    } catch {
      // Ignore subscriber errors
    }
  }
}

export function subscribeRecoveryEvent(listener: RecoveryListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function isRecoveryUrl(hash: string, search: string, pathname: string): boolean {
  const hashParams = new URLSearchParams(hash.replace(/^#/, ''));
  const searchParams = new URLSearchParams(search);

  const hashType = hashParams.get('type');
  const searchType = searchParams.get('type');

  if (hashType === 'recovery' || searchType === 'recovery') {
    return true;
  }

  if (hashParams.get('access_token') && hashType === 'recovery') {
    return true;
  }

  if (searchParams.get('token_hash') && searchType === 'recovery') {
    return true;
  }

  // Supabase PKCE flow sends ?code=... when redirecting from an email link
  if (searchParams.get('code') && (pathname === '/' || pathname === '/reset-password')) {
    return true;
  }

  // Supabase redirects expired/invalid email links with #error=...&error_code=otp_expired
  const error = hashParams.get('error') || searchParams.get('error') || '';
  const errorCode = hashParams.get('error_code') || searchParams.get('error_code') || '';
  const errorDesc = (
    hashParams.get('error_description') ||
    searchParams.get('error_description') ||
    ''
  ).toLowerCase();

  if (error || errorCode) {
    if (
      pathname === '/reset-password' ||
      errorCode === 'otp_expired' ||
      error === 'access_denied' ||
      errorDesc.includes('email link') ||
      errorDesc.includes('expired') ||
      errorDesc.includes('otp') ||
      errorDesc.includes('recovery')
    ) {
      return true;
    }
  }

  return false;
}

export function shouldRedirectToResetPassword(): boolean {
  if (typeof window === 'undefined') return false;
  const currentPath = window.location.pathname;
  if (currentPath === '/reset-password') return false;

  if (recoveryEventFired) return true;

  if (!capturedConsumed && isRecoveryUrl(initialHash, initialSearch, initialPathname)) {
    return true;
  }

  return isRecoveryUrl(window.location.hash, window.location.search, currentPath);
}

export function getCapturedRecoveryInput(): {
  hash: string;
  search: string;
  eventSession: Session | null;
  eventFired: boolean;
} {
  const liveHash = typeof window !== 'undefined' ? window.location.hash : '';
  const liveSearch = typeof window !== 'undefined' ? window.location.search : '';

  return {
    hash: liveHash || (!capturedConsumed ? initialHash : ''),
    search: liveSearch || (!capturedConsumed ? initialSearch : ''),
    eventSession: capturedRecoverySession,
    eventFired: recoveryEventFired,
  };
}

export function clearCapturedRecovery(): void {
  capturedConsumed = true;
  capturedRecoverySession = null;
  recoveryEventFired = false;
}
