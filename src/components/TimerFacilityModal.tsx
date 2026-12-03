import React, { useState } from 'react';
import {
  AlarmClock,
  Flag,
  History,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Save,
  Timer,
  Trash2,
  Watch,
  X,
} from 'lucide-react';
import { AlarmItem, Task, TimeLogEntry } from '../types';
import { formatDuration } from '../utils/sound';

interface TimerFacilityModalProps {
  open: boolean;
  onClose: () => void;
  tasks: Task[];
  // Countdown Timer state (managed in App so it keeps ticking when closed)
  timerRemaining: number;
  timerTotal: number;
  timerRunning: boolean;
  timerTaskId: string;
  onSetTimerTaskId: (id: string) => void;
  onStartPauseTimer: () => void;
  onResetTimer: (minutes?: number) => void;
  onSaveTimerProgress: () => Promise<void>;
  // Stopwatch state
  swElapsedMs: number;
  swRunning: boolean;
  swLaps: number[];
  swTaskId: string;
  onSetSwTaskId: (id: string) => void;
  onStartPauseSw: () => void;
  onLapSw: () => void;
  onResetSw: () => void;
  onSaveSwToTask: () => Promise<void>;
  // Alarms
  alarms: AlarmItem[];
  onCreateAlarm: (time: string, label: string, taskId: string) => Promise<void>;
  onToggleAlarm: (id: string, enabled: boolean) => Promise<void>;
  onDeleteAlarm: (id: string) => Promise<void>;
  // Time Logs history
  timeLogs: TimeLogEntry[];
}

