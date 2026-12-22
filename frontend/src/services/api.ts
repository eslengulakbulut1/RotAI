const API_BASE_URL = 'http://localhost:5000/api';

export const getAuthToken = (): string | null => {
  return localStorage.getItem('kariyerium_token');
};

export const setAuthToken = (token: string | null) => {
  if (token) {
    localStorage.setItem('kariyerium_token', token);
  } else {
    localStorage.removeItem('kariyerium_token');
  }
};

async function request<T = any>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = getAuthToken();
  if (endpoint.startsWith('/cv/') && !token) {
    const error: any = new Error('CV işlemi için önce giriş yapın.');
    error.status = 401;
    throw error;
  }
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string> || {})
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  // If not FormData, default to application/json
  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers
  });

  const resJson = await response.json().catch(() => null);

  if (!response.ok) {
    const errorMsg = resJson?.message || `İstek başarısız oldu (HTTP ${response.status})`;
    const error: any = new Error(errorMsg);
    error.status = response.status;
    error.data = resJson;
    if (response.status === 401) {
      setAuthToken(null);
      window.dispatchEvent(new Event('kariyerium:unauthorized'));
    }
    throw error;
  }

  return resJson;
}

export const api = {
  auth: {
    login: async (email: string, password: string = 'password123') => {
      const res = await request('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password })
      });
      if (res.data?.token) {
        setAuthToken(res.data.token);
      }
      return res.data;
    },
    register: async (payload: any) => {
      const res = await request('/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      if (res.data?.token) {
        setAuthToken(res.data.token);
      }
      return res.data;
    },
    demoLogin: async (role: 'seeker' | 'employer') => {
      const res = await request(`/auth/demo/${role}`, { method: 'POST' });
      if (res.data?.token) setAuthToken(res.data.token);
      return res.data;
    },
    getMe: async () => {
      const res = await request('/auth/me');
      return res.data;
    }
  },
  cv: {
    upload: async (file: File) => {
      const formData = new FormData();
      formData.append('file', file);

      const res = await request('/cv/upload', {
        method: 'POST',
        body: formData
      });
      return res.data;
    },
    getLatest: async () => {
      const res = await request('/cv/latest');
      return res.data;
    },
    getAll: async () => {
      const res = await request('/cv');
      return res.data;
    },
    deleteFailed: async (id: string) => (await request(`/cv/${encodeURIComponent(id)}`, { method: 'DELETE' })).data,
    getById: async (id: string) => {
      const res = await request(`/cv/${id}`);
      return res.data;
    },
    reanalyze: async (id: string) => {
      const res = await request(`/cv/${id}/reanalyze`, {
        method: 'POST'
      });
      return res.data;
    }
  },
  jobs: {
    getAll: async () => {
      const res = await request('/jobs');
      return res.data;
    },
    getById: async (id: string) => {
      const res = await request(`/jobs/${id}`);
      return res.data;
    },
    getMine: async () => (await request('/jobs/mine')).data,
    create: async (payload: Record<string, unknown>) => (await request('/jobs', { method: 'POST', body: JSON.stringify(payload) })).data,
    update: async (id: string, payload: Record<string, unknown>) => (await request(`/jobs/${id}`, { method: 'PUT', body: JSON.stringify(payload) })).data,
    delete: async (id: string) => (await request(`/jobs/${id}`, { method: 'DELETE' })).data
  },
  skills: { getAll: async () => (await request('/skills')).data },
  profile: {
    get: async () => (await request('/profile')).data,
    generateCvSummary: async () => (await request('/profile/generate-cv-summary', { method: 'POST' })).data,
    update: async (payload: Record<string, unknown>) => (await request('/profile', { method: 'PUT', body: JSON.stringify(payload) })).data,
    uploadCompanyLogo: async (file: File) => { const form = new FormData(); form.append('file', file); return (await request('/companies/my/logo', { method: 'POST', body: form })).data; },
    getEducations: async () => (await request('/profile/educations')).data,
    createEducation: async (payload: Record<string, unknown>) => (await request('/profile/educations', { method: 'POST', body: JSON.stringify(payload) })).data,
    updateEducation: async (id: string, payload: Record<string, unknown>) => (await request(`/profile/educations/${id}`, { method: 'PUT', body: JSON.stringify(payload) })).data,
    deleteEducation: async (id: string) => (await request(`/profile/educations/${id}`, { method: 'DELETE' })).data,
    getExperiences: async () => (await request('/profile/experiences')).data,
    createExperience: async (payload: Record<string, unknown>) => (await request('/profile/experiences', { method: 'POST', body: JSON.stringify(payload) })).data,
    updateExperience: async (id: string, payload: Record<string, unknown>) => (await request(`/profile/experiences/${id}`, { method: 'PUT', body: JSON.stringify(payload) })).data,
    deleteExperience: async (id: string) => (await request(`/profile/experiences/${id}`, { method: 'DELETE' })).data,
    getProjects: async () => (await request('/profile/projects')).data,
    createProject: async (payload: Record<string, unknown>) => (await request('/profile/projects', { method: 'POST', body: JSON.stringify(payload) })).data,
    updateProject: async (id: string, payload: Record<string, unknown>) => (await request(`/profile/projects/${id}`, { method: 'PUT', body: JSON.stringify(payload) })).data,
    deleteProject: async (id: string) => (await request(`/profile/projects/${id}`, { method: 'DELETE' })).data,
    getSkills: async () => (await request('/profile/skills')).data,
    addSkill: async (name: string, level?: string) => (await request('/profile/skills', { method: 'POST', body: JSON.stringify({ name, level }) })).data,
    deleteSkill: async (id: string) => (await request(`/profile/skills/${id}`, { method: 'DELETE' })).data
  },
  applications: {
    getAll: async () => (await request('/applications')).data,
    getById: async (id: string) => (await request(`/applications/${id}`)).data,
    updateStatus: async (id: string, status: string) => (await request(`/applications/${id}/status`, { method: 'PUT', body: JSON.stringify({ status }) })).data,
    create: async (jobId: string, coverNote?: string) => (await request('/applications', { method: 'POST', body: JSON.stringify({ jobId, coverNote }) })).data,
    createInterview: async (id: string, questionCount: number, timeLimitMinutes: number) => (await request(`/applications/${id}/interviews`, { method: 'POST', body: JSON.stringify({ questionCount, timeLimitMinutes }) })).data,
    getInterviews: async (id: string) => (await request(`/applications/${id}/interviews`)).data
  },
  favorites: {
    getAll: async () => (await request('/favorites')).data,
    add: async (jobId: string) => (await request(`/favorites/${jobId}`, { method: 'POST' })).data,
    remove: async (jobId: string) => (await request(`/favorites/${jobId}`, { method: 'DELETE' })).data
  },
  matches: {
    getAll: async () => {
      const res = await request('/matches');
      return res.data;
    },
    getEmployerCandidates: async (jobId: string) => (await request(`/matches/employer/jobs/${jobId}/candidates`)).data,
    analyze: async (jobId: string) => {
      const res = await request(`/matches/${jobId}/analyze`, { method: 'POST' });
      return res.data;
    }
  },
  screening: {
    getSettings: async (jobId: string) => (await request(`/jobs/${jobId}/screening-settings`)).data,
    updateSettings: async (jobId: string, payload: { minimumMatchScore: number; technicalInterviewQuota: number }) =>
      (await request(`/jobs/${jobId}/screening-settings`, { method: 'PUT', body: JSON.stringify(payload) })).data,
    createPreview: async (jobId: string) => (await request(`/jobs/${jobId}/screening/preview`, { method: 'POST' })).data,
    getCandidates: async (jobId: string) => (await request(`/jobs/${jobId}/screening/candidates`)).data
  },
  interviews: {
    getMine: async () => (await request('/interviews/my')).data,
    getById: async (id: string) => (await request(`/interviews/${id}`)).data,
    start: async (id: string) => (await request(`/interviews/${id}/start`, { method: 'POST' })).data,
    startQuestion: async (id: string, questionId: string) => (await request(`/interviews/${id}/questions/${questionId}/start`, { method: 'POST' })).data,
    saveResponse: async (id: string, questionId: string, answer: string) => (await request(`/interviews/${id}/responses/${questionId}`, { method: 'PUT', body: JSON.stringify({ answer }) })).data,
    submit: async (id: string) => (await request(`/interviews/${id}/submit`, { method: 'POST' })).data,
    evaluate: async (id: string, employerScore: number | null, employerNotes: string | null, questionScores: Array<{ questionId: string; score: number }> = []) => (await request(`/interviews/${id}/evaluation`, { method: 'PATCH', body: JSON.stringify({ employerScore, employerNotes, questionScores }) })).data
  },
  agent: {
    getPreferences: async () => (await request('/agent/preferences')).data,
    updatePreferences: async (payload: object) => (await request('/agent/preferences', { method: 'PUT', body: JSON.stringify(payload) })).data,
    scan: async () => (await request('/agent/scan', { method: 'POST' })).data,
    getJobs: async (filters: { status?: string; minScore?: number } = {}) => {
      const params = new URLSearchParams();
      if (filters.status) params.set('status', filters.status);
      if (filters.minScore != null) params.set('minScore', String(filters.minScore));
      return (await request(`/agent/jobs${params.size ? `?${params.toString()}` : ''}`)).data;
    },
    apply: async (id: string, generatedCoverLetter?: string) => (await request(`/agent/jobs/${encodeURIComponent(id)}/apply`, { method: 'POST', body: JSON.stringify({ generatedCoverLetter }) })).data,
    approveApply: async (id: string, generatedCoverLetter?: string) => (await request(`/agent/jobs/${encodeURIComponent(id)}/approve-apply`, { method: 'POST', body: JSON.stringify({ generatedCoverLetter }) })).data,
    skip: async (id: string) => (await request(`/agent/jobs/${encodeURIComponent(id)}/skip`, { method: 'POST' })).data,
    createInterview: async (id: string) => (await request(`/agent/jobs/${encodeURIComponent(id)}/interview`, { method: 'POST' })).data
  },
  notifications: {
    getAll: async () => (await request('/notifications')).data,
    markRead: async (id: string) => (await request(`/notifications/${encodeURIComponent(id)}/read`, { method: 'PATCH' })).data,
    markAllRead: async () => (await request('/notifications/read-all', { method: 'PATCH' })).data
  },
  tailoredCVs: {
    getAll: async () => (await request('/tailored-cvs')).data,
    getById: async (id: string) => (await request(`/tailored-cvs/${encodeURIComponent(id)}`)).data,
    optimize: async (sourceCVId: string) => (await request('/tailored-cvs/optimize', { method: 'POST', body: JSON.stringify({ sourceCVId }) })).data,
    createForJob: async (jobId: string, sourceCVId: string) => (await request(`/tailored-cvs/job/${encodeURIComponent(jobId)}`, { method: 'POST', body: JSON.stringify({ sourceCVId }) })).data,
    createTemplate: async (sourceCVId: string, jobId?: string) => (await request('/tailored-cvs/template', { method: 'POST', body: JSON.stringify({ sourceCVId, ...(jobId ? { jobId } : {}) }) })).data,
    update: async (id: string, payload: { title?: string; content?: unknown }) =>
      (await request(`/tailored-cvs/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(payload) })).data,
    approve: async (id: string) => (await request(`/tailored-cvs/${encodeURIComponent(id)}/approve`, { method: 'POST' })).data,
    archive: async (id: string) => (await request(`/tailored-cvs/${encodeURIComponent(id)}/archive`, { method: 'POST' })).data
  }
};
