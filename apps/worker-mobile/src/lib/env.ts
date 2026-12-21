/**
 * Single source of truth for the Rozora backend base URL in `worker-mobile`.
 * Defaults to the deployed Render API so APKs built without EXPO_PUBLIC_API_URL
 * never fall back to `http://localhost:4000` on physical devices.
 */
export const API_BASE = (
  process.env.EXPO_PUBLIC_API_URL?.trim() || 'https://rozora-api.onrender.com'
).replace(/\/+$/, '');
