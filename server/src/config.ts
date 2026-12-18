// All settings in one place.
// In a real company, secrets come from environment variables, never from code.
// The fallbacks below exist only so the project runs on your laptop.

export const config = {
  port: Number(process.env.PORT ?? 4000),
  isProduction: process.env.NODE_ENV === 'production',

  // Two DIFFERENT secrets: an access token can never be used as a refresh token.
  accessSecret: process.env.ACCESS_TOKEN_SECRET ?? 'dev-access-secret-change-me',
  refreshSecret: process.env.REFRESH_TOKEN_SECRET ?? 'dev-refresh-secret-change-me',

  accessTokenTtl: '60s', // short-lived: a stolen token is useless within a minute
  refreshTokenTtlMs: 7 * 24 * 60 * 60 * 1000, // 7 days, revocable (stored server-side)

  refreshCookieName: 'refreshToken',
} as const
