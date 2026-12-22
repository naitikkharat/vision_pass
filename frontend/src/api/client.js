const API_BASE = '/api/v1';

async function request(endpoint, options = {}) {
  const token = localStorage.getItem('access_token');
  const headers = {
    ...(options.headers || {}),
  };

  if (token && !headers['Authorization']) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  // Do not set Content-Type if sending FormData (browser sets boundary automatically)
  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  });

  if (response.status === 401) {
    localStorage.removeItem('access_token');
    localStorage.removeItem('user');
    window.dispatchEvent(new Event('auth:unauthorized'));
  }

  if (!response.ok) {
    let errorDetail = 'Request failed';
    try {
      const errJson = await response.json();
      errorDetail = errJson.detail || errorDetail;
    } catch (e) {
      errorDetail = response.statusText;
    }
    throw new Error(errorDetail);
  }

  // If response is a file download or blob
  const contentType = response.headers.get('content-type');
  if (contentType && (contentType.includes('text/csv') || contentType.includes('spreadsheetml') || contentType.includes('octet-stream'))) {
    return response.blob();
  }

  return response.json();
}

export const api = {
  // Auth
  login: (username, password) =>
    request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),
  getMe: () => request('/auth/me'),

  // Overview & Attendance
  getOverview: (dateStr) =>
    request(`/attendance/overview${dateStr ? `?target_date=${dateStr}` : ''}`),
  getLiveEvents: (limit = 25) =>
    request(`/attendance/live?limit=${limit}`),
  getDailySummary: (dateStr, department, status) => {
    const params = new URLSearchParams();
    if (dateStr) params.append('record_date', dateStr);
    if (department) params.append('department', department);
    if (status) params.append('status_filter', status);
    return request(`/attendance/daily-summary?${params.toString()}`);
  },
  getEvents: (filters = {}) => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') params.append(k, v);
    });
    return request(`/attendance/events?${params.toString()}`);
  },
  correctAttendance: (payload) =>
    request('/attendance/correct', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Employees
  getEmployees: (department, activeOnly = false) => {
    const params = new URLSearchParams();
    if (department) params.append('department', department);
    if (activeOnly) params.append('active_only', 'true');
    return request(`/employees?${params.toString()}`);
  },
  createEmployee: (empData) =>
    request('/employees', {
      method: 'POST',
      body: JSON.stringify(empData),
    }),
  updateEmployee: (id, empData) =>
    request(`/employees/${id}`, {
      method: 'PUT',
      body: JSON.stringify(empData),
    }),
  enrollFace: (id, formData) =>
    request(`/employees/${id}/enroll-face`, {
      method: 'POST',
      body: formData,
    }),
  deleteBiometrics: (id, reason) => {
    const formData = new FormData();
    formData.append('reason', reason || 'Retention policy deletion');
    return request(`/employees/${id}/biometrics`, {
      method: 'DELETE',
      body: formData,
    });
  },

  // Cameras
  getCameras: () => request('/cameras'),
  createCamera: (camData) =>
    request('/cameras', {
      method: 'POST',
      body: JSON.stringify(camData),
    }),
  updateCamera: (id, camData) =>
    request(`/cameras/${id}`, {
      method: 'PUT',
      body: JSON.stringify(camData),
    }),
  startCamera: (id) =>
    request(`/cameras/${id}/start`, { method: 'POST' }),
  stopCamera: (id) =>
    request(`/cameras/${id}/stop`, { method: 'POST' }),
  uploadCameraVideo: (id, formData) =>
    request(`/cameras/${id}/upload-video`, {
      method: 'POST',
      body: formData,
    }),
  getCameraOutages: () => request('/cameras/outages/history'),

  // Shifts
  getShifts: () => request('/shifts'),
  createShift: (shiftData) =>
    request('/shifts', {
      method: 'POST',
      body: JSON.stringify(shiftData),
    }),
  updateShift: (id, shiftData) =>
    request(`/shifts/${id}`, {
      method: 'PUT',
      body: JSON.stringify(shiftData),
    }),

  // Manual Review Queue
  getReviews: (status = 'PENDING') =>
    request(`/reviews?status=${status}`),
  resolveReview: (id, payload) =>
    request(`/reviews/${id}/resolve`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Audit Logs
  getAuditLogs: (filters = {}) => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v) params.append(k, v);
    });
    return request(`/audit/logs?${params.toString()}`);
  },

  // Export URLs
  getDailyExportUrl: (format = 'csv', dateStr = '') => {
    const query = dateStr ? `?record_date=${dateStr}` : '';
    return `/api/v1/export/daily-summary/${format}${query}`;
  },
  getEventsExportUrl: (format = 'csv', filters = {}) => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v) params.append(k, v);
    });
    return `/api/v1/export/events/${format}?${params.toString()}`;
  },
};