export const TimerFacilityModal: React.FC<TimerFacilityModalProps> = ({
  open,
  onClose,
  tasks,
  timerRemaining,
  timerTotal,
  timerRunning,
  timerTaskId,
  onSetTimerTaskId,
  onStartPauseTimer,
  onResetTimer,
  onSaveTimerProgress,
  swElapsedMs,
  swRunning,
  swLaps,
  swTaskId,
  onSetSwTaskId,
  onStartPauseSw,
  onLapSw,
  onResetSw,
  onSaveSwToTask,
  alarms,
  onCreateAlarm,
  onToggleAlarm,
  onDeleteAlarm,
  timeLogs,
}) => {
  const [subTab, setSubTab] = useState<'timer' | 'stopwatch' | 'alarms' | 'logs'>('timer');
  const [customMinutes, setCustomMinutes] = useState('25');
  const [alarmTime, setAlarmTime] = useState('09:00');
  const [alarmLabel, setAlarmLabel] = useState('');
  const [alarmTaskId, setAlarmTaskId] = useState('');

  if (!open) return null;

  const activeTasks = tasks.filter((t) => !t.archived);
  const timerElapsed = Math.max(0, timerTotal - timerRemaining);
  const timerPct = timerTotal > 0 ? Math.round(((timerTotal - timerRemaining) / timerTotal) * 100) : 0;

  const formatStopwatch = (ms: number) => {
    const totalSec = Math.floor(ms / 1000);
    const tenths = Math.floor((ms % 1000) / 100);
    return `${formatDuration(totalSec)}.${tenths}`;
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Timer className="w-5 h-5 text-indigo-600" />
            <h2 className="text-base font-bold text-slate-900">
              Time Tracker, Stopwatch & Alarms
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sub-navigation */}
        <div className="px-5 pt-3 pb-2 border-b border-slate-100 flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSubTab('timer')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              subTab === 'timer'
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Timer className="w-3.5 h-3.5" /> Focus Timer
          </button>
          <button
            type="button"
            onClick={() => setSubTab('stopwatch')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              subTab === 'stopwatch'
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Watch className="w-3.5 h-3.5" /> Stopwatch
          </button>
          <button
            type="button"
            onClick={() => setSubTab('alarms')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              subTab === 'alarms'
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <AlarmClock className="w-3.5 h-3.5" /> Alarms ({alarms.filter((a) => a.enabled).length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('logs')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              subTab === 'logs'
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <History className="w-3.5 h-3.5" /> Tracked History ({timeLogs.length})
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5">
          {/* TAB 1: COUNTDOWN / FOCUS TIMER */}
          {subTab === 'timer' && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-6 text-center space-y-3">
                <div className="text-5xl font-mono font-bold tracking-tight text-slate-900">
                  {formatDuration(timerRemaining)}
                </div>
                <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-indigo-600 transition-all duration-300"
                    style={{ width: `${timerPct}%` }}
                  />
                </div>
                <div className="flex items-center justify-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={onStartPauseTimer}
                    className="inline-flex items-center gap-1.5 px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-lg cursor-pointer"
                  >
                    {timerRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                    {timerRunning ? 'Pause' : 'Start'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onResetTimer(Number(customMinutes) || 25)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 border border-slate-300 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" /> Reset
                  </button>
                  {timerElapsed >= 5 && (
                    <button
                      type="button"
                      onClick={onSaveTimerProgress}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg cursor-pointer"
                    >
                      <Save className="w-4 h-4" /> Log {formatDuration(timerElapsed)}
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Preset / Custom Duration (Minutes)
                  </label>
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {[5, 15, 25, 45, 60].map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => {
                          setCustomMinutes(String(m));
                          onResetTimer(m);
                        }}
                        className="px-2.5 py-1 text-xs font-medium rounded-md border border-slate-300 hover:bg-slate-100 cursor-pointer"
                      >
                        {m}m
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min={1}
                      max={480}
                      value={customMinutes}
                      onChange={(e) => setCustomMinutes(e.target.value)}
                      className="w-24 px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg"
                    />
                    <button
                      type="button"
                      onClick={() => onResetTimer(Math.max(1, Number(customMinutes) || 25))}
                      className="px-3 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                    >
                      Set Minutes
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Link to Task (Optional)
                  </label>
                  <select
                    value={timerTaskId}
                    onChange={(e) => onSetTimerTaskId(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="">General Focus Session (No Task)</option>
                    {activeTasks.map((t) => (
                      <option key={t._id} value={t._id}>
                        {t.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: STOPWATCH */}
          {subTab === 'stopwatch' && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-6 text-center space-y-3">
                <div className="text-5xl font-mono font-bold tracking-tight text-slate-900">
                  {formatStopwatch(swElapsedMs)}
                </div>
                <div className="flex items-center justify-center gap-2 pt-2 flex-wrap">
                  <button
                    type="button"
                    onClick={onStartPauseSw}
                    className="inline-flex items-center gap-1.5 px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-lg cursor-pointer"
                  >
                    {swRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                    {swRunning ? 'Pause' : 'Start'}
                  </button>
                  <button
                    type="button"
                    onClick={onLapSw}
                    disabled={!swRunning && swElapsedMs === 0}
                    className="inline-flex items-center gap-1.5 px-4 py-2 border border-slate-300 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 cursor-pointer"
                  >
                    <Flag className="w-4 h-4" /> Lap
                  </button>
                  <button
                    type="button"
                    onClick={onResetSw}
                    className="inline-flex items-center gap-1.5 px-4 py-2 border border-slate-300 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" /> Reset
                  </button>
                  {swElapsedMs >= 1000 && (
                    <button
                      type="button"
                      onClick={onSaveSwToTask}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg cursor-pointer"
                    >
                      <Save className="w-4 h-4" /> Save Time
                    </button>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Track Stopwatch Time Against Task
                </label>
                <select
                  value={swTaskId}
                  onChange={(e) => onSetSwTaskId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="">General Time Entry (No Task)</option>
                  {activeTasks.map((t) => (
                    <option key={t._id} value={t._id}>
                      {t.title}
                    </option>
                  ))}
                </select>
              </div>

              {swLaps.length > 0 && (
                <div>
                  <h4 className="text-xs font-semibold text-slate-500 uppercase mb-2">
                    Recorded Laps ({swLaps.length})
                  </h4>
                  <div className="max-h-40 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-xl">
                    {swLaps.map((lapMs, i) => (
                      <div key={i} className="px-3 py-2 flex justify-between text-xs font-mono">
                        <span className="text-slate-500">Lap {swLaps.length - i}</span>
                        <span className="font-semibold text-slate-900">{formatStopwatch(lapMs)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: ALARMS */}
          {subTab === 'alarms' && (
            <div className="space-y-4">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await onCreateAlarm(alarmTime, alarmLabel || 'Task Alarm', alarmTaskId);
                  setAlarmLabel('');
                }}
                className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3"
              >
                <h4 className="text-xs font-semibold text-slate-700 uppercase">Create Alarm</h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    type="time"
                    required
                    value={alarmTime}
                    onChange={(e) => setAlarmTime(e.target.value)}
                    className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  <input
                    type="text"
                    value={alarmLabel}
                    onChange={(e) => setAlarmLabel(e.target.value)}
                    placeholder="Alarm label (e.g., Standup)"
                    className="sm:col-span-2 px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="flex gap-2">
                  <select
                    value={alarmTaskId}
                    onChange={(e) => setAlarmTaskId(e.target.value)}
                    className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="">Optional: Link to a task</option>
                    {activeTasks.map((t) => (
                      <option key={t._id} value={t._id}>
                        {t.title}
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    <Plus className="w-4 h-4" /> Add Alarm
                  </button>
                </div>
              </form>

              <div className="space-y-2">
                {alarms.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-6">No alarms set yet.</p>
                ) : (
                  alarms.map((a) => {
                    const linked = tasks.find((t) => t._id === a.taskId);
                    return (
                      <div
                        key={a._id}
                        className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 bg-white"
                      >
                        <div>
                          <div className="flex items-center gap-2.5">
                            <span className="text-lg font-mono font-bold text-slate-900">
                              {a.time}
                            </span>
                            <span className="text-sm font-medium text-slate-800">{a.label}</span>
                          </div>
                          {linked && (
                            <div className="text-xs text-slate-500 mt-0.5">Task: {linked.title}</div>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onToggleAlarm(a._id, !a.enabled)}
                            className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer ${
                              a.enabled
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {a.enabled ? 'ON' : 'OFF'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteAlarm(a._id)}
                            className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* TAB 4: TRACKED TIME HISTORY */}
          {subTab === 'logs' && (
            <div className="space-y-2">
              {timeLogs.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-6">
                  No time sessions saved yet. Use the Focus Timer or Stopwatch to record time.
                </p>
              ) : (
                timeLogs.map((log) => (
                  <div
                    key={log._id}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-slate-900">
                        {log.taskTitle || 'General Focus Session'}
                      </div>
                      <div className="text-slate-500 mt-0.5">
                        Mode: <span className="capitalize">{log.mode}</span> ·{' '}
                        {log.createdAt.replace('T', ' ').slice(0, 16)}
                      </div>
                    </div>
                    <span className="font-mono font-bold text-indigo-600 text-sm">
                      {formatDuration(log.durationSeconds)}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
