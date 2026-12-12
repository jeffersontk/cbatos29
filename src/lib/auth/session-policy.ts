export const SESSION_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;
export const SESSION_LIFETIME_MS = SESSION_MAX_AGE_SECONDS * 1000;

/** Shared by first login and renewal; the credential remains inaccessible to JS. */
export function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_MAX_AGE_SECONDS,
  };
}
