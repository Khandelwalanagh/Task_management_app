const express = require('express');
const http = require('node:http');
const path = require('node:path');
const fs = require('node:fs');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const { PORT, JWT_SECRET, JWT_EXPIRES_IN } = require('./config');
const { db, uid } = require('./db');
const {
  registerSchema,
  loginSchema,
  profileSchema,
  taskCreateSchema,
  taskUpdateSchema,
  workspaceCreateSchema,
  commentCreateSchema,
} = require('./validators');
const {
  authenticate,
  requireAdmin,
  getWorkspaceMembers,
  canAccessTask,
  canModifyTask,
} = require('./middleware');
const { initWebSocket, broadcastEvent } = require('./ws');
const {
  recordActivity,
  createNotification,
  syncDeadlineRemindersForUser,
} = require('./notifications');

const app = express();
app.use(express.json({ limit: '1mb' }));

function formatValidationError(zodError) {
  const first = zodError.issues[0];
  return first ? first.message : 'Validation failed';
}

function serializeTask(row) {
  if (!row) return null;
  let labels = [];
  try {
    labels = JSON.parse(row.labelsJson || '[]');
  } catch {
    labels = [];
  }
  return {
    _id: row._id,
    title: row.title,
    description: row.description,
    status: row.status,
    priority: row.priority,
    dueDate: row.dueDate,
    category: row.category,
    labels,
    recurrence: row.recurrence,
    archived: Boolean(row.archived),
    ownerId: row.ownerId,
    assigneeId: row.assigneeId,
    workspaceId: row.workspaceId,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function serializeWorkspace(row) {
  if (!row) return null;
  let memberIds = [];
  try {
    memberIds = JSON.parse(row.memberIdsJson || '[]');
  } catch {
    memberIds = [];
  }
  return {
    _id: row._id,
    name: row.name,
    description: row.description,
    ownerId: row.ownerId,
    memberIds,
    createdAt: row.createdAt,
  };
}

function getPermittedTasksForUser(userId) {
  const allWorkspaces = db.prepare('SELECT _id, ownerId, memberIdsJson FROM workspaces').all();
  const permittedWorkspaceIds = new Set();
  for (const ws of allWorkspaces) {
    const members = JSON.parse(ws.memberIdsJson || '[]');
    if (ws.ownerId === userId || members.includes(userId)) {
      permittedWorkspaceIds.add(ws._id);
    }
  }

  const allTasks = db.prepare('SELECT * FROM tasks ORDER BY updatedAt DESC').all();
  return allTasks.filter((t) => {
    if (!t.workspaceId) {
      return t.ownerId === userId || t.assigneeId === userId;
    }
    return permittedWorkspaceIds.has(t.workspaceId);
  });
}

function computeNextDueDate(currentDueDate, recurrence) {
  const base = currentDueDate ? new Date(`${currentDueDate}T00:00:00Z`) : new Date();
  if (Number.isNaN(base.getTime())) return null;
  if (recurrence === 'daily') base.setUTCDate(base.getUTCDate() + 1);
  else if (recurrence === 'weekly') base.setUTCDate(base.getUTCDate() + 7);
  else if (recurrence === 'monthly') base.setUTCMonth(base.getUTCMonth() + 1);
  else return null;
  return base.toISOString().slice(0, 10);
}

function issueToken(user) {
  return jwt.sign({ sub: user._id, role: user.role }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
}

// ---------------- AUTHENTICATION ROUTES ----------------
app.post('/api/auth/register', (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: formatValidationError(parsed.error) });
  }
  const { name, email, password } = parsed.data;
  const existing = db.prepare('SELECT _id FROM users WHERE email = ?').get(email);
  if (existing) {
    return res.status(409).json({ error: 'An account with this email already exists' });
  }

  const _id = uid('usr');
  const passwordHash = bcrypt.hashSync(password, 10);
  const now = new Date().toISOString();
  const preferences = { emailReminders: true, defaultView: 'dashboard' };

  db.prepare(
    'INSERT INTO users (_id, name, email, passwordHash, role, preferencesJson, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).run(_id, name, email, passwordHash, 'member', JSON.stringify(preferences), now);

  const user = { _id, name, email, role: 'member', preferences, createdAt: now };
  const token = issueToken(user);
  res.status(201).json({ token, user });
});

app.post('/api/auth/login', (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: formatValidationError(parsed.error) });
  }
  const { email, password } = parsed.data;
  const userRow = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!userRow || !bcrypt.compareSync(password, userRow.passwordHash)) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }

  const user = {
    _id: userRow._id,
    name: userRow.name,
    email: userRow.email,
    role: userRow.role,
    preferences: JSON.parse(userRow.preferencesJson || '{}'),
    createdAt: userRow.createdAt,
  };
  const token = issueToken(user);
  res.json({ token, user });
});

