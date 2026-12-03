import React, { useState } from 'react';
import { Save } from 'lucide-react';
import { api } from '../api';
import { User } from '../types';

interface ProfilePanelProps {
  user: User;
  onUpdated: (user: User) => void;
}

export const ProfilePanel: React.FC<ProfilePanelProps> = ({ user, onUpdated }) => {
  const [name, setName] = useState(user.name);
  const [emailReminders, setEmailReminders] = useState(
    user.preferences?.emailReminders ?? true
  );
  const [defaultView, setDefaultView] = useState<'dashboard' | 'list'>(
    user.preferences?.defaultView ?? 'dashboard'
  );
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      const payload: Record<string, unknown> = {
        name,
        preferences: { emailReminders, defaultView },
      };
      if (newPassword) {
        payload.currentPassword = currentPassword;
        payload.newPassword = newPassword;
      }
      const res = await api.updateProfile(payload);
      onUpdated(res.user);
      setCurrentPassword('');
      setNewPassword('');
      setMessage('Profile and preferences saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update profile');
    }
  };

  return (
    <div className="max-w-xl bg-white rounded-xl border border-slate-200 p-6 shadow-xs">
      <h2 className="text-base font-bold text-slate-900 mb-1">User Profile & Preferences</h2>
      <p className="text-xs text-slate-500 mb-5">
        Manage your account details, default workspace view, and password.
      </p>

      {error && (
        <div className="mb-4 rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}
      {message && (
        <div className="mb-4 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-sm text-emerald-700">
          {message}
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
            <input
              type="email"
              disabled
              value={user.email}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-slate-100 text-slate-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Role</label>
            <input
              type="text"
              disabled
              value={user.role.toUpperCase()}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-slate-100 text-slate-500"
            />
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100 space-y-3">
          <h3 className="text-xs font-semibold text-slate-500 uppercase">Preferences</h3>
          <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={emailReminders}
              onChange={(e) => setEmailReminders(e.target.checked)}
            />
            Enable deadline & assignment reminders
          </label>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Default Landing View
            </label>
            <select
              value={defaultView}
              onChange={(e) => setDefaultView(e.target.value as 'dashboard' | 'list')}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="dashboard">Dashboard Summary</option>
              <option value="list">Task List</option>
            </select>
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100 space-y-3">
          <h3 className="text-xs font-semibold text-slate-500 uppercase">
            Change Password (Optional)
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Current password"
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New password (min 6 chars)"
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
        </div>

        <button
          type="submit"
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-lg cursor-pointer"
        >
          <Save className="w-4 h-4" /> Save Profile
        </button>
      </form>
    </div>
  );
};
