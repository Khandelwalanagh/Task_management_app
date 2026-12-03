import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlarmClock,
  Bell,
  CheckSquare,
  LayoutDashboard,
  ListTodo,
  LogOut,
  Menu,
  Moon,
  Plus,
  Shield,
  Sun,
  Timer,
  User as UserIcon,
  Users,
  X,
} from 'lucide-react';
import { api, getStoredToken, setStoredToken } from './api';
import { AdminPanel } from './components/AdminPanel';
import { DashboardSummary } from './components/DashboardSummary';
import { FilterBar } from './components/FilterBar';
import { LoginForm } from './components/LoginForm';
import { NotificationPanel } from './components/NotificationPanel';
import { ProfilePanel } from './components/ProfilePanel';
import { TaskDetailModal } from './components/TaskDetailModal';
import { TaskForm } from './components/TaskForm';
import { TaskList } from './components/TaskList';
import { TimerFacilityModal } from './components/TimerFacilityModal';
import { WorkspacePanel } from './components/WorkspacePanel';
import {
  AlarmItem,
  DashboardSummary as DashboardData,
  NotificationItem,
  Task,
  TaskStatus,
  TimeLogEntry,
  User,
  Workspace,
} from './types';
import { formatDuration, playChime } from './utils/sound';

type NavTab = 'dashboard' | 'tasks' | 'workspaces' | 'profile' | 'admin';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [tab, setTab] = useState<NavTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Dark Theme state persisted in localStorage
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    return localStorage.getItem('taskapp_theme') === 'dark';
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem('taskapp_theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  // Core data
  const [tasks, setTasks] = useState<Task[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [alarms, setAlarms] = useState<AlarmItem[]>([]);
  const [timeLogs, setTimeLogs] = useState<TimeLogEntry[]>([]);

  // Filters & sorting
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [workspaceFilter, setWorkspaceFilter] = useState('all');
  const [assigneeFilter, setAssigneeFilter] = useState('all');
  const [dueFilter, setDueFilter] = useState('all');
  const [sortBy, setSortBy] = useState('updatedAt');
  const [showArchived, setShowArchived] = useState(false);

  // Modals / Drawers
  const [taskFormOpen, setTaskFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [detailTaskId, setDetailTaskId] = useState<string | null>(null);
  const [notifOpen, setNotifOpen] = useState(false);
  const [timerOpen, setTimerOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Focus Timer state
  const [timerTotal, setTimerTotal] = useState(25 * 60);
  const [timerRemaining, setTimerRemaining] = useState(25 * 60);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerTaskId, setTimerTaskId] = useState('');

  // Stopwatch state
  const [swElapsedMs, setSwElapsedMs] = useState(0);
  const [swRunning, setSwRunning] = useState(false);
  const [swLaps, setSwLaps] = useState<number[]>([]);
  const [swTaskId, setSwTaskId] = useState('');
  const swLastTickRef = useRef<number>(Date.now());

  // Ringing alarm state
  const [ringingAlarm, setRingingAlarm] = useState<AlarmItem | null>(null);
  const lastFiredMinuteRef = useRef<string>('');

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 3500);
  }, []);

  const loadAll = useCallback(async () => {
    const [taskRes, userRes, wsRes, notifRes, dashRes, alarmRes, logRes] = await Promise.all([
      api.getTasks({
        q: search,
        status: statusFilter,
        priority: priorityFilter,
        workspaceId: workspaceFilter,
        assigneeId: assigneeFilter,
        dueFilter,
        sortBy,
        archived: String(showArchived),
      }),
      api.getUsers(),
      api.getWorkspaces(),
      api.getNotifications(),
      api.getDashboard(),
      api.getAlarms(),
      api.getTimeLogs(),
    ]);
    setTasks(taskRes.tasks);
    setUsers(userRes.users);
    setWorkspaces(wsRes.workspaces);
    setNotifications(notifRes.notifications);
    setDashboard(dashRes);
    setAlarms(alarmRes.alarms);
    setTimeLogs(logRes.timeLogs);
  }, [
    search,
    statusFilter,
    priorityFilter,
    workspaceFilter,
    assigneeFilter,
    dueFilter,
    sortBy,
    showArchived,
  ]);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setAuthChecking(false);
      return;
    }
    api
      .me()
      .then((res) => {
        setUser(res.user);
        if (res.user.preferences?.defaultView === 'list') {
          setTab('tasks');
        }
      })
      .catch(() => {
        setStoredToken(null);
      })
      .finally(() => setAuthChecking(false));
  }, []);

  useEffect(() => {
    if (!user) return;
    loadAll().catch((err) => {
      showToast(err instanceof Error ? err.message : 'Failed to load workspace data');
    });
  }, [user, loadAll, showToast]);

  // Countdown Timer tick
  useEffect(() => {
    if (!timerRunning) return;
    const id = setInterval(() => {
      setTimerRemaining((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          playChime('timer');
          showToast('Focus Timer completed!');
          if (user && timerTotal > 0) {
            api
              .createTimeLog({
                taskId: timerTaskId || null,
                mode: 'timer',
                durationSeconds: timerTotal,
                note: 'Completed focus timer',
              })
              .then(() => loadAll())
              .catch(() => {});
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [timerRunning, timerTotal, timerTaskId, user, loadAll, showToast]);

  // Stopwatch tick
  useEffect(() => {
    if (!swRunning) return;
    swLastTickRef.current = Date.now();
    const id = setInterval(() => {
      const now = Date.now();
      const delta = now - swLastTickRef.current;
      swLastTickRef.current = now;
      setSwElapsedMs((prev) => prev + delta);
    }, 100);
    return () => clearInterval(id);
  }, [swRunning]);

  // Alarm watcher (checks every second against local HH:MM)
  useEffect(() => {
    if (!user || alarms.length === 0) return;
    const id = setInterval(() => {
      const now = new Date();
      const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const minuteKey = `${now.toISOString().slice(0, 10)}_${hhmm}`;
      if (lastFiredMinuteRef.current === minuteKey) return;

      const match = alarms.find((a) => a.enabled && a.time === hhmm);
      if (match) {
        lastFiredMinuteRef.current = minuteKey;
        setRingingAlarm(match);
        playChime('alarm');
      }
    }, 1000);
    return () => clearInterval(id);
  }, [user, alarms]);

  // WebSocket real-time updates
  useEffect(() => {
    if (!user) return;
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.type === 'task_changed' || msg.type === 'workspace_updated' || msg.type === 'notification') {
          loadAll().catch(() => {});
        }
      } catch {
        // Ignore malformed WS message
      }
    };
    return () => ws.close();
  }, [user, loadAll]);

  const handleLogout = () => {
    setStoredToken(null);
    setUser(null);
    setTab('dashboard');
    setTimerRunning(false);
    setSwRunning(false);
  };

  const clearFilters = () => {
    setSearch('');
    setStatusFilter('all');
    setPriorityFilter('all');
    setWorkspaceFilter('all');
    setAssigneeFilter('all');
    setDueFilter('all');
    setSortBy('updatedAt');
    setShowArchived(false);
  };

  const handleSaveTask = async (payload: Record<string, unknown>) => {
    if (editingTask) {
      const res = await api.updateTask(editingTask._id, payload);
      showToast(
        res.spawnedRecurringTask
          ? 'Task completed & next recurring occurrence scheduled.'
          : 'Task updated successfully.'
      );
    } else {
      await api.createTask(payload);
      showToast('Task created successfully.');
    }
    setEditingTask(null);
    await loadAll();
  };

  const handleStatusChange = async (taskId: string, status: TaskStatus) => {
    try {
      const res = await api.updateTask(taskId, { status });
      await loadAll();
      if (res.spawnedRecurringTask) {
        showToast('Task completed & next recurring occurrence scheduled.');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update status');
    }
  };

  const handleArchiveToggle = async (task: Task) => {
    try {
      await api.updateTask(task._id, { archived: !task.archived });
      setDetailTaskId(null);
      await loadAll();
      showToast(task.archived ? 'Task restored from archive.' : 'Task archived.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to archive task');
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    try {
      await api.deleteTask(taskId);
      setDetailTaskId(null);
      await loadAll();
      showToast('Task deleted.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Permission denied');
    }
  };

  if (authChecking) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-slate-500">
        Verifying session...
      </div>
    );
  }

  if (!user) {
    return (
      <LoginForm
        darkMode={darkMode}
        onToggleDark={() => setDarkMode((d) => !d)}
        onSuccess={(loggedInUser) => {
          setUser(loggedInUser);
          setTab(loggedInUser.preferences?.defaultView === 'list' ? 'tasks' : 'dashboard');
        }}
      />
    );
  }

  const unreadCount = notifications.filter((n) => !n.readAt).length;
  const activeClockBadge = timerRunning
    ? formatDuration(timerRemaining)
    : swRunning
    ? formatDuration(Math.floor(swElapsedMs / 1000))
    : null;

  const navLinks: { id: NavTab; label: string; icon: React.ReactNode; adminOnly?: boolean }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'tasks', label: 'Tasks', icon: <ListTodo className="w-4 h-4" /> },
    { id: 'workspaces', label: 'Workspaces', icon: <Users className="w-4 h-4" /> },
    { id: 'profile', label: 'Profile', icon: <UserIcon className="w-4 h-4" /> },
    { id: 'admin', label: 'Admin RBAC', icon: <Shield className="w-4 h-4" />, adminOnly: true },
  ];

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col">
      {/* Ringing Alarm Banner */}
      {ringingAlarm && (
        <div className="bg-amber-500 text-slate-950 px-4 py-2.5 flex items-center justify-between gap-3 text-sm font-semibold">
          <div className="flex items-center gap-2">
            <AlarmClock className="w-4 h-4 animate-bounce" />
            <span>
              Alarm ({ringingAlarm.time}): {ringingAlarm.label}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setRingingAlarm(null)}
              className="px-3 py-1 bg-slate-900 text-white rounded-md text-xs cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Top Navigation */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="md:hidden p-1.5 rounded-lg border border-slate-200 text-slate-700"
              aria-label="Toggle Menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>

            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center">
                <CheckSquare className="w-4 h-4" />
              </div>
              <span className="font-bold text-slate-900 text-sm sm:text-base">
                Task Management App
              </span>
            </div>

            <nav className="hidden md:flex items-center gap-1 ml-4">
              {navLinks
                .filter((n) => !n.adminOnly || user.role === 'admin')
                .map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => setTab(n.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition cursor-pointer ${
                      tab === n.id
                        ? 'bg-indigo-50 text-indigo-700'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {n.icon}
                    {n.label}
                  </button>
                ))}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            {/* Timer / Stopwatch / Alarms Button */}
            <button
              type="button"
              onClick={() => setTimerOpen(true)}
              title="Timer, Stopwatch & Alarms"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                activeClockBadge
                  ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
                  : 'border-slate-200 hover:bg-slate-100 text-slate-700'
              }`}
            >
              <Timer className="w-4 h-4" />
              <span className="hidden sm:inline font-mono">
                {activeClockBadge || 'Timer'}
              </span>
            </button>

            {/* Dark Theme Button on Top */}
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              title={darkMode ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
              aria-label="Toggle Dark Theme"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-semibold cursor-pointer"
            >
              {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
              <span className="hidden lg:inline">{darkMode ? 'Light' : 'Dark'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setEditingTask(null);
                setTaskFormOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-semibold rounded-lg cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">New Task</span>
            </button>

            <button
              type="button"
              onClick={() => setNotifOpen(true)}
              className="relative p-2 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 cursor-pointer"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-red-600 text-white text-[10px] font-bold rounded-full px-1.5">
                  {unreadCount}
                </span>
              )}
            </button>

            <div className="hidden sm:flex items-center gap-2 pl-2 border-l border-slate-200">
              <div className="text-right">
                <div className="text-xs font-semibold text-slate-900">{user.name}</div>
                <div className="text-[11px] text-slate-500 capitalize">{user.role}</div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                title="Logout"
                className="p-2 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Drawer Navigation */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1">
            {navLinks
              .filter((n) => !n.adminOnly || user.role === 'admin')
              .map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => {
                    setTab(n.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium ${
                    tab === n.id ? 'bg-indigo-50 text-indigo-700' : 'text-slate-700'
                  }`}
                >
                  {n.icon}
                  {n.label}
                </button>
              ))}
            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-red-600"
            >
              <LogOut className="w-4 h-4" /> Logout ({user.name})
            </button>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-5">
        {tab === 'dashboard' && dashboard && (
          <DashboardSummary
            summary={dashboard}
            users={users}
            onSelectTask={(t) => setDetailTaskId(t._id)}
            onFilterStatus={(st) => {
              setStatusFilter(st);
              setTab('tasks');
            }}
          />
        )}

        {tab === 'tasks' && (
          <div className="space-y-4">
            <FilterBar
              search={search}
              onSearchChange={setSearch}
              status={statusFilter}
              onStatusChange={setStatusFilter}
              priority={priorityFilter}
              onPriorityChange={setPriorityFilter}
              workspaceId={workspaceFilter}
              onWorkspaceChange={setWorkspaceFilter}
              assigneeId={assigneeFilter}
              onAssigneeChange={setAssigneeFilter}
              dueFilter={dueFilter}
              onDueFilterChange={setDueFilter}
              sortBy={sortBy}
              onSortByChange={setSortBy}
              showArchived={showArchived}
              onShowArchivedChange={setShowArchived}
              workspaces={workspaces}
              users={users}
              onClear={clearFilters}
            />

            <TaskList
              tasks={tasks}
              users={users}
              workspaces={workspaces}
              onOpenTask={(t) => setDetailTaskId(t._id)}
              onStatusChange={handleStatusChange}
              onArchiveToggle={handleArchiveToggle}
              onDelete={handleDeleteTask}
              onCreateNew={() => {
                setEditingTask(null);
                setTaskFormOpen(true);
              }}
              onClearFilters={clearFilters}
            />
          </div>
        )}

        {tab === 'workspaces' && (
          <WorkspacePanel
            workspaces={workspaces}
            users={users}
            currentUser={user}
            onRefresh={loadAll}
            onOpenWorkspaceTasks={(wsId) => {
              setWorkspaceFilter(wsId);
              setTab('tasks');
            }}
          />
        )}

        {tab === 'profile' && (
          <ProfilePanel
            user={user}
            onUpdated={(updated) => {
              setUser(updated);
              loadAll();
            }}
          />
        )}

        {tab === 'admin' && user.role === 'admin' && (
          <AdminPanel currentUser={user} onRefresh={loadAll} />
        )}
      </main>

      {/* Modals */}
      {taskFormOpen && (
        <TaskForm
          initialTask={editingTask}
          currentUser={user}
          users={users}
          workspaces={workspaces}
          onClose={() => {
            setTaskFormOpen(false);
            setEditingTask(null);
          }}
          onSubmit={handleSaveTask}
        />
      )}

      {detailTaskId && (
        <TaskDetailModal
          taskId={detailTaskId}
          users={users}
          workspaces={workspaces}
          onClose={() => setDetailTaskId(null)}
          onEdit={(t) => {
            setDetailTaskId(null);
            setEditingTask(t);
            setTaskFormOpen(true);
          }}
          onArchiveToggle={handleArchiveToggle}
          onDelete={handleDeleteTask}
        />
      )}

      {notifOpen && (
        <NotificationPanel
          notifications={notifications}
          onClose={() => setNotifOpen(false)}
          onMarkRead={async (id) => {
            await api.markNotificationRead(id);
            await loadAll();
          }}
          onMarkAllRead={async () => {
            await api.markAllNotificationsRead();
            await loadAll();
          }}
          onOpenTask={(id) => setDetailTaskId(id)}
        />
      )}

      <TimerFacilityModal
        open={timerOpen}
        onClose={() => setTimerOpen(false)}
        tasks={tasks}
        timerRemaining={timerRemaining}
        timerTotal={timerTotal}
        timerRunning={timerRunning}
        timerTaskId={timerTaskId}
        onSetTimerTaskId={setTimerTaskId}
        onStartPauseTimer={() => setTimerRunning((r) => !r)}
        onResetTimer={(mins = 25) => {
          setTimerRunning(false);
          const secs = Math.max(60, mins * 60);
          setTimerTotal(secs);
          setTimerRemaining(secs);
        }}
        onSaveTimerProgress={async () => {
          const elapsed = Math.max(1, timerTotal - timerRemaining);
          await api.createTimeLog({
            taskId: timerTaskId || null,
            mode: 'timer',
            durationSeconds: elapsed,
            note: 'Logged from Focus Timer',
          });
          setTimerRunning(false);
          setTimerRemaining(timerTotal);
          await loadAll();
          showToast(`Logged ${formatDuration(elapsed)} to history.`);
        }}
        swElapsedMs={swElapsedMs}
        swRunning={swRunning}
        swLaps={swLaps}
        swTaskId={swTaskId}
        onSetSwTaskId={setSwTaskId}
        onStartPauseSw={() => setSwRunning((r) => !r)}
        onLapSw={() => setSwLaps((prev) => [swElapsedMs, ...prev])}
        onResetSw={() => {
          setSwRunning(false);
          setSwElapsedMs(0);
          setSwLaps([]);
        }}
        onSaveSwToTask={async () => {
          const secs = Math.max(1, Math.round(swElapsedMs / 1000));
          await api.createTimeLog({
            taskId: swTaskId || null,
            mode: 'stopwatch',
            durationSeconds: secs,
            note: 'Logged from Stopwatch',
          });
          setSwRunning(false);
          setSwElapsedMs(0);
          setSwLaps([]);
          await loadAll();
          showToast(`Saved ${formatDuration(secs)} stopwatch session.`);
        }}
        alarms={alarms}
        onCreateAlarm={async (time, label, taskId) => {
          await api.createAlarm({ time, label, taskId: taskId || null });
          await loadAll();
          showToast(`Alarm set for ${time}.`);
        }}
        onToggleAlarm={async (id, enabled) => {
          await api.toggleAlarm(id, enabled);
          await loadAll();
        }}
        onDeleteAlarm={async (id) => {
          await api.deleteAlarm(id);
          await loadAll();
        }}
        timeLogs={timeLogs}
      />

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white text-sm px-4 py-2.5 rounded-xl shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
