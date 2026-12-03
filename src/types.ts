export type TaskStatus = 'To Do' | 'In Progress' | 'Review' | 'Blocked' | 'Completed';
export type TaskPriority = 'Low' | 'Medium' | 'High' | 'Urgent';
export type Recurrence = 'none' | 'daily' | 'weekly' | 'monthly';
export type UserRole = 'admin' | 'member';

export interface UserPreferences {
  emailReminders?: boolean;
  defaultView?: 'dashboard' | 'list';
}

export interface User {
  _id: string;
  name: string;
  email: string;
  role: UserRole;
  preferences?: UserPreferences;
  createdAt: string;
}

export interface Workspace {
  _id: string;
  name: string;
  description: string;
  ownerId: string;
  memberIds: string[];
  createdAt: string;
}

export interface Task {
  _id: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string | null;
  category: string;
  labels: string[];
  recurrence: Recurrence;
  archived: boolean;
  ownerId: string;
  assigneeId: string | null;
  workspaceId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Comment {
  _id: string;
  taskId: string;
  authorId: string;
  body: string;
  createdAt: string;
}

export interface Activity {
  _id: string;
  actorId: string;
  taskId: string;
  action: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface NotificationItem {
  _id: string;
  userId: string;
  taskId: string | null;
  type: string;
  message: string;
  readAt: string | null;
  createdAt: string;
}

export interface TimeLogEntry {
  _id: string;
  userId: string;
  taskId: string | null;
  taskTitle: string;
  mode: 'timer' | 'stopwatch';
  durationSeconds: number;
  note: string;
  createdAt: string;
}

export interface AlarmItem {
  _id: string;
  userId: string;
  time: string;
  label: string;
  taskId: string | null;
  enabled: boolean;
  createdAt: string;
}

export interface DashboardSummary {
  totalActive: number;
  completedCount: number;
  overdueCount: number;
  upcomingCount: number;
  completionRate: number;
  byStatus: Record<TaskStatus, number>;
  byPriority: Record<TaskPriority, number>;
  upcomingTasks: Task[];
  recentActivities: Activity[];
}

export const STATUS_OPTIONS: TaskStatus[] = [
  'To Do',
  'In Progress',
  'Review',
  'Blocked',
  'Completed',
];

export const PRIORITY_OPTIONS: TaskPriority[] = ['Low', 'Medium', 'High', 'Urgent'];

export const RECURRENCE_OPTIONS: { value: Recurrence; label: string }[] = [
  { value: 'none', label: 'No Repeat' },
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
];
