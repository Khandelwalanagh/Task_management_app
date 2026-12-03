const { DatabaseSync } = require('node:sqlite');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const bcrypt = require('bcryptjs');
const { DATA_DIR } = require('./config');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'taskmanager.db');
const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

function uid(prefix = 'id') {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      _id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      passwordHash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'member',
      preferencesJson TEXT NOT NULL DEFAULT '{"emailReminders":true,"defaultView":"list"}',
      createdAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS workspaces (
      _id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT DEFAULT '',
      ownerId TEXT NOT NULL,
      memberIdsJson TEXT NOT NULL DEFAULT '[]',
      createdAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tasks (
      _id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'To Do',
      priority TEXT NOT NULL DEFAULT 'Medium',
      dueDate TEXT DEFAULT NULL,
      category TEXT DEFAULT '',
      labelsJson TEXT NOT NULL DEFAULT '[]',
      recurrence TEXT NOT NULL DEFAULT 'none',
      archived INTEGER NOT NULL DEFAULT 0,
      ownerId TEXT NOT NULL,
      assigneeId TEXT DEFAULT NULL,
      workspaceId TEXT DEFAULT NULL,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_tasks_owner ON tasks(ownerId);
    CREATE INDEX IF NOT EXISTS idx_tasks_workspace ON tasks(workspaceId);
    CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);
    CREATE INDEX IF NOT EXISTS idx_tasks_priority ON tasks(priority);
    CREATE INDEX IF NOT EXISTS idx_tasks_dueDate ON tasks(dueDate);

    CREATE TABLE IF NOT EXISTS comments (
      _id TEXT PRIMARY KEY,
      taskId TEXT NOT NULL,
      authorId TEXT NOT NULL,
      body TEXT NOT NULL,
      createdAt TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_comments_task ON comments(taskId);

    CREATE TABLE IF NOT EXISTS notifications (
      _id TEXT PRIMARY KEY,
      userId TEXT NOT NULL,
      taskId TEXT DEFAULT NULL,
      type TEXT NOT NULL,
      message TEXT NOT NULL,
      readAt TEXT DEFAULT NULL,
      createdAt TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(userId);

    CREATE TABLE IF NOT EXISTS activities (
      _id TEXT PRIMARY KEY,
      actorId TEXT NOT NULL,
      taskId TEXT NOT NULL,
      action TEXT NOT NULL,
      metadataJson TEXT NOT NULL DEFAULT '{}',
      createdAt TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_activities_task ON activities(taskId);

    CREATE TABLE IF NOT EXISTS time_logs (
      _id TEXT PRIMARY KEY,
      userId TEXT NOT NULL,
      taskId TEXT DEFAULT NULL,
      taskTitle TEXT DEFAULT '',
      mode TEXT NOT NULL DEFAULT 'timer',
      durationSeconds INTEGER NOT NULL,
      note TEXT DEFAULT '',
      createdAt TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_timelogs_user ON time_logs(userId);

    CREATE TABLE IF NOT EXISTS alarms (
      _id TEXT PRIMARY KEY,
      userId TEXT NOT NULL,
      time TEXT NOT NULL,
      label TEXT NOT NULL,
      taskId TEXT DEFAULT NULL,
      enabled INTEGER NOT NULL DEFAULT 1,
      createdAt TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_alarms_user ON alarms(userId);
  `);
}

function seedInitialData() {
  const userCount = db.prepare('SELECT COUNT(*) as c FROM users').get().c;
  if (userCount > 0) return;

  const now = new Date().toISOString();
  const dayOffset = (days) => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);

  const adminId = 'usr_admin_1';
  const memberId = 'usr_member_1';
  const member2Id = 'usr_member_2';

  const adminHash = bcrypt.hashSync('Admin@123', 10);
  const memberHash = bcrypt.hashSync('Member@123', 10);

  const insertUser = db.prepare(
    'INSERT INTO users (_id, name, email, passwordHash, role, preferencesJson, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?)'
  );
  insertUser.run(
    adminId,
    'Anagh Khandelwal',
    'admin@taskapp.local',
    adminHash,
    'admin',
    JSON.stringify({ emailReminders: true, defaultView: 'dashboard' }),
    now
  );
  insertUser.run(
    memberId,
    'Riya Sharma',
    'member@taskapp.local',
    memberHash,
    'member',
    JSON.stringify({ emailReminders: true, defaultView: 'list' }),
    now
  );
  insertUser.run(
    member2Id,
    'Arjun Mehta',
    'arjun@taskapp.local',
    memberHash,
    'member',
    JSON.stringify({ emailReminders: true, defaultView: 'list' }),
    now
  );

  const wsId = 'ws_team_1';
  db.prepare(
    'INSERT INTO workspaces (_id, name, description, ownerId, memberIdsJson, createdAt) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(
    wsId,
    'Product Engineering Team',
    'Shared workspace for sprint deliverables, code reviews, and release tasks.',
    adminId,
    JSON.stringify([adminId, memberId, member2Id]),
    now
  );

  const insertTask = db.prepare(`
    INSERT INTO tasks (
      _id, title, description, status, priority, dueDate, category, labelsJson,
      recurrence, archived, ownerId, assigneeId, workspaceId, createdAt, updatedAt
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const sampleTasks = [
    [
      'tsk_1',
      'Prepare BCA project presentation',
      'Prepare slides covering system design, ER diagram, data dictionary, and live demo flow.',
      'In Progress',
      'High',
      dayOffset(2),
      'Academic',
      JSON.stringify(['Documentation', 'Presentation']),
      'none',
      0,
      adminId,
      adminId,
      wsId,
      now,
      now,
    ],
    [
      'tsk_2',
      'Implement JWT authentication and bcrypt password hashing',
      'Verify registration duplicate check, login token issuance, and protected endpoint middleware.',
      'Completed',
      'Urgent',
      dayOffset(-1),
      'Backend',
      JSON.stringify(['Security', 'API']),
      'none',
      0,
      adminId,
      memberId,
      wsId,
      now,
      now,
    ],
    [
      'tsk_3',
      'Review responsive layout on mobile and tablet viewports',
      'Check task list, filters, and forms at 375px and 768px widths without horizontal overflow.',
      'Review',
      'Medium',
      dayOffset(1),
      'Frontend',
      JSON.stringify(['UI/UX', 'Testing']),
      'none',
      0,
      adminId,
      member2Id,
      wsId,
      now,
      now,
    ],
    [
      'tsk_4',
      'Resolve database connection pooling timeout in staging',
      'Blocked awaiting updated staging environment variables.',
      'Blocked',
      'Urgent',
      dayOffset(-2),
      'Operations',
      JSON.stringify(['Database', 'Bug']),
      'none',
      0,
      memberId,
      memberId,
      wsId,
      now,
      now,
    ],
    [
      'tsk_5',
      'Weekly backup verification and log review',
      'Confirm local database snapshots are intact and review error logs.',
      'To Do',
      'Low',
      dayOffset(5),
      'Maintenance',
      JSON.stringify(['Recurring', 'Backup']),
      'weekly',
      0,
      adminId,
      adminId,
      null, // Private task belonging strictly to adminId
      now,
      now,
    ],
  ];

  for (const t of sampleTasks) {
    insertTask.run(...t);
  }

  db.prepare('INSERT INTO comments (_id, taskId, authorId, body, createdAt) VALUES (?, ?, ?, ?, ?)')
    .run('cmt_1', 'tsk_1', memberId, 'I have added the updated Data Dictionary tables to the slide deck.', now);

  db.prepare('INSERT INTO activities (_id, actorId, taskId, action, metadataJson, createdAt) VALUES (?, ?, ?, ?, ?, ?)')
    .run('act_1', adminId, 'tsk_1', 'TASK_CREATED', JSON.stringify({ title: 'Prepare BCA project presentation' }), now);
  db.prepare('INSERT INTO activities (_id, actorId, taskId, action, metadataJson, createdAt) VALUES (?, ?, ?, ?, ?, ?)')
    .run('act_2', memberId, 'tsk_2', 'STATUS_UPDATED', JSON.stringify({ from: 'Review', to: 'Completed' }), now);

  db.prepare('INSERT INTO notifications (_id, userId, taskId, type, message, readAt, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run('not_1', adminId, 'tsk_1', 'due_soon', 'Task "Prepare BCA project presentation" is due soon.', null, now);
}

initSchema();
seedInitialData();

module.exports = { db, DB_PATH, uid };
