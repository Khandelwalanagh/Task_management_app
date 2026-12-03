import React from 'react';
import { AlertTriangle, CalendarClock, CheckCircle2, ClipboardList } from 'lucide-react';
import {
  DashboardSummary as DashboardData,
  PRIORITY_OPTIONS,
  STATUS_OPTIONS,
  Task,
  User,
} from '../types';

interface DashboardSummaryProps {
  summary: DashboardData;
  users: User[];
  onSelectTask: (task: Task) => void;
  onFilterStatus: (status: string) => void;
}

export const DashboardSummary: React.FC<DashboardSummaryProps> = ({
  summary,
  users,
  onSelectTask,
  onFilterStatus,
}) => {
  const userMap = new Map(users.map((u) => [u._id, u]));
  const total = summary.totalActive || 1;

  const statusColors: Record<string, string> = {
    'To Do': 'bg-slate-500',
    'In Progress': 'bg-indigo-600',
    Review: 'bg-sky-500',
    Blocked: 'bg-red-500',
    Completed: 'bg-emerald-500',
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Active Tasks</span>
            <ClipboardList className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1">{summary.totalActive}</div>
          <div className="text-xs text-slate-500 mt-1">Across permitted workspaces</div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Completed</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-emerald-600 mt-1">
            {summary.completedCount} ({summary.completionRate}%)
          </div>
          <div className="text-xs text-slate-500 mt-1">Overall completion trend</div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Overdue Tasks</span>
            <AlertTriangle className="w-4 h-4 text-red-600" />
          </div>
          <div className="text-2xl font-bold text-red-600 mt-1">{summary.overdueCount}</div>
          <div className="text-xs text-slate-500 mt-1">Require immediate review</div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Due Within 7 Days</span>
            <CalendarClock className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-bold text-amber-600 mt-1">{summary.upcomingCount}</div>
          <div className="text-xs text-slate-500 mt-1">Upcoming deadlines</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <h3 className="text-sm font-semibold text-slate-900 mb-4">Tasks by Status</h3>
          <div className="space-y-3">
            {STATUS_OPTIONS.map((st) => {
              const count = summary.byStatus[st] || 0;
              const pct = Math.round((count / total) * 100);
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => onFilterStatus(st)}
                  className="w-full text-left group cursor-pointer"
                >
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-medium text-slate-700 group-hover:text-indigo-600">
                      {st}
                    </span>
                    <span className="text-slate-500">
                      {count} ({pct}%)
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${statusColors[st] || 'bg-slate-400'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100">
            <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">
              Priority Breakdown
            </h4>
            <div className="grid grid-cols-4 gap-2">
              {PRIORITY_OPTIONS.map((p) => (
                <div key={p} className="rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-center">
                  <div className="text-xs text-slate-500">{p}</div>
                  <div className="text-lg font-bold text-slate-900">{summary.byPriority[p] || 0}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
            <h3 className="text-sm font-semibold text-slate-900 mb-3">Upcoming & Due Tasks</h3>
            {summary.upcomingTasks.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">
                No pending tasks with deadlines.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {summary.upcomingTasks.map((t) => {
                  const today = new Date().toISOString().slice(0, 10);
                  const isOverdue = t.dueDate && t.dueDate < today;
                  return (
                    <button
                      key={t._id}
                      type="button"
                      onClick={() => onSelectTask(t)}
                      className="w-full py-2.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 px-2 rounded-lg cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-800 truncate">{t.title}</div>
                        <div className="text-xs text-slate-500">
                          {t.status} · {t.priority}
                        </div>
                      </div>
                      <span
                        className={`text-xs font-medium shrink-0 ${
                          isOverdue ? 'text-red-600' : 'text-slate-600'
                        }`}
                      >
                        {t.dueDate}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
            <h3 className="text-sm font-semibold text-slate-900 mb-3">Recent Activity History</h3>
            {summary.recentActivities.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">No recent activity recorded.</p>
            ) : (
              <div className="space-y-2.5 max-h-56 overflow-y-auto">
                {summary.recentActivities.map((act) => {
                  const actor = userMap.get(act.actorId);
                  return (
                    <div key={act._id} className="text-xs flex items-start justify-between gap-2">
                      <div className="text-slate-700">
                        <span className="font-semibold">{actor?.name || 'User'}</span>{' '}
                        <span className="text-slate-500">
                          {act.action.toLowerCase().replace(/_/g, ' ')}
                        </span>
                      </div>
                      <span className="text-slate-400 shrink-0">
                        {act.createdAt.replace('T', ' ').slice(0, 16)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
