const { z } = require('zod');

const STATUS_VALUES = ['To Do', 'In Progress', 'Review', 'Blocked', 'Completed'];
const PRIORITY_VALUES = ['Low', 'Medium', 'High', 'Urgent'];
const RECURRENCE_VALUES = ['none', 'daily', 'weekly', 'monthly'];

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().email('Valid email address is required').toLowerCase(),
  password: z.string().min(6, 'Password must be at least 6 characters').max(100),
});

const loginSchema = z.object({
  email: z.string().trim().email('Valid email address is required').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

const profileSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80).optional(),
  preferences: z
    .object({
      emailReminders: z.boolean().optional(),
      defaultView: z.enum(['dashboard', 'list']).optional(),
    })
    .optional(),
  currentPassword: z.string().optional(),
  newPassword: z.string().min(6, 'New password must be at least 6 characters').max(100).optional(),
});

const taskCreateSchema = z.object({
  title: z.string().trim().min(1, 'Task title is required').max(180),
  description: z.string().trim().max(2000).optional().default(''),
  status: z.enum(STATUS_VALUES).optional().default('To Do'),
  priority: z.enum(PRIORITY_VALUES).optional().default('Medium'),
  dueDate: z
    .string()
    .trim()
    .refine((v) => v === '' || dateRegex.test(v), 'Due date must be in YYYY-MM-DD format')
    .nullable()
    .optional()
    .transform((v) => (v ? v : null)),
  category: z.string().trim().max(60).optional().default(''),
  labels: z.array(z.string().trim().min(1).max(30)).max(10).optional().default([]),
  recurrence: z.enum(RECURRENCE_VALUES).optional().default('none'),
  assigneeId: z.string().trim().nullable().optional().default(null),
  workspaceId: z.string().trim().nullable().optional().default(null),
});

const taskUpdateSchema = z.object({
  title: z.string().trim().min(1, 'Task title cannot be blank').max(180).optional(),
  description: z.string().trim().max(2000).optional(),
  status: z.enum(STATUS_VALUES).optional(),
  priority: z.enum(PRIORITY_VALUES).optional(),
  dueDate: z
    .string()
    .trim()
    .refine((v) => v === '' || dateRegex.test(v), 'Due date must be in YYYY-MM-DD format')
    .nullable()
    .optional()
    .transform((v) => (v === '' ? null : v)),
  category: z.string().trim().max(60).optional(),
  labels: z.array(z.string().trim().min(1).max(30)).max(10).optional(),
  recurrence: z.enum(RECURRENCE_VALUES).optional(),
  archived: z.boolean().optional(),
  assigneeId: z.string().trim().nullable().optional(),
  workspaceId: z.string().trim().nullable().optional(),
});

const workspaceCreateSchema = z.object({
  name: z.string().trim().min(2, 'Workspace name is required').max(100),
  description: z.string().trim().max(500).optional().default(''),
});

const commentCreateSchema = z.object({
  body: z.string().trim().min(1, 'Comment cannot be empty').max(1000),
});

module.exports = {
  STATUS_VALUES,
  PRIORITY_VALUES,
  RECURRENCE_VALUES,
  registerSchema,
  loginSchema,
  profileSchema,
  taskCreateSchema,
  taskUpdateSchema,
  workspaceCreateSchema,
  commentCreateSchema,
};
