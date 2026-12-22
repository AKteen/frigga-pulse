import apiClient from './client';

export async function fetchStats() {
  const res = await apiClient.get('/stats');
  return res.data.data;
}

export async function fetchEngineers() {
  const res = await apiClient.get('/users');
  return res.data.data.users;
}

export async function fetchIncidents(params = {}) {
  const cleanParams = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      cleanParams[key] = value;
    }
  }
  const res = await apiClient.get('/incidents', { params: cleanParams });
  return res.data.data;
}

export async function createIncident(payload) {
  const res = await apiClient.post('/incidents', payload);
  return res.data.data.incident;
}

export async function fetchIncidentById(id) {
  const res = await apiClient.get(`/incidents/${id}`);
  return res.data.data.incident;
}

export async function assignIncident(id, payload) {
  const res = await apiClient.patch(`/incidents/${id}/assign`, payload);
  return res.data.data.incident;
}

export async function updateIncidentStatus(id, payload) {
  const res = await apiClient.patch(`/incidents/${id}/status`, payload);
  return res.data.data.incident;
}

export async function fetchIncidentUpdates(id) {
  const res = await apiClient.get(`/incidents/${id}/updates`);
  return res.data.data.updates;
}

export async function addIncidentComment(id, message) {
  const res = await apiClient.post(`/incidents/${id}/updates`, { message });
  return res.data.data.update;
}