app.get('/api/auth/me', authenticate, (req, res) => {
  res.json({ user: req.user });
});

app.patch('/api/auth/profile', authenticate, (req, res) => {
  const parsed = profileSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: formatValidationError(parsed.error) });
  }
  const { name, preferences, currentPassword, newPassword } = parsed.data;
  const row = db.prepare('SELECT * FROM users WHERE _id = ?').get(req.user._id);
  if (!row) return res.status(404).json({ error: 'User not found' });

  let nextHash = row.passwordHash;
  if (newPassword) {
    if (!currentPassword || !bcrypt.compareSync(currentPassword, row.passwordHash)) {
      return res.status(400).json({ error: 'Current password is incorrect' });
    }
    nextHash = bcrypt.hashSync(newPassword, 10);
  }

  const nextName = name ?? row.name;
  const nextPrefs = preferences
    ? { ...JSON.parse(row.preferencesJson || '{}'), ...preferences }
    : JSON.parse(row.preferencesJson || '{}');

  db.prepare('UPDATE users SET name = ?, passwordHash = ?, preferencesJson = ? WHERE _id = ?').run(
    nextName,
    nextHash,
    JSON.stringify(nextPrefs),
    req.user._id
  );

  res.json({
    user: {
      _id: row._id,
      name: nextName,
      email: row.email,
      role: row.role,
      preferences: nextPrefs,
      createdAt: row.createdAt,
    },
  });
});

// ---------------- USERS & ADMINISTRATION (RBAC) ----------------
app.get('/api/users', authenticate, (_req, res) => {
  const users = db.prepare('SELECT _id, name, email, role, createdAt FROM users ORDER BY name ASC').all();
  res.json({ users });
});

app.get('/api/admin/overview', authenticate, requireAdmin, (_req, res) => {
  const users = db.prepare('SELECT _id, name, email, role, createdAt FROM users ORDER BY createdAt DESC').all();
  const workspaces = db.prepare('SELECT * FROM workspaces ORDER BY createdAt DESC').all().map(serializeWorkspace);
  const totalTasks = db.prepare('SELECT COUNT(*) as c FROM tasks').get().c;
  res.json({ users, workspaces, totalTasks });
});

app.patch('/api/admin/users/:id/role', authenticate, requireAdmin, (req, res) => {
  const { role } = req.body || {};
  if (!['admin', 'member'].includes(role)) {
    return res.status(400).json({ error: 'Role must be admin or member' });
  }
  const target = db.prepare('SELECT _id, name, email, role FROM users WHERE _id = ?').get(req.params.id);
  if (!target) return res.status(404).json({ error: 'User not found' });
  if (target._id === req.user._id && role !== 'admin') {
    return res.status(400).json({ error: 'Cannot demote your own active admin account' });
  }
  db.prepare('UPDATE users SET role = ? WHERE _id = ?').run(role, target._id);
  res.json({ user: { ...target, role } });
});

// ---------------- WORKSPACES ----------------
app.get('/api/workspaces', authenticate, (req, res) => {
  const rows = db.prepare('SELECT * FROM workspaces ORDER BY createdAt DESC').all();
  const workspaces = rows
    .map(serializeWorkspace)
    .filter((ws) => ws.ownerId === req.user._id || ws.memberIds.includes(req.user._id));
  res.json({ workspaces });
});

app.post('/api/workspaces', authenticate, (req, res) => {
  const parsed = workspaceCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: formatValidationError(parsed.error) });
  }
  const _id = uid('ws');
  const now = new Date().toISOString();
  const memberIds = [req.user._id];
  db.prepare(
    'INSERT INTO workspaces (_id, name, description, ownerId, memberIdsJson, createdAt) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(_id, parsed.data.name, parsed.data.description, req.user._id, JSON.stringify(memberIds), now);

  const ws = {
    _id,
    name: parsed.data.name,
    description: parsed.data.description,
    ownerId: req.user._id,
    memberIds,
    createdAt: now,
  };
  broadcastEvent('workspace_updated', { workspaceId: _id });
  res.status(201).json({ workspace: ws });
});

