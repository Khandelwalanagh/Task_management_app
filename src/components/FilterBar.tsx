import React from 'react';
import { Search, X } from 'lucide-react';
import { PRIORITY_OPTIONS, STATUS_OPTIONS, User, Workspace } from '../types';

interface FilterBarProps {
  search: string;
  onSearchChange: (val: string) => void;
  status: string;
  onStatusChange: (val: string) => void;
  priority: string;
  onPriorityChange: (val: string) => void;
  workspaceId: string;
  onWorkspaceChange: (val: string) => void;
  assigneeId: string;
  onAssigneeChange: (val: string) => void;
  dueFilter: string;
  onDueFilterChange: (val: string) => void;
  sortBy: string;
  onSortByChange: (val: string) => void;
  showArchived: boolean;
  onShowArchivedChange: (val: boolean) => void;
  workspaces: Workspace[];
  users: User[];
  onClear: () => void;
}

export const FilterBar: React.FC<FilterBarProps> = ({
  search,
  onSearchChange,
  status,
  onStatusChange,
  priority,
  onPriorityChange,
  workspaceId,
  onWorkspaceChange,
  assigneeId,
  onAssigneeChange,
  dueFilter,
  onDueFilterChange,
  sortBy,
  onSortByChange,
  showArchived,
  onShowArchivedChange,
  workspaces,
  users,
  onClear,
}) => {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-xs space-y-3">
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search by title, description, category, or label..."
            className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <select
          value={status}
          onChange={(e) => onStatusChange(e.target.value)}
          className="px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg bg-white"
        >
          <option value="all">All Statuses</option>
          {STATUS_OPTIONS.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <select
          value={priority}
          onChange={(e) => onPriorityChange(e.target.value)}
          className="px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg bg-white"
        >
          <option value="all">All Priorities</option>
          {PRIORITY_OPTIONS.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>

        <select
          value={workspaceId}
          onChange={(e) => onWorkspaceChange(e.target.value)}
          className="px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg bg-white"
        >
          <option value="all">All Workspaces</option>
          <option value="personal">Personal (Private)</option>
          {workspaces.map((ws) => (
            <option key={ws._id} value={ws._id}>
              {ws.name}
            </option>
          ))}
        </select>

        <select
          value={assigneeId}
          onChange={(e) => onAssigneeChange(e.target.value)}
          className="px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg bg-white"
        >
          <option value="all">All Assignees</option>
          {users.map((u) => (
            <option key={u._id} value={u._id}>
              {u.name}
            </option>
          ))}
        </select>

        <select
          value={dueFilter}
          onChange={(e) => onDueFilterChange(e.target.value)}
          className="px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg bg-white"
        >
          <option value="all">Any Due Date</option>
          <option value="overdue">Overdue</option>
          <option value="today">Due Today</option>
          <option value="upcoming">Upcoming (7 Days)</option>
        </select>

        <select
          value={sortBy}
          onChange={(e) => onSortByChange(e.target.value)}
          className="px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg bg-white"
        >
          <option value="updatedAt">Sort: Recently Updated</option>
          <option value="dueDate">Sort: Due Date</option>
          <option value="priority">Sort: Priority</option>
        </select>
      </div>

      <div className="flex items-center justify-between pt-1 border-t border-slate-100 text-xs">
        <label className="flex items-center gap-2 text-slate-600 cursor-pointer">
          <input
            type="checkbox"
            checked={showArchived}
            onChange={(e) => onShowArchivedChange(e.target.checked)}
          />
          Show Archived Tasks
        </label>

        <button
          type="button"
          onClick={onClear}
          className="inline-flex items-center gap-1 text-slate-600 hover:text-indigo-600 font-medium cursor-pointer"
        >
          <X className="w-3.5 h-3.5" /> Clear Filters
        </button>
      </div>
    </div>
  );
};
