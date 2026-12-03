import React, { useEffect, useState } from 'react';
import { Archive, Edit2, MessageSquare, Send, Trash2, X } from 'lucide-react';
import { api } from '../api';
import { Activity, Comment, Task, User, Workspace } from '../types';

interface TaskDetailModalProps {
  taskId: string;
  users: User[];
  workspaces: Workspace[];
  onClose: () => void;
  onEdit: (task: Task) => void;
  onArchiveToggle: (task: Task) => void;
  onDelete: (taskId: string) => void;
}

export const TaskDetailModal: React.FC<TaskDetailModalProps> = ({
  taskId,
  users,
  workspaces,
  onClose,
  onEdit,
  onArchiveToggle,
  onDelete,
}) => {
  const [task, setTask] = useState<Task | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [commentBody, setCommentBody] = useState('');
  const [error, setError] = useState('');

  const userMap = new Map(users.map((u) => [u._id, u]));

  const load = async () => {
    try {
      const res = await api.getTaskDetail(taskId);
      setTask(res.task);
      setComments(res.comments);
      setActivities(res.activities);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load task');
    }
  };

  useEffect(() => {
    load();
  }, [taskId]);

  const submitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentBody.trim()) return;
    try {
      await api.addComment(taskId, commentBody.trim());
      setCommentBody('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to post comment');
    }
  };

  if (!task && !error) {
    return (
      <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
        <div className="bg-white rounded-xl p-6 text-sm text-slate-600">Loading task details...</div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900 truncate">
            {task ? task.title : 'Task Details'}
          </h2>
          <div className="flex items-center gap-1.5 shrink-0">
            {task && (
              <>
                <button
                  type="button"
                  onClick={() => onEdit(task)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  <Edit2 className="w-3.5 h-3.5" /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => onArchiveToggle(task)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  <Archive className="w-3.5 h-3.5" /> {task.archived ? 'Unarchive' : 'Archive'}
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(task._id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-red-200 text-red-600 rounded-lg hover:bg-red-50 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Delete
                </button>
              </>
            )}
            <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-5 overflow-y-auto space-y-5">
          {error && (
            <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">
              {error}
            </div>
          )}

          {task && (
            <>
              {task.description && (
                <div>
                  <h4 className="text-xs font-semibold text-slate-500 uppercase mb-1">Description</h4>
                  <p className="text-sm text-slate-700 whitespace-pre-wrap">{task.description}</p>
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-slate-50 rounded-xl p-3.5 border border-slate-200 text-xs">
                <div>
                  <span className="text-slate-500 block">Status</span>
                  <span className="font-semibold text-slate-900">{task.status}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Priority</span>
                  <span className="font-semibold text-slate-900">{task.priority}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Due Date</span>
                  <span className="font-semibold text-slate-900">{task.dueDate || 'None'}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Owner</span>
                  <span className="font-semibold text-slate-900">
                    {userMap.get(task.ownerId)?.name || 'Unknown'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Assignee</span>
                  <span className="font-semibold text-slate-900">
                    {task.assigneeId ? userMap.get(task.assigneeId)?.name || 'Unknown' : 'Unassigned'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Workspace</span>
                  <span className="font-semibold text-slate-900">
                    {task.workspaceId
                      ? workspaces.find((w) => w._id === task.workspaceId)?.name || 'Workspace'
                      : 'Personal (Private)'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Category</span>
                  <span className="font-semibold text-slate-900">{task.category || 'None'}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Recurrence</span>
                  <span className="font-semibold text-slate-900 capitalize">{task.recurrence}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Labels</span>
                  <span className="font-semibold text-slate-900">
                    {task.labels.length ? task.labels.join(', ') : 'None'}
                  </span>
                </div>
              </div>

              {/* Comments */}
              <div>
                <h4 className="text-xs font-semibold text-slate-500 uppercase mb-2 flex items-center gap-1.5">
                  <MessageSquare className="w-3.5 h-3.5" /> Comments ({comments.length})
                </h4>
                <div className="space-y-2 mb-3">
                  {comments.length === 0 ? (
                    <p className="text-xs text-slate-500">No comments yet.</p>
                  ) : (
                    comments.map((c) => (
                      <div key={c._id} className="rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-xs">
                        <div className="flex justify-between text-slate-500 mb-1">
                          <span className="font-semibold text-slate-800">
                            {userMap.get(c.authorId)?.name || 'User'}
                          </span>
                          <span>{c.createdAt.replace('T', ' ').slice(0, 16)}</span>
                        </div>
                        <p className="text-slate-700">{c.body}</p>
                      </div>
                    ))
                  )}
                </div>

                <form onSubmit={submitComment} className="flex gap-2">
                  <input
                    type="text"
                    value={commentBody}
                    onChange={(e) => setCommentBody(e.target.value)}
                    placeholder="Write a comment..."
                    className="flex-1 px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" /> Post
                  </button>
                </form>
              </div>

              {/* Activity History */}
              <div>
                <h4 className="text-xs font-semibold text-slate-500 uppercase mb-2">
                  Activity History ({activities.length})
                </h4>
                <div className="space-y-1.5">
                  {activities.map((a) => (
                    <div
                      key={a._id}
                      className="text-xs flex items-center justify-between gap-2 py-1 border-b border-slate-100"
                    >
                      <span className="text-slate-700">
                        <strong>{userMap.get(a.actorId)?.name || 'User'}</strong>{' '}
                        {a.action.toLowerCase().replace(/_/g, ' ')}{' '}
                        {a.metadata && Object.keys(a.metadata).length > 0 && (
                          <span className="text-slate-500">({JSON.stringify(a.metadata)})</span>
                        )}
                      </span>
                      <span className="text-slate-400 shrink-0">
                        {a.createdAt.replace('T', ' ').slice(0, 16)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
