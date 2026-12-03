import React from 'react';
import { Bell, CheckCheck, X } from 'lucide-react';
import { NotificationItem } from '../types';

interface NotificationPanelProps {
  notifications: NotificationItem[];
  onClose: () => void;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onOpenTask: (taskId: string) => void;
}

export const NotificationPanel: React.FC<NotificationPanelProps> = ({
  notifications,
  onClose,
  onMarkRead,
  onMarkAllRead,
  onOpenTask,
}) => {
  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 flex justify-end" onClick={onClose}>
      <div
        className="w-full max-w-sm bg-white h-full shadow-xl border-l border-slate-200 flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-slate-900 text-sm">
            <Bell className="w-4 h-4 text-indigo-600" />
            Notifications & Reminders
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onMarkAllRead}
              className="inline-flex items-center gap-1 text-xs text-indigo-600 hover:underline cursor-pointer"
            >
              <CheckCheck className="w-3.5 h-3.5" /> Mark all read
            </button>
            <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {notifications.length === 0 ? (
            <p className="text-xs text-slate-500 text-center py-8">No notifications yet.</p>
          ) : (
            notifications.map((n) => (
              <div
                key={n._id}
                className={`p-3 rounded-xl border text-xs transition ${
                  n.readAt
                    ? 'bg-slate-50 border-slate-200 text-slate-600'
                    : 'bg-indigo-50/70 border-indigo-200 text-slate-900'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-semibold uppercase text-[10px] tracking-wider text-indigo-700">
                    {n.type.replace(/_/g, ' ')}
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {n.createdAt.replace('T', ' ').slice(0, 16)}
                  </span>
                </div>
                <p className="text-xs leading-relaxed">{n.message}</p>
                <div className="mt-2 flex items-center gap-3">
                  {n.taskId && (
                    <button
                      type="button"
                      onClick={() => {
                        onOpenTask(n.taskId!);
                        onClose();
                      }}
                      className="text-indigo-600 font-medium hover:underline cursor-pointer"
                    >
                      Open Task
                    </button>
                  )}
                  {!n.readAt && (
                    <button
                      type="button"
                      onClick={() => onMarkRead(n._id)}
                      className="text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      Mark as read
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
