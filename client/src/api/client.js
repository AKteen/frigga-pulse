import axios from 'axios';

const apiClient = axios.create({
  baseURL: '/api',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
    // Custom header forces a CORS preflight on cross-origin requests, which the
    // server requires for mutations in production (CSRF defense-in-depth).
    'X-Requested-With': 'XMLHttpRequest',
  },
});

export default apiClient;
