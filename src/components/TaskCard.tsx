import React from 'react';
import { Archive, Calendar, Repeat, Tag, Trash2, User as UserIcon } from 'lucide-react';
import { STATUS_OPTIONS, Task, TaskStatus, User, Workspace } from '../types';

interface TaskCardProps {
  task: Task;
  users: User[];
  workspaces: Workspace[];
  onOpen: (task: Task) => void;
  onStatusChange: (taskId: string, status: TaskStatus) => void;
  onArchiveToggle: (task: Task) => void;
  onDelete: (taskId: string) => void;
}

export const TaskCard: React.FC<TaskCardProps> = ({
  task,
  users,
  workspaces,
  onOpen,
  onStatusChange,
  onArchiveToggle,
  onDelete,
}) => {
  const assignee = users.find((u) => u._id === task.assigneeId);
  const workspace = workspaces.find((w) => w._id === task.workspaceId);
  const today = new Date().toISOString().slice(0, 10);
  const isOverdue = Boolean(task.dueDate && task.dueDate < today && task.status !== 'Completed');

  const priorityBadge: Record<string, string> = {
    Low: 'bg-slate-100 text-slate-700',
    Medium: 'bg-amber-100 text-amber-800',
    High: 'bg-orange-100 text-orange-800',
    Urgent: 'bg-red-100 text-red-700',
  };

  const statusBadge: Record<string, string> = {
    'To Do': 'bg-slate-100 text-slate-700',
    'In Progress': 'bg-indigo-100 text-indigo-700',
    Review: 'bg-sky-100 text-sky-700',
    Blocked: 'bg-red-100 text-red-700',
    Completed: 'bg-emerald-100 text-emerald-700',
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs hover:border-indigo-300 transition flex flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <button
          type="button"
          onClick={() => onOpen(task)}
          className="text-left flex-1 min-w-0 cursor-pointer"
        >
          <h3 className="font-semibold text-slate-900 text-sm sm:text-base hover:text-indigo-600 truncate">
            {task.title}
          </h3>
          {task.description && (
            <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">{task.description}</p>
          )}
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${priorityBadge[task.priority]}`}>
            {task.priority}
          </span>
          <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${statusBadge[task.status]}`}>
            {task.status}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
        {task.category && (
          <span className="inline-flex items-center gap-1 bg-slate-100 px-2 py-0.5 rounded-md">
            <Tag className="w-3 h-3" /> {task.category}
          </span>
        )}
        {task.labels.map((lbl) => (
          <span
            key={lbl}
            className="bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded-md border border-indigo-100"
          >
            {lbl}
          </span>
        ))}
        {task.recurrence !== 'none' && (
          <span className="inline-flex items-center gap-1 bg-purple-50 text-purple-700 px-2 py-0.5 rounded-md">
            <Repeat className="w-3 h-3" /> {task.recurrence}
          </span>
        )}
        <span className="text-slate-500">
          {workspace ? workspace.name : 'Personal (Private)'}
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
        <div className="flex flex-wrap items-center gap-3 text-slate-500">
          <span className="inline-flex items-center gap-1">
            <UserIcon className="w-3.5 h-3.5" />
            {assignee ? assignee.name : 'Unassigned'}
          </span>
          <span className={`inline-flex items-center gap-1 ${isOverdue ? 'text-red-600 font-semibold' : ''}`}>
            <Calendar className="w-3.5 h-3.5" />
            {task.dueDate ? (isOverdue ? `${task.dueDate} (Overdue)` : task.dueDate) : 'No due date'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <select
            aria-label="Update status"
            value={task.status}
            onChange={(e) => onStatusChange(task._id, e.target.value as TaskStatus)}
            className="text-xs border border-slate-300 rounded-md px-2 py-1 bg-white"
          >
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => onArchiveToggle(task)}
            title={task.archived ? 'Unarchive task' : 'Archive task'}
            className="p-1.5 rounded-md border border-slate-200 hover:bg-slate-100 text-slate-600 cursor-pointer"
          >
            <Archive className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => onDelete(task._id)}
            title="Delete task"
            className="p-1.5 rounded-md border border-red-200 hover:bg-red-50 text-red-600 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
