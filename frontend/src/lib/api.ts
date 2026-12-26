export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api';

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const token = typeof window !== 'undefined' ? localStorage.getItem('gp_token') : null;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options?.headers as Record<string, string>) || {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    cache: 'no-store',
  });
  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const err = await res.json();
      msg = err.error || msg;
    } catch {
      // ignore
    }
    throw new Error(msg);
  }
  return res.json();
}

export const api = {
  getHealth: () => request<any>('/health'),
  getDashboard: () => request<any>('/dashboard'),
  getMe: () => request<any>('/auth/me'),
  updateMe: (data: any) => request<any>('/auth/me', { method: 'PATCH', body: JSON.stringify(data) }),
  login: (identifier: string, password: string) =>
    request<any>('/auth/login', { method: 'POST', body: JSON.stringify({ identifier, email: identifier, password }) }),
  register: (payload: { name: string; email: string; password: string; targetPaper: 'DA' | 'CS'; city?: string }) =>
    request<any>('/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  logout: () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('gp_token');
      localStorage.removeItem('gp_user');
    }
  },

  getExams: () => request<any>('/exams'),
  getSyllabus: (params?: { paper?: string; version?: string }) => {
    const qs = new URLSearchParams(params as any).toString();
    return request<any>(`/syllabus${qs ? `?${qs}` : ''}`);
  },
  saveSyllabus: (doc: any) => request<any>('/syllabus', { method: 'POST', body: JSON.stringify(doc) }),

  getQuestions: (params?: Record<string, string>) => {
    const clean: Record<string, string> = {};
    Object.entries(params || {}).forEach(([k, v]) => {
      if (v) clean[k] = v;
    });
    const qs = new URLSearchParams(clean).toString();
    return request<any>(`/questions${qs ? `?${qs}` : ''}`);
  },
  createQuestion: (doc: any) => request<any>('/questions', { method: 'POST', body: JSON.stringify(doc) }),
  updateQuestion: (id: string, patch: any) =>
    request<any>(`/questions/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }),
  deleteQuestion: (id: string) => request<any>(`/questions/${id}`, { method: 'DELETE' }),

  getMockTests: (params?: Record<string, string>) => {
    const qs = new URLSearchParams(params || {}).toString();
    return request<any>(`/mock-tests${qs ? `?${qs}` : ''}`);
  },
  generateMockTest: (cfg: any) =>
    request<any>('/mock-tests/generate', { method: 'POST', body: JSON.stringify(cfg) }),

  startAttempt: (payload: any) =>
    request<any>('/attempts/start', { method: 'POST', body: JSON.stringify(payload) }),
  getAttempt: (attemptId: string) => request<any>(`/attempts/${attemptId}`),
  saveAttempt: (attemptId: string, payload: any) =>
    request<any>(`/attempts/${attemptId}/save`, { method: 'PATCH', body: JSON.stringify(payload) }),
  submitAttempt: (attemptId: string, payload?: any) =>
    request<any>(`/attempts/${attemptId}/submit`, { method: 'POST', body: JSON.stringify(payload || {}) }),

  getResults: () => request<any>('/results'),
  getResultDetail: (attemptId: string) => request<any>(`/results/${attemptId}`),

  getLeaderboard: (paper?: string) =>
    request<any>(`/leaderboard${paper && paper !== 'ALL' ? `?paper=${paper}` : ''}`),

  getBookmarks: () => request<any>('/bookmarks'),
  addBookmark: (questionId: string, note?: string) =>
    request<any>('/bookmarks', { method: 'POST', body: JSON.stringify({ questionId, note }) }),
  removeBookmark: (questionId: string) =>
    request<any>(`/bookmarks/${questionId}`, { method: 'DELETE' }),

  createReport: (questionId: string, reason: string) =>
    request<any>('/reports', { method: 'POST', body: JSON.stringify({ questionId, reason }) }),
  resolveReport: (reportId: string, status: string) =>
    request<any>(`/reports/${reportId}`, { method: 'PATCH', body: JSON.stringify({ status }) }),

  aiGenerate: (payload: any) =>
    request<any>('/ai/generate', { method: 'POST', body: JSON.stringify(payload) }),
  aiVerify: (payload: any) =>
    request<any>('/ai/verify', { method: 'POST', body: JSON.stringify(payload) }),
  aiSolve: (payload: any) =>
    request<any>('/ai/solve', { method: 'POST', body: JSON.stringify(payload) }),
  aiExplain: (payload: any) =>
    request<any>('/ai/explain', { method: 'POST', body: JSON.stringify(payload) }),

  getAdminOverview: () => request<any>('/admin/overview'),
  importCsv: (rows: any[], autoSolveMissing = true) =>
    request<any>('/admin/import-csv', { method: 'POST', body: JSON.stringify({ rows, autoSolveMissing }) }),
  importDoc: (payload: { filename: string; contentBase64: string; paper: string; examYear: number; subject: string; autoSolve: boolean; saveToDb?: boolean }) =>
    request<any>('/admin/import-doc', { method: 'POST', body: JSON.stringify(payload) }),
  updateExamConfig: (code: string, patch: any) =>
    request<any>(`/admin/exams/${code}`, { method: 'PATCH', body: JSON.stringify(patch) }),
};

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}m ${rem}s`;
}

export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds || 0));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
}
