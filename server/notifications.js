const { db, uid } = require('./db');
const { broadcastEvent } = require('./ws');

function recordActivity(actorId, taskId, action, metadata = {}) {
  db.prepare(
    'INSERT INTO activities (_id, actorId, taskId, action, metadataJson, createdAt) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(uid('act'), actorId, taskId, action, JSON.stringify(metadata), new Date().toISOString());
}

function createNotification(userId, taskId, type, message) {
  if (!userId) return;
  const id = uid('not');
  const now = new Date().toISOString();
  db.prepare(
    'INSERT INTO notifications (_id, userId, taskId, type, message, readAt, createdAt) VALUES (?, ?, ?, ?, ?, NULL, ?)'
  ).run(id, userId, taskId || null, type, message, now);
  broadcastEvent('notification', { userId, taskId, type });
}

function syncDeadlineRemindersForUser(userId, accessibleTasks) {
  const today = new Date().toISOString().slice(0, 10);
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);

  for (const task of accessibleTasks) {
    if (task.archived || task.status === 'Completed' || !task.dueDate) continue;
    const recipient = task.assigneeId || task.ownerId;
    if (recipient !== userId) continue;

    if (task.dueDate < today) {
      const exists = db
        .prepare("SELECT _id FROM notifications WHERE userId = ? AND taskId = ? AND type = 'overdue'")
        .get(userId, task._id);
      if (!exists) {
        createNotification(
          userId,
          task._id,
          'overdue',
          `Overdue: "${task.title}" was due on ${task.dueDate}.`
        );
      }
    } else if (task.dueDate <= tomorrow) {
      const exists = db
        .prepare("SELECT _id FROM notifications WHERE userId = ? AND taskId = ? AND type = 'due_soon'")
        .get(userId, task._id);
      if (!exists) {
        createNotification(
          userId,
          task._id,
          'due_soon',
          `Upcoming deadline: "${task.title}" is due on ${task.dueDate}.`
        );
      }
    }
  }
}

module.exports = { recordActivity, createNotification, syncDeadlineRemindersForUser };
