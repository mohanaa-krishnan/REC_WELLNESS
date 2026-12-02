/** Base URL of the REST API, e.g. http://192.168.1.20:4000/api/v1 for a physical phone. */
export const API_URL: string = (
  process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1'
).replace(/\/+$/, '');
