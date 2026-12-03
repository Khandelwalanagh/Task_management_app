import React from 'react';
import { Inbox, Plus } from 'lucide-react';
import { Task, TaskStatus, User, Workspace } from '../types';
import { TaskCard } from './TaskCard';

interface TaskListProps {
  tasks: Task[];
  users: User[];
  workspaces: Workspace[];
  onOpenTask: (task: Task) => void;
  onStatusChange: (taskId: string, status: TaskStatus) => void;
  onArchiveToggle: (task: Task) => void;
  onDelete: (taskId: string) => void;
  onCreateNew: () => void;
  onClearFilters: () => void;
}

export const TaskList: React.FC<TaskListProps> = ({
  tasks,
  users,
  workspaces,
  onOpenTask,
  onStatusChange,
  onArchiveToggle,
  onDelete,
  onCreateNew,
  onClearFilters,
}) => {
  if (tasks.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-dashed border-slate-300 p-10 text-center">
        <Inbox className="w-10 h-10 text-slate-400 mx-auto mb-3" />
        <h3 className="text-base font-semibold text-slate-800">No tasks found</h3>
        <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
          Create your first task or adjust your active search and filter criteria to view tasks.
        </p>
        <div className="mt-4 flex justify-center gap-2">
          <button
            type="button"
            onClick={onCreateNew}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-lg cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Create Task
          </button>
          <button
            type="button"
            onClick={onClearFilters}
            className="px-4 py-2 border border-slate-300 hover:bg-slate-50 text-slate-700 text-sm font-medium rounded-lg cursor-pointer"
          >
            Clear Filters
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
      {tasks.map((task) => (
        <TaskCard
          key={task._id}
          task={task}
          users={users}
          workspaces={workspaces}
          onOpen={onOpenTask}
          onStatusChange={onStatusChange}
          onArchiveToggle={onArchiveToggle}
          onDelete={onDelete}
        />
      ))}
    </div>
  );
};
