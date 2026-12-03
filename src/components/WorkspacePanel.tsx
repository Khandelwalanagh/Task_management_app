import React, { useState } from 'react';
import { Plus, UserMinus, UserPlus, Users } from 'lucide-react';
import { api } from '../api';
import { User, Workspace } from '../types';

interface WorkspacePanelProps {
  workspaces: Workspace[];
  users: User[];
  currentUser: User;
  onRefresh: () => Promise<void>;
  onOpenWorkspaceTasks: (workspaceId: string) => void;
}

export const WorkspacePanel: React.FC<WorkspacePanelProps> = ({
  workspaces,
  users,
  currentUser,
  onRefresh,
  onOpenWorkspaceTasks,
}) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [inviteEmails, setInviteEmails] = useState<Record<string, string>>({});
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const userMap = new Map(users.map((u) => [u._id, u]));

  const handleCreateWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    if (!name.trim()) return;
    try {
      await api.createWorkspace({ name: name.trim(), description: description.trim() });
      setName('');
      setDescription('');
      setMessage('Workspace created successfully.');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create workspace');
    }
  };

  const handleInvite = async (workspaceId: string) => {
    setError('');
    setMessage('');
    const email = (inviteEmails[workspaceId] || '').trim();
    if (!email) return;
    try {
      await api.addWorkspaceMember(workspaceId, email);
      setInviteEmails({ ...inviteEmails, [workspaceId]: '' });
      setMessage(`Added ${email} to workspace.`);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to invite member');
    }
  };

  const handleRemove = async (workspaceId: string, userId: string) => {
    setError('');
    setMessage('');
    try {
      await api.removeWorkspaceMember(workspaceId, userId);
      setMessage('Member removed from workspace.');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove member');
    }
  };

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}
      {message && (
        <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-sm text-emerald-700">
          {message}
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
        <h3 className="text-sm font-semibold text-slate-900 mb-3">Create Shared Team Workspace</h3>
        <form onSubmit={handleCreateWorkspace} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Workspace name (e.g., Design Team)"
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Short description (optional)"
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-lg cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Create Workspace
          </button>
        </form>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {workspaces.map((ws) => {
          const canManage = ws.ownerId === currentUser._id || currentUser.role === 'admin';
          return (
            <div key={ws._id} className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h4 className="font-semibold text-slate-900 flex items-center gap-2">
                    <Users className="w-4 h-4 text-indigo-600" />
                    {ws.name}
                  </h4>
                  {ws.description && <p className="text-xs text-slate-500 mt-1">{ws.description}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => onOpenWorkspaceTasks(ws._id)}
                  className="text-xs font-semibold text-indigo-600 hover:underline cursor-pointer shrink-0"
                >
                  View Tasks
                </button>
              </div>

              <div>
                <div className="text-xs font-semibold text-slate-500 uppercase mb-2">
                  Members ({ws.memberIds.length})
                </div>
                <div className="space-y-1.5">
                  {ws.memberIds.map((uid) => {
                    const member = userMap.get(uid);
                    const isOwner = uid === ws.ownerId;
                    return (
                      <div
                        key={uid}
                        className="flex items-center justify-between text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5"
                      >
                        <div>
                          <span className="font-medium text-slate-800">{member?.name || uid}</span>{' '}
                          <span className="text-slate-500">({member?.email})</span>
                          {isOwner && (
                            <span className="ml-1.5 text-[11px] bg-indigo-100 text-indigo-700 px-1.5 py-0.5 rounded">
                              Owner
                            </span>
                          )}
                        </div>
                        {canManage && !isOwner && (
                          <button
                            type="button"
                            onClick={() => handleRemove(ws._id, uid)}
                            title="Remove member"
                            className="text-red-600 hover:text-red-800 cursor-pointer"
                          >
                            <UserMinus className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {canManage && (
                <div className="flex gap-2 pt-2 border-t border-slate-100">
                  <input
                    type="email"
                    value={inviteEmails[ws._id] || ''}
                    onChange={(e) => setInviteEmails({ ...inviteEmails, [ws._id]: e.target.value })}
                    placeholder="Invite registered user by email..."
                    className="flex-1 px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={() => handleInvite(ws._id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5" /> Invite
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
