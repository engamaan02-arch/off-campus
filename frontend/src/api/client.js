const RAW_API = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
export const API_BASE = RAW_API;

const TOKEN_KEY = 'offcampus_access_token';

export function getStoredToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setStoredToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore storage errors
  }
}

async function request(path, { method = 'GET', body, isFormData = false, token } = {}) {
  const authToken = token !== undefined ? token : getStoredToken();
  const headers = {};
  if (authToken) headers.Authorization = `Bearer ${authToken}`;
  if (body && !isFormData) headers['Content-Type'] = 'application/json';

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body ? (isFormData ? body : JSON.stringify(body)) : undefined,
  });

  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    const err = new Error(data?.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.code = data?.code;
    err.data = data;
    throw err;
  }
  return data;
}

export const api = {
  health: () => request('/api/health'),
  publicEvents: () => request('/api/public/events'),

  signup: (payload) => request('/api/auth/signup', { method: 'POST', body: payload }),
  login: (payload) => request('/api/auth/login', { method: 'POST', body: payload }),
  demoLogin: (role) => request('/api/auth/demo', { method: 'POST', body: { role } }),
  me: (token) => request('/api/me', { token }),

  updateProfile: (payload) => request('/api/profile', { method: 'PUT', body: payload }),
  uploadCollegeId: (formData) => request('/api/verifications/upload', { method: 'POST', body: formData, isFormData: true }),

  events: () => request('/api/events'),
  rsvpEvent: (eventId, action = 'confirm') =>
    request(`/api/events/${eventId}/rsvp`, { method: 'POST', body: { action } }),

  createEvent: (payload) => request('/api/organizer/events', { method: 'POST', body: payload }),
  updateEvent: (eventId, payload) => request(`/api/organizer/events/${eventId}`, { method: 'PATCH', body: payload }),
  eventRoster: (eventId) => request(`/api/organizer/events/${eventId}/roster`),
  toggleCheckin: (regId, checked_in) =>
    request(`/api/organizer/registrations/${regId}/checkin`, { method: 'PATCH', body: { checked_in } }),
  checkinByCode: (eventId, code) =>
    request(`/api/organizer/events/${eventId}/checkin-code`, { method: 'POST', body: { code } }),

  submitCafeApplication: (payload) =>
    request('/api/cafe-applications', { method: 'POST', body: payload }),
  myCafeApplication: () => request('/api/cafe-applications/me'),

  groups: () => request('/api/groups'),
  campuses: () => request('/api/campuses'),
  communities: () => request('/api/communities'),
  createCommunity: (payload) => request('/api/communities', { method: 'POST', body: payload }),
  toggleCommunityMembership: (communityId, action = 'join') =>
    request(`/api/communities/${communityId}/membership`, { method: 'POST', body: { action } }),
  groupMessages: (groupId) => request(`/api/groups/${groupId}/messages`),
  postMessage: (groupId, body, message_type = 'text') =>
    request(`/api/groups/${groupId}/messages`, { method: 'POST', body: { body, message_type } }),
  votePoll: (groupId, response) =>
    request(`/api/groups/${groupId}/poll`, { method: 'POST', body: { response } }),
  leaveGroup: (groupId) => request(`/api/groups/${groupId}/leave`, { method: 'POST' }),
  report: (payload) => request('/api/reports', { method: 'POST', body: payload }),

  adminOverview: () => request('/api/admin/overview'),
  reviewVerification: (id, decision, reason = '') =>
    request(`/api/admin/verifications/${id}/review`, { method: 'POST', body: { decision, reason } }),
  runMatching: (payload) => request('/api/admin/matching/run', { method: 'POST', body: payload }),
  updateReport: (id, status, admin_notes = '') =>
    request(`/api/admin/reports/${id}`, { method: 'PATCH', body: { status, admin_notes } }),

  adminCafeApplications: (status) =>
    request(`/api/admin/cafe-applications${status ? `?status=${encodeURIComponent(status)}` : ''}`),
  reviewCafeApplication: (id, status, review_notes = '') =>
    request(`/api/admin/cafe-applications/${id}`, { method: 'PATCH', body: { status, review_notes } }),
  provisionCafePartner: (payload) =>
    request('/api/admin/cafe-applications/provision', { method: 'POST', body: payload }),

  adminTeam: () => request('/api/admin/team'),
  promoteTeamMember: (payload) =>
    request('/api/admin/team/promote', { method: 'POST', body: payload }),
  updateTeamMemberRole: (userId, payload) =>
    request(`/api/admin/team/${userId}/role`, { method: 'PATCH', body: payload }),
};
