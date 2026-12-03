const jwt = require('jsonwebtoken');
const { JWT_SECRET } = require('./config');
const { db } = require('./db');

function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const user = db
      .prepare('SELECT _id, name, email, role, preferencesJson, createdAt FROM users WHERE _id = ?')
      .get(payload.sub);
    if (!user) {
      return res.status(401).json({ error: 'Invalid or expired session' });
    }
    req.user = {
      ...user,
      preferences: JSON.parse(user.preferencesJson || '{}'),
    };
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Administrator permission required' });
  }
  next();
}

function getWorkspaceMembers(workspaceId) {
  if (!workspaceId) return [];
  const ws = db.prepare('SELECT ownerId, memberIdsJson FROM workspaces WHERE _id = ?').get(workspaceId);
  if (!ws) return [];
  try {
    const members = JSON.parse(ws.memberIdsJson || '[]');
    return Array.from(new Set([ws.ownerId, ...members]));
  } catch {
    return [ws.ownerId];
  }
}

function canAccessTask(user, task) {
  if (!user || !task) return false;
  if (!task.workspaceId) {
    // Private task: strictly owner or explicitly assigned user
    return task.ownerId === user._id || task.assigneeId === user._id;
  }
  const members = getWorkspaceMembers(task.workspaceId);
  return members.includes(user._id);
}

function canModifyTask(user, task) {
  return canAccessTask(user, task);
}

module.exports = {
  authenticate,
  requireAdmin,
  getWorkspaceMembers,
  canAccessTask,
  canModifyTask,
};
