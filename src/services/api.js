import { API_BASE_URL } from '../config.js';

const TOKEN_KEY = 'healthcare_tokens';
const USER_KEY = 'healthcare_user';

export function getStoredTokens() {
  try {
    return JSON.parse(localStorage.getItem(TOKEN_KEY)) || null;
  } catch {
    return null;
  }
}

export function setStoredTokens(tokens) {
  localStorage.setItem(TOKEN_KEY, JSON.stringify(tokens));
}

export function clearStoredAuth() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY)) || null;
  } catch {
    return null;
  }
}

export function setStoredUser(user) {
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

async function parseResponse(response) {
  const text = await response.text();
  let data = null;

  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }

  if (!response.ok) {
    const message =
      data?.detail ||
      data?.message ||
      data?.error ||
      (data && typeof data === 'object'
        ? Object.entries(data)
            .map(([key, value]) => `${key}: ${Array.isArray(value) ? value.join(', ') : value}`)
            .join(' | ')
        : data) ||
      `Request failed with ${response.status}`;
    throw new Error(message);
  }

  return data;
}

async function parseResponseBody(response) {
  const text = await response.text();
  try {
    return text ? JSON.parse(text) : null;
  } catch {
    return text;
  }
}

function buildRequestOptions(options, tokens) {
  const headers = new Headers(options.headers || {});

  if (!(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }

  if (tokens?.access) {
    headers.set('Authorization', `Bearer ${tokens.access}`);
  }

  return {
    ...options,
    headers,
    body:
      options.body && !(options.body instanceof FormData) && typeof options.body !== 'string'
        ? JSON.stringify(options.body)
        : options.body,
  };
}

async function refreshStoredTokens() {
  const tokens = getStoredTokens();
  if (!tokens?.refresh) return null;

  const response = await fetch(`${API_BASE_URL}/auth/token/refresh/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh: tokens.refresh }),
  });
  const data = await parseResponseBody(response);

  if (!response.ok || !data?.access) {
    clearStoredAuth();
    return null;
  }

  const nextTokens = {
    access: data.access,
    refresh: data.refresh || tokens.refresh,
  };
  setStoredTokens(nextTokens);
  return nextTokens;
}

function unwrapList(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.results)) return data.results;
  return data || [];
}

export async function apiRequest(path, options = {}) {
  const tokens = getStoredTokens();
  let response = await fetch(`${API_BASE_URL}${path}`, buildRequestOptions(options, tokens));

  if (response.status === 401 && !path.includes('/auth/')) {
    const refreshed = await refreshStoredTokens();
    if (refreshed) {
      response = await fetch(`${API_BASE_URL}${path}`, buildRequestOptions(options, refreshed));
    }
  }

  return parseResponse(response);
}

export const authApi = {
  register: (payload) => apiRequest('/auth/register/', { method: 'POST', body: payload }),
  login: (payload) => apiRequest('/auth/login/', { method: 'POST', body: payload }),
  refresh: (refresh) => apiRequest('/auth/token/refresh/', { method: 'POST', body: { refresh } }),
};

export const profileApi = {
  getDoctor: () => apiRequest('/doctors/profile/'),
  saveDoctor: (payload) => apiRequest('/doctors/profile/', { method: 'POST', body: payload }),
  updateDoctor: (payload) => apiRequest('/doctors/profile/', { method: 'PUT', body: payload }),
  listDoctors: ({ specialization = '', city = '' } = {}) => {
    const params = new URLSearchParams();
    if (specialization) params.set('specialization', specialization);
    if (city) params.set('city', city);
    const query = params.toString();
    return apiRequest(`/doctors/list/${query ? `?${query}` : ''}`).then(unwrapList);
  },
  getPatient: () => apiRequest('/patients/profile/'),
  savePatient: (payload) => apiRequest('/patients/profile/', { method: 'POST', body: payload }),
  updatePatient: (payload) => apiRequest('/patients/profile/', { method: 'PUT', body: payload }),
};

export const appointmentApi = {
  list: () => apiRequest('/appointments/').then(unwrapList),
  create: (payload) => apiRequest('/appointments/', { method: 'POST', body: payload }),
  updateStatus: (id, status) => apiRequest(`/appointments/${id}/status/`, { method: 'PATCH', body: { status } }),
  cancel: (id) => apiRequest(`/appointments/${id}/cancel/`, { method: 'PATCH' }),
};

export const reportApi = {
  symptoms: () => apiRequest('/reports/symptoms/').then(unwrapList),
  createSymptom: (payload) => apiRequest('/reports/symptoms/', { method: 'POST', body: payload }),
  list: () => apiRequest('/reports/').then(unwrapList),
  create: (payload) => apiRequest('/reports/', { method: 'POST', body: payload }),
};

export const analyticsApi = {
  alerts: () => apiRequest('/analytics/alerts/').then(unwrapList),
};

export const notificationApi = {
  list: () => apiRequest('/notifications/').then(unwrapList),
  markRead: (id) => apiRequest(`/notifications/${id}/read/`, { method: 'PATCH' }),
  markAllRead: () => apiRequest('/notifications/read-all/', { method: 'PATCH' }),
};

export const doctorSocialApi = {
  createReview: (payload) => apiRequest('/doctors/reviews/', { method: 'POST', body: payload }),
  eligibleForReview: () => apiRequest('/doctors/reviews/eligible/').then(unwrapList),
  listReviews: (doctorId) => apiRequest(`/doctors/${doctorId}/reviews/`).then(unwrapList),
  toggleFollow: (payload) => apiRequest('/doctors/follow/', { method: 'POST', body: payload }),
  followed: () => apiRequest('/doctors/follow/').then(unwrapList),
};

export const chatApi = {
  rooms: () => apiRequest('/chat/rooms/').then(unwrapList),
  createRoom: (payload) => apiRequest('/chat/rooms/', { method: 'POST', body: payload }),
  messages: (roomId) => apiRequest(`/chat/rooms/${roomId}/messages/`).then(unwrapList),
};

export const meetingApi = {
  list: () => apiRequest('/meetings/').then(unwrapList),
  create: (payload) => apiRequest('/meetings/', { method: 'POST', body: payload }),
  updateStatus: (id, status) => apiRequest(`/meetings/${id}/status/`, { method: 'PATCH', body: { status } }),
  startCall: (id) => apiRequest(`/meetings/${id}/call/`, { method: 'POST' }),
  rejectCall: (id) => apiRequest(`/meetings/${id}/reject-call/`, { method: 'POST' }),
};
