import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

const api = axios.create({
  baseURL: API_URL,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
}, (error) => Promise.reject(error));

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && !error.config?.skipAuthRedirect) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.reload();
    }
    return Promise.reject(error);
  }
);

export const loginRequest = (data) => api.post('/auth/login', data, { skipAuthRedirect: true });
export const registerRequest = (data) => api.post('/auth/register', data, { skipAuthRedirect: true });

export const fetchReports = (entityName, signal) => {
  const params = entityName ? { entityName } : {};
  return api.get('/reports', { params, signal });
};

export const createReport = (data) => api.post('/reports', data);
export const updateReport = (id, data) => api.put(`/reports/${id}`, data);
export const deleteReport = (id) => api.delete(`/reports/${id}`);

export const runReportPreview = (config, signal) => api.post('/reports/run', config, { signal });
export const runSavedReport = (id, signal) => api.get(`/reports/${id}/run`, { signal });

export const fetchActivity = (limit = 50, signal) => api.get('/activity', { params: { limit }, signal });
export const fetchActivityStats = (signal) => api.get('/activity/stats', { signal });

export default api;