app.post('/api/workspaces/:id/members', authenticate, (req, res) => {
  const ws = db.prepare('SELECT * FROM workspaces WHERE _id = ?').get(req.params.id);
  if (!ws) return res.status(404).json({ error: 'Workspace not found' });
  if (ws.ownerId !== req.user._id && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Only workspace owner or administrator can invite members' });
  }

  const { email } = req.body || {};
  const member = db.prepare('SELECT _id, name, email FROM users WHERE email = ?').get(String(email || '').trim().toLowerCase());
  if (!member) {
    return res.status(404).json({ error: 'No registered user found with that email' });
  }

  const members = getWorkspaceMembers(ws._id);
  if (!members.includes(member._id)) {
    members.push(member._id);
    db.prepare('UPDATE workspaces SET memberIdsJson = ? WHERE _id = ?').run(JSON.stringify(members), ws._id);
    createNotification(member._id, null, 'workspace_invite', `You were added to workspace "${ws.name}".`);
  }

  broadcastEvent('workspace_updated', { workspaceId: ws._id });
  res.json({ workspace: serializeWorkspace(db.prepare('SELECT * FROM workspaces WHERE _id = ?').get(ws._id)) });
});

app.delete('/api/workspaces/:id/members/:userId', authenticate, (req, res) => {
  const ws = db.prepare('SELECT * FROM workspaces WHERE _id = ?').get(req.params.id);
  if (!ws) return res.status(404).json({ error: 'Workspace not found' });
  if (ws.ownerId !== req.user._id && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Permission denied' });
  }
  if (req.params.userId === ws.ownerId) {
    return res.status(400).json({ error: 'Cannot remove workspace owner' });
  }
  const members = getWorkspaceMembers(ws._id).filter((id) => id !== req.params.userId);
  db.prepare('UPDATE workspaces SET memberIdsJson = ? WHERE _id = ?').run(JSON.stringify(members), ws._id);
  broadcastEvent('workspace_updated', { workspaceId: ws._id });
  res.json({ workspace: serializeWorkspace(db.prepare('SELECT * FROM workspaces WHERE _id = ?').get(ws._id)) });
});

