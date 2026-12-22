import axios from 'axios';

const rawApiUrl = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
const baseURL = rawApiUrl
  ? rawApiUrl.endsWith('/api')
    ? rawApiUrl
    : `${rawApiUrl}/api`
  : '/api';

const apiClient = axios.create({
  baseURL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
    // Custom header forces a CORS preflight on cross-origin requests, which the
    // server requires for mutations in production (CSRF defense-in-depth).
    'X-Requested-With': 'XMLHttpRequest',
  },
});

export default apiClient;
