import {
  Activity,
  AlarmItem,
  Comment,
  DashboardSummary,
  NotificationItem,
  Task,
  TimeLogEntry,
  User,
  Workspace,
} from './types';

const TOKEN_KEY = 'taskapp_jwt_token';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  register: (payload: { name: string; email: string; password: string }) =>
    request<{ token: string; user: User }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  login: (payload: { email: string; password: string }) =>
    request<{ token: string; user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  me: () => request<{ user: User }>('/api/auth/me'),
  updateProfile: (payload: Record<string, unknown>) =>
    request<{ user: User }>('/api/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  getUsers: () => request<{ users: User[] }>('/api/users'),
  getAdminOverview: () =>
    request<{ users: User[]; workspaces: Workspace[]; totalTasks: number }>('/api/admin/overview'),
  updateUserRole: (id: string, role: 'admin' | 'member') =>
    request<{ user: User }>(`/api/admin/users/${id}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    }),
  getWorkspaces: () => request<{ workspaces: Workspace[] }>('/api/workspaces'),
  createWorkspace: (payload: { name: string; description: string }) =>
    request<{ workspace: Workspace }>('/api/workspaces', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  addWorkspaceMember: (workspaceId: string, email: string) =>
    request<{ workspace: Workspace }>(`/api/workspaces/${workspaceId}/members`, {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),
  removeWorkspaceMember: (workspaceId: string, userId: string) =>
    request<{ workspace: Workspace }>(`/api/workspaces/${workspaceId}/members/${userId}`, {
      method: 'DELETE',
    }),
  getTasks: (params: Record<string, string>) => {
    const qs = new URLSearchParams(params).toString();
    return request<{ tasks: Task[] }>(`/api/tasks${qs ? `?${qs}` : ''}`);
  },
  getTaskDetail: (id: string) =>
    request<{ task: Task; comments: Comment[]; activities: Activity[] }>(`/api/tasks/${id}`),
  createTask: (payload: Record<string, unknown>) =>
    request<{ task: Task }>('/api/tasks', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateTask: (id: string, payload: Record<string, unknown>) =>
    request<{ task: Task; spawnedRecurringTask: Task | null }>(`/api/tasks/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteTask: (id: string) =>
    request<{ ok: boolean }>(`/api/tasks/${id}`, { method: 'DELETE' }),
  addComment: (taskId: string, body: string) =>
    request<{ comment: Comment }>(`/api/tasks/${taskId}/comments`, {
      method: 'POST',
      body: JSON.stringify({ body }),
    }),
  getDashboard: () => request<DashboardSummary>('/api/dashboard'),
  getNotifications: () => request<{ notifications: NotificationItem[] }>('/api/notifications'),
  markNotificationRead: (id: string) =>
    request<{ ok: boolean }>(`/api/notifications/${id}/read`, { method: 'PATCH' }),
  markAllNotificationsRead: () =>
    request<{ ok: boolean }>('/api/notifications/read-all', { method: 'POST' }),
  getTimeLogs: () => request<{ timeLogs: TimeLogEntry[] }>('/api/time-logs'),
  createTimeLog: (payload: {
    taskId?: string | null;
    mode: 'timer' | 'stopwatch';
    durationSeconds: number;
    note?: string;
  }) =>
    request<{ timeLog: TimeLogEntry }>('/api/time-logs', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getAlarms: () => request<{ alarms: AlarmItem[] }>('/api/alarms'),
  createAlarm: (payload: { time: string; label: string; taskId?: string | null }) =>
    request<{ alarm: AlarmItem }>('/api/alarms', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  toggleAlarm: (id: string, enabled: boolean) =>
    request<{ alarm: AlarmItem }>(`/api/alarms/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ enabled }),
    }),
  deleteAlarm: (id: string) =>
    request<{ ok: boolean }>(`/api/alarms/${id}`, { method: 'DELETE' }),
};