// ---------------- TASKS CRUD, SEARCH, FILTERS, RECURRING ----------------
app.get('/api/tasks', authenticate, (req, res) => {
  let tasks = getPermittedTasksForUser(req.user._id).map(serializeTask);
  const { q, status, priority, category, workspaceId, assigneeId, dueFilter, archived, sortBy } = req.query;

  const showArchived = archived === 'true';
  tasks = tasks.filter((t) => t.archived === showArchived);

  if (q && String(q).trim()) {
    const term = String(q).trim().toLowerCase();
    tasks = tasks.filter(
      (t) =>
        t.title.toLowerCase().includes(term) ||
        t.description.toLowerCase().includes(term) ||
        t.category.toLowerCase().includes(term) ||
        t.labels.some((l) => l.toLowerCase().includes(term))
    );
  }
  if (status && status !== 'all') tasks = tasks.filter((t) => t.status === status);
  if (priority && priority !== 'all') tasks = tasks.filter((t) => t.priority === priority);
  if (category && category !== 'all') tasks = tasks.filter((t) => t.category.toLowerCase() === String(category).toLowerCase());
  if (workspaceId === 'personal') tasks = tasks.filter((t) => !t.workspaceId);
  else if (workspaceId && workspaceId !== 'all') tasks = tasks.filter((t) => t.workspaceId === workspaceId);
  if (assigneeId && assigneeId !== 'all') tasks = tasks.filter((t) => t.assigneeId === assigneeId);

  const today = new Date().toISOString().slice(0, 10);
  const nextWeek = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
  if (dueFilter === 'overdue') tasks = tasks.filter((t) => t.dueDate && t.dueDate < today && t.status !== 'Completed');
  else if (dueFilter === 'today') tasks = tasks.filter((t) => t.dueDate === today);
  else if (dueFilter === 'upcoming') tasks = tasks.filter((t) => t.dueDate && t.dueDate >= today && t.dueDate <= nextWeek && t.status !== 'Completed');

  const priorityRank = { Urgent: 0, High: 1, Medium: 2, Low: 3 };
  if (sortBy === 'dueDate') {
    tasks.sort((a, b) => (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31'));
  } else if (sortBy === 'priority') {
    tasks.sort((a, b) => priorityRank[a.priority] - priorityRank[b.priority]);
  } else {
    tasks.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  res.json({ tasks });
});

app.get('/api/tasks/:id', authenticate, (req, res) => {
  const row = db.prepare('SELECT * FROM tasks WHERE _id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Task not found' });
  if (!canAccessTask(req.user, row)) {
    return res.status(403).json({ error: 'Permission denied: you do not have access to this task' });
  }
  const comments = db.prepare('SELECT * FROM comments WHERE taskId = ? ORDER BY createdAt ASC').all(row._id);
  const activities = db.prepare('SELECT * FROM activities WHERE taskId = ? ORDER BY createdAt DESC').all(row._id).map((a) => ({
    ...a,
    metadata: JSON.parse(a.metadataJson || '{}'),
  }));
  res.json({ task: serializeTask(row), comments, activities });
});

app.post('/api/tasks', authenticate, (req, res) => {
  const parsed = taskCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: formatValidationError(parsed.error) });
  }
  const input = parsed.data;

  if (input.workspaceId) {
    const members = getWorkspaceMembers(input.workspaceId);
    if (members.length === 0) return res.status(404).json({ error: 'Workspace not found' });
    if (!members.includes(req.user._id)) {
      return res.status(403).json({ error: 'Permission denied: not a member of this workspace' });
    }
    if (input.assigneeId && !members.includes(input.assigneeId)) {
      return res.status(400).json({ error: 'Assignee must be a valid member of the workspace' });
    }
  } else if (input.assigneeId && input.assigneeId !== req.user._id) {
    return res.status(400).json({ error: 'Personal tasks can only be assigned to yourself' });
  }

  const _id = uid('tsk');
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO tasks (
      _id, title, description, status, priority, dueDate, category, labelsJson,
      recurrence, archived, ownerId, assigneeId, workspaceId, createdAt, updatedAt
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?)
  `).run(
    _id,
    input.title,
    input.description,
    input.status,
    input.priority,
    input.dueDate,
    input.category,
    JSON.stringify(input.labels),
    input.recurrence,
    req.user._id,
    input.assigneeId || req.user._id,
    input.workspaceId,
    now,
    now
  );

  recordActivity(req.user._id, _id, 'TASK_CREATED', { title: input.title, priority: input.priority });
  if (input.assigneeId && input.assigneeId !== req.user._id) {
    createNotification(
      input.assigneeId,
      _id,
      'assignment',
      `${req.user.name} assigned you task "${input.title}".`
    );
  }

  const created = serializeTask(db.prepare('SELECT * FROM tasks WHERE _id = ?').get(_id));
  broadcastEvent('task_changed', { taskId: _id, action: 'created' });
  res.status(201).json({ task: created });
});

app.patch('/api/tasks/:id', authenticate, (req, res) => {
  const existing = db.prepare('SELECT * FROM tasks WHERE _id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Task not found' });
  if (!canModifyTask(req.user, existing)) {
    return res.status(403).json({ error: 'Permission denied: cannot modify this task' });
  }

  const parsed = taskUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: formatValidationError(parsed.error) });
  }
  const b = parsed.data;
  const targetWsId = b.workspaceId !== undefined ? b.workspaceId : existing.workspaceId;

  if (b.assigneeId !== undefined && b.assigneeId !== null) {
    if (targetWsId) {
      const members = getWorkspaceMembers(targetWsId);
      if (!members.includes(b.assigneeId)) {
        return res.status(400).json({ error: 'Assignee must be a member of the workspace' });
      }
    } else if (b.assigneeId !== existing.ownerId) {
      return res.status(400).json({ error: 'Private tasks can only be assigned to their owner' });
    }
  }

  const now = new Date().toISOString();
  const next = {
    title: b.title ?? existing.title,
    description: b.description ?? existing.description,
    status: b.status ?? existing.status,
    priority: b.priority ?? existing.priority,
    dueDate: b.dueDate !== undefined ? b.dueDate : existing.dueDate,
    category: b.category ?? existing.category,
    labelsJson: b.labels !== undefined ? JSON.stringify(b.labels) : existing.labelsJson,
    recurrence: b.recurrence ?? existing.recurrence,
    archived: b.archived !== undefined ? (b.archived ? 1 : 0) : existing.archived,
    assigneeId: b.assigneeId !== undefined ? b.assigneeId : existing.assigneeId,
    workspaceId: targetWsId,
  };

  db.prepare(`
    UPDATE tasks SET
      title = ?, description = ?, status = ?, priority = ?, dueDate = ?,
      category = ?, labelsJson = ?, recurrence = ?, archived = ?,
      assigneeId = ?, workspaceId = ?, updatedAt = ?
    WHERE _id = ?
  `).run(
    next.title,
    next.description,
    next.status,
    next.priority,
    next.dueDate,
    next.category,
    next.labelsJson,
    next.recurrence,
    next.archived,
    next.assigneeId,
    next.workspaceId,
    now,
    existing._id
  );

  if (b.status && b.status !== existing.status) {
    recordActivity(req.user._id, existing._id, 'STATUS_UPDATED', { from: existing.status, to: b.status });
  }
  if (b.priority && b.priority !== existing.priority) {
    recordActivity(req.user._id, existing._id, 'PRIORITY_UPDATED', { from: existing.priority, to: b.priority });
  }
  if (b.archived !== undefined && Boolean(b.archived) !== Boolean(existing.archived)) {
    recordActivity(req.user._id, existing._id, b.archived ? 'TASK_ARCHIVED' : 'TASK_UNARCHIVED', {});
  }
  if (b.assigneeId && b.assigneeId !== existing.assigneeId) {
    recordActivity(req.user._id, existing._id, 'TASK_REASSIGNED', { assigneeId: b.assigneeId });
    if (b.assigneeId !== req.user._id) {
      createNotification(
        b.assigneeId,
        existing._id,
        'assignment',
        `${req.user.name} assigned you task "${next.title}".`
      );
    }
  }

  // Recurring task generation when completed
  let spawnedRecurringTask = null;
  if (b.status === 'Completed' && existing.status !== 'Completed' && next.recurrence !== 'none') {
    const nextDue = computeNextDueDate(next.dueDate, next.recurrence);
    const nextId = uid('tsk');
    db.prepare(`
      INSERT INTO tasks (
        _id, title, description, status, priority, dueDate, category, labelsJson,
        recurrence, archived, ownerId, assigneeId, workspaceId, createdAt, updatedAt
      ) VALUES (?, ?, ?, 'To Do', ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?)
    `).run(
      nextId,
      next.title,
      next.description,
      next.priority,
      nextDue,
      next.category,
      next.labelsJson,
      next.recurrence,
      existing.ownerId,
      next.assigneeId,
      next.workspaceId,
      now,
      now
    );
    recordActivity(req.user._id, nextId, 'RECURRING_TASK_CREATED', { fromTaskId: existing._id, dueDate: nextDue });
    spawnedRecurringTask = serializeTask(db.prepare('SELECT * FROM tasks WHERE _id = ?').get(nextId));
  }

  const updated = serializeTask(db.prepare('SELECT * FROM tasks WHERE _id = ?').get(existing._id));
  broadcastEvent('task_changed', { taskId: existing._id, action: 'updated' });
  res.json({ task: updated, spawnedRecurringTask });
});

app.delete('/api/tasks/:id', authenticate, (req, res) => {
  const existing = db.prepare('SELECT * FROM tasks WHERE _id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Task not found' });
  if (!canModifyTask(req.user, existing)) {
    return res.status(403).json({ error: 'Permission denied: cannot delete this task' });
  }
  db.prepare('DELETE FROM comments WHERE taskId = ?').run(existing._id);
  db.prepare('DELETE FROM activities WHERE taskId = ?').run(existing._id);
  db.prepare('DELETE FROM notifications WHERE taskId = ?').run(existing._id);
  db.prepare('DELETE FROM tasks WHERE _id = ?').run(existing._id);
  broadcastEvent('task_changed', { taskId: existing._id, action: 'deleted' });
  res.json({ ok: true });
});

// ---------------- COMMENTS ----------------
app.post('/api/tasks/:id/comments', authenticate, (req, res) => {
  const task = db.prepare('SELECT * FROM tasks WHERE _id = ?').get(req.params.id);
  if (!task) return res.status(404).json({ error: 'Task not found' });
  if (!canAccessTask(req.user, task)) {
    return res.status(403).json({ error: 'Permission denied' });
  }
  const parsed = commentCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: formatValidationError(parsed.error) });
  }

  const _id = uid('cmt');
  const now = new Date().toISOString();
  db.prepare('INSERT INTO comments (_id, taskId, authorId, body, createdAt) VALUES (?, ?, ?, ?, ?)')
    .run(_id, task._id, req.user._id, parsed.data.body, now);

  recordActivity(req.user._id, task._id, 'COMMENT_ADDED', { preview: parsed.data.body.slice(0, 80) });
  if (task.assigneeId && task.assigneeId !== req.user._id) {
    createNotification(task.assigneeId, task._id, 'comment', `${req.user.name} commented on "${task.title}".`);
  }

  broadcastEvent('task_changed', { taskId: task._id, action: 'commented' });
  res.status(201).json({ comment: { _id, taskId: task._id, authorId: req.user._id, body: parsed.data.body, createdAt: now } });
});

// ---------------- DASHBOARD & NOTIFICATIONS ----------------
app.get('/api/dashboard', authenticate, (req, res) => {
  const rawTasks = getPermittedTasksForUser(req.user._id);
  syncDeadlineRemindersForUser(req.user._id, rawTasks.map(serializeTask));

  const activeTasks = rawTasks.map(serializeTask).filter((t) => !t.archived);
  const today = new Date().toISOString().slice(0, 10);
  const nextWeek = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);

  const byStatus = {
    'To Do': 0,
    'In Progress': 0,
    Review: 0,
    Blocked: 0,
    Completed: 0,
  };
  const byPriority = { Low: 0, Medium: 0, High: 0, Urgent: 0 };

  let overdueCount = 0;
  let upcomingCount = 0;
  for (const t of activeTasks) {
    byStatus[t.status] = (byStatus[t.status] || 0) + 1;
    byPriority[t.priority] = (byPriority[t.priority] || 0) + 1;
    if (t.dueDate && t.status !== 'Completed') {
      if (t.dueDate < today) overdueCount++;
      else if (t.dueDate <= nextWeek) upcomingCount++;
    }
  }

  const permittedTaskIds = new Set(rawTasks.map((t) => t._id));
  const recentActivities = db
    .prepare('SELECT * FROM activities ORDER BY createdAt DESC LIMIT 40')
    .all()
    .filter((a) => permittedTaskIds.has(a.taskId))
    .slice(0, 12)
    .map((a) => ({ ...a, metadata: JSON.parse(a.metadataJson || '{}') }));

  const upcomingTasks = activeTasks
    .filter((t) => t.dueDate && t.status !== 'Completed')
    .sort((a, b) => (a.dueDate || '').localeCompare(b.dueDate || ''))
    .slice(0, 6);

  res.json({
    totalActive: activeTasks.length,
    completedCount: byStatus.Completed,
    overdueCount,
    upcomingCount,
    completionRate: activeTasks.length ? Math.round((byStatus.Completed / activeTasks.length) * 100) : 0,
    byStatus,
    byPriority,
    upcomingTasks,
    recentActivities,
  });
});

app.get('/api/notifications', authenticate, (req, res) => {
  const notifications = db
    .prepare('SELECT * FROM notifications WHERE userId = ? ORDER BY createdAt DESC LIMIT 40')
    .all(req.user._id);
  res.json({ notifications });
});

app.patch('/api/notifications/:id/read', authenticate, (req, res) => {
  const notif = db.prepare('SELECT * FROM notifications WHERE _id = ?').get(req.params.id);
  if (!notif) return res.status(404).json({ error: 'Notification not found' });
  if (notif.userId !== req.user._id) return res.status(403).json({ error: 'Permission denied' });
  db.prepare('UPDATE notifications SET readAt = ? WHERE _id = ?').run(new Date().toISOString(), notif._id);
  res.json({ ok: true });
});

app.post('/api/notifications/read-all', authenticate, (req, res) => {
  db.prepare('UPDATE notifications SET readAt = ? WHERE userId = ? AND readAt IS NULL').run(
    new Date().toISOString(),
    req.user._id
  );
  res.json({ ok: true });
});

// ---------------- TIME TRACKER (TIMER / STOPWATCH) & ALARMS ----------------
app.get('/api/time-logs', authenticate, (req, res) => {
  const logs = db
    .prepare('SELECT * FROM time_logs WHERE userId = ? ORDER BY createdAt DESC LIMIT 50')
    .all(req.user._id);
  res.json({ timeLogs: logs });
});

app.post('/api/time-logs', authenticate, (req, res) => {
  const { taskId, mode, durationSeconds, note } = req.body || {};
  const secs = Math.max(1, Math.round(Number(durationSeconds) || 0));
  if (!secs) return res.status(400).json({ error: 'Duration must be positive' });

  let taskTitle = '';
  if (taskId) {
    const t = db.prepare('SELECT * FROM tasks WHERE _id = ?').get(taskId);
    if (!t || !canAccessTask(req.user, t)) {
      return res.status(403).json({ error: 'Cannot log time to this task' });
    }
    taskTitle = t.title;
    recordActivity(req.user._id, t._id, 'TIME_TRACKED', { mode: mode || 'timer', durationSeconds: secs });
  }

  const _id = uid('tl');
  const now = new Date().toISOString();
  db.prepare(
    'INSERT INTO time_logs (_id, userId, taskId, taskTitle, mode, durationSeconds, note, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(_id, req.user._id, taskId || null, taskTitle, mode || 'timer', secs, String(note || '').slice(0, 200), now);

  res.status(201).json({
    timeLog: { _id, userId: req.user._id, taskId: taskId || null, taskTitle, mode: mode || 'timer', durationSeconds: secs, note: note || '', createdAt: now },
  });
});

app.get('/api/alarms', authenticate, (req, res) => {
  const alarms = db
    .prepare('SELECT * FROM alarms WHERE userId = ? ORDER BY time ASC')
    .all(req.user._id)
    .map((a) => ({ ...a, enabled: Boolean(a.enabled) }));
  res.json({ alarms });
});

app.post('/api/alarms', authenticate, (req, res) => {
  const { time, label, taskId } = req.body || {};
  if (!/^\d{2}:\d{2}$/.test(String(time || ''))) {
    return res.status(400).json({ error: 'Time must be in HH:MM format' });
  }
  const cleanLabel = String(label || '').trim() || 'Task Reminder Alarm';
  const _id = uid('alm');
  const now = new Date().toISOString();
  db.prepare(
    'INSERT INTO alarms (_id, userId, time, label, taskId, enabled, createdAt) VALUES (?, ?, ?, ?, ?, 1, ?)'
  ).run(_id, req.user._id, time, cleanLabel.slice(0, 100), taskId || null, now);
  res.status(201).json({
    alarm: { _id, userId: req.user._id, time, label: cleanLabel.slice(0, 100), taskId: taskId || null, enabled: true, createdAt: now },
  });
});

app.patch('/api/alarms/:id', authenticate, (req, res) => {
  const alarm = db.prepare('SELECT * FROM alarms WHERE _id = ?').get(req.params.id);
  if (!alarm) return res.status(404).json({ error: 'Alarm not found' });
  if (alarm.userId !== req.user._id) return res.status(403).json({ error: 'Permission denied' });
  const nextEnabled = req.body?.enabled !== undefined ? (req.body.enabled ? 1 : 0) : alarm.enabled;
  db.prepare('UPDATE alarms SET enabled = ? WHERE _id = ?').run(nextEnabled, alarm._id);
  res.json({ alarm: { ...alarm, enabled: Boolean(nextEnabled) } });
});

app.delete('/api/alarms/:id', authenticate, (req, res) => {
  const alarm = db.prepare('SELECT * FROM alarms WHERE _id = ?').get(req.params.id);
  if (!alarm) return res.status(404).json({ error: 'Alarm not found' });
  if (alarm.userId !== req.user._id) return res.status(403).json({ error: 'Permission denied' });
  db.prepare('DELETE FROM alarms WHERE _id = ?').run(alarm._id);
  res.json({ ok: true });
});

// Serve built frontend in production / Electron
const distDir = path.join(__dirname, '..', 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

function startServer(port = PORT) {
  return new Promise((resolve, reject) => {
    const server = http.createServer(app);
    server.on('error', (err) => {
      if (err.code === 'EADDRINUSE' && port !== 0) {
        server.listen(0, '127.0.0.1');
      } else {
        reject(err);
      }
    });
    server.listen(port, '127.0.0.1', () => {
      initWebSocket(server);
      const actualPort = server.address().port;
      console.log(`Task Management Application listening on http://localhost:${actualPort}`);
      resolve({ server, port: actualPort });
    });
  });
}

if (require.main === module) {
  startServer();
}

module.exports = { app, startServer };
