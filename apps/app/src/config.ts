/**
 * API base URL. Set `EXPO_PUBLIC_API_URL` at build time for devices and deployed builds;
 * the default targets the local development API.
 */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000').replace(
  /\/$/,
  '',
);
