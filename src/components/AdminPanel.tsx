import React, { useEffect, useState } from 'react';
import { Shield } from 'lucide-react';
import { api } from '../api';
import { User, Workspace } from '../types';

interface AdminPanelProps {
  currentUser: User;
  onRefresh: () => Promise<void>;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({ currentUser, onRefresh }) => {
  const [users, setUsers] = useState<User[]>([]);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [totalTasks, setTotalTasks] = useState(0);
  const [error, setError] = useState('');

  const load = async () => {
    try {
      const res = await api.getAdminOverview();
      setUsers(res.users);
      setWorkspaces(res.workspaces);
      setTotalTasks(res.totalTasks);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Access denied');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const changeRole = async (userId: string, role: 'admin' | 'member') => {
    setError('');
    try {
      await api.updateUserRole(userId, role);
      await load();
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update role');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <Shield className="w-5 h-5 text-indigo-600" />
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Administration & Role-Based Access Control
          </h2>
          <p className="text-xs text-slate-500">
            Manage user roles (Administrator vs. Member) and view workspace counts.
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500">Registered Users</div>
          <div className="text-2xl font-bold text-slate-900 mt-1">{users.length}</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500">Shared Workspaces</div>
          <div className="text-2xl font-bold text-slate-900 mt-1">{workspaces.length}</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500">Total Stored Tasks</div>
          <div className="text-2xl font-bold text-slate-900 mt-1">{totalTasks}</div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto shadow-xs">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Created</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {users.map((u) => (
              <tr key={u._id}>
                <td className="px-4 py-3 font-medium text-slate-900">{u.name}</td>
                <td className="px-4 py-3 text-slate-600">{u.email}</td>
                <td className="px-4 py-3">
                  <select
                    value={u.role}
                    disabled={u._id === currentUser._id}
                    onChange={(e) => changeRole(u._id, e.target.value as 'admin' | 'member')}
                    className="px-2.5 py-1 text-xs border border-slate-300 rounded-md bg-white disabled:bg-slate-100"
                  >
                    <option value="member">Member</option>
                    <option value="admin">Administrator</option>
                  </select>
                </td>
                <td className="px-4 py-3 text-xs text-slate-500">
                  {u.createdAt.slice(0, 10)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
