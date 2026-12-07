import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Zap,
} from 'lucide-react';
import { DragEvent, FormEvent, useEffect, useMemo, useState } from 'react';
import {
  ProjectRoom,
  ReassignmentAction,
  SKILL_CATEGORIES,
  SkillCategory,
  StudentProfile,
  TASK_STATUSES,
  TaskItem,
  TaskStatus,
} from '../types';
import { computeProjectHealth } from '../utils/skillsyncLogic';
import { Avatar } from './Avatar';

interface CommandDashboardViewProps {
  room: ProjectRoom;
  rooms: ProjectRoom[];
  students: StudentProfile[];
  onSelectRoom: (roomId: string) => void;
  onAddTask: (
    roomId: string,
    payload: {
      title: string;
      description: string;
      requiredSkill: SkillCategory;
      assigneeId: string;
      estimatedMinutes: number;
    }
  ) => Promise<void>;
  onUpdateTask: (
    roomId: string,
    taskId: string,
    patch: Partial<TaskItem>
  ) => Promise<void>;
  onRunAiPlanner: (
    roomId: string,
    payload: {
      title: string;
      problemStatement: string;
      durationLabel: string;
      replaceExisting: boolean;
    }
  ) => Promise<{ generatedCount: number }>;
  onRunRebalance: (
    roomId: string
  ) => Promise<{ actions: ReassignmentAction[]; summary: string }>;
}

function formatCountdown(msRemaining: number): string {
  const clamped = Math.max(0, Math.floor(msRemaining / 1000));
  const hrs = Math.floor(clamped / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const secs = clamped % 60;
  return [hrs, mins, secs].map((n) => String(n).padStart(2, '0')).join(':');
}

function formatHuddleTimer(secondsLeft: number): string {
  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function CommandDashboardView({
  room,
  rooms,
  students,
  onSelectRoom,
  onAddTask,
  onUpdateTask,
  onRunAiPlanner,
  onRunRebalance,
}: CommandDashboardViewProps) {
  const members = useMemo(
    () => students.filter((s) => room.memberIds.includes(s.id)),
    [students, room.memberIds]
  );
  const memberMap = useMemo(
    () => new Map(students.map((s) => [s.id, s])),
    [students]
  );

  // Live deadline countdown
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const msRemaining = Math.max(0, new Date(room.deadlineIso).getTime() - nowMs);
  const health = useMemo(
    () => computeProjectHealth(room.tasks, room.deadlineIso, nowMs),
    [room.tasks, room.deadlineIso, nowMs]
  );

  // 10-minute Blocker SOS Focus Huddle timer
  const [huddleSeconds, setHuddleSeconds] = useState(600);
  const [huddleRunning, setHuddleRunning] = useState(false);
  useEffect(() => {
    if (!huddleRunning) return;
    const id = window.setInterval(() => {
      setHuddleSeconds((prev) => {
        if (prev <= 1) {
          setHuddleRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [huddleRunning]);

  const sosTasks = useMemo(
    () => room.tasks.filter((t) => t.sosActive && t.status !== 'Completed'),
    [room.tasks]
  );

  // AI Project Planner state
  const [showPlanner, setShowPlanner] = useState(false);
  const [planTitle, setPlanTitle] = useState(room.title);
  const [planProblem, setPlanProblem] = useState(room.problemStatement);
  const [planDuration, setPlanDuration] = useState(room.durationLabel);
  const [replaceExisting, setReplaceExisting] = useState(false);
  const [planning, setPlanning] = useState(false);
  const [plannerMessage, setPlannerMessage] = useState<string | null>(null);
  const [plannerError, setPlannerError] = useState<string | null>(null);

  useEffect(() => {
    setPlanTitle(room.title);
    setPlanProblem(room.problemStatement);
    setPlanDuration(room.durationLabel);
  }, [room.id, room.title, room.problemStatement, room.durationLabel]);

  // Manual task form state
  const [showAddTask, setShowAddTask] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDesc, setNewTaskDesc] = useState('');
  const [newTaskSkill, setNewTaskSkill] = useState<SkillCategory>('Frontend');
  const [newTaskAssignee, setNewTaskAssignee] = useState(members[0]?.id ?? '');
  const [newTaskMinutes, setNewTaskMinutes] = useState(60);

  // Panic mode rebalancer state
  const [rebalancing, setRebalancing] = useState(false);
  const [rebalanceResult, setRebalanceResult] = useState<{
    actions: ReassignmentAction[];
    summary: string;
  } | null>(null);
  const [rebalanceError, setRebalanceError] = useState<string | null>(null);

  // SOS inline prompt per task
  const [sosPromptTaskId, setSosPromptTaskId] = useState<string | null>(null);
  const [sosNote, setSosNote] = useState('');

  // Drag state
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);

  const handlePlanSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setPlannerError(null);
    setPlannerMessage(null);
    if (!planTitle.trim() || !planProblem.trim()) {
      setPlannerError('Enter both a project title and problem description.');
      return;
    }
    setPlanning(true);
    try {
      const res = await onRunAiPlanner(room.id, {
        title: planTitle.trim(),
        problemStatement: planProblem.trim(),
        durationLabel: planDuration,
        replaceExisting,
      });
      setPlannerMessage(
        `Generated ${res.generatedCount} role-matched tasks assigned across your team.`
      );
    } catch (err) {
      setPlannerError(err instanceof Error ? err.message : 'AI planning failed.');
    } finally {
      setPlanning(false);
    }
  };

  const handleManualTaskSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    await onAddTask(room.id, {
      title: newTaskTitle.trim(),
      description: newTaskDesc.trim(),
      requiredSkill: newTaskSkill,
      assigneeId: newTaskAssignee || members[0]?.id || '',
      estimatedMinutes: newTaskMinutes,
    });
    setNewTaskTitle('');
    setNewTaskDesc('');
    setShowAddTask(false);
  };

  const handlePanicRebalance = async () => {
    setRebalancing(true);
    setRebalanceError(null);
    try {
      const result = await onRunRebalance(room.id);
      setRebalanceResult(result);
    } catch (err) {
      setRebalanceError(err instanceof Error ? err.message : 'Failed to rebalance workload.');
    } finally {
      setRebalancing(false);
    }
  };

  const handleRaiseSos = async (taskId: string) => {
    const desc =
      sosNote.trim() || 'Blocked on integration or API issue — requesting teammate huddle.';
    await onUpdateTask(room.id, taskId, {
      status: 'Blocked',
      sosActive: true,
      sosDescription: desc,
    });
    setSosPromptTaskId(null);
    setSosNote('');
    setHuddleSeconds(600);
    setHuddleRunning(true);
  };

  const handleResolveSos = async (taskId: string) => {
    await onUpdateTask(room.id, taskId, {
      status: 'In Progress',
      sosActive: false,
    });
    setHuddleRunning(false);
  };

  const handleDropOnColumn = async (e: DragEvent, targetStatus: TaskStatus) => {
    e.preventDefault();
    const taskId = draggedTaskId || e.dataTransfer.getData('text/plain');
    setDraggedTaskId(null);
    if (!taskId) return;
    const task = room.tasks.find((t) => t.id === taskId);
    if (!task || task.status === targetStatus) return;
    await onUpdateTask(room.id, taskId, {
      status: targetStatus,
      sosActive: targetStatus === 'Completed' ? false : task.sosActive,
    });
  };

  const healthStyles =
    health.status === 'On Track'
      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
      : health.status === 'Slightly Behind'
        ? 'bg-amber-50 text-amber-800 border-amber-200'
        : 'bg-red-50 text-red-800 border-red-200';

  const HealthIcon =
    health.status === 'On Track'
      ? CheckCircle2
      : health.status === 'Slightly Behind'
        ? Clock
        : AlertTriangle;

  const hasBlockers = health.blockedCount > 0;

  return (
    <div className="space-y-6">
      {/* Command Header: Countdown, Health Indicator & AI Controls */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 lg:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span>{room.durationLabel}</span>
              <span aria-hidden="true">·</span>
              <span>Mentor: {room.mentorName}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{members.length} team members</span>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-xl sm:text-2xl font-display font-bold text-slate-900 truncate">
                {room.title}
              </h1>
              {rooms.length > 1 && (
                <select
                  aria-label="Switch project room"
                  value={room.id}
                  onChange={(e) => onSelectRoom(e.target.value)}
                  className="px-2.5 py-1 text-xs font-medium bg-slate-50 border border-slate-200 rounded-md text-slate-700"
                >
                  {rooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.title}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowPlanner((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5 text-blue-600" />
              {showPlanner ? 'Hide AI Planner' : 'AI Task Planner'}
            </button>

            <button
              type="button"
              onClick={() => setShowAddTask((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Task
            </button>

            <button
              type="button"
              onClick={handlePanicRebalance}
              disabled={rebalancing}
              className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                hasBlockers
                  ? 'bg-red-600 hover:bg-red-700 text-white'
                  : 'bg-slate-900 hover:bg-slate-800 text-white'
              } disabled:opacity-60`}
            >
              <Zap className="w-3.5 h-3.5" />
              {rebalancing ? 'Rebalancing...' : 'Rebalance Workload'}
            </button>
          </div>
        </div>

        {/* 4-column Live Telemetry Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t border-slate-100">
          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg">
            <p className="text-xs font-medium text-slate-500">Deadline Countdown</p>
            <p
              data-testid="deadline-countdown"
              className="text-2xl font-mono tabular-nums font-semibold text-slate-900 mt-1"
            >
              {formatCountdown(msRemaining)}
            </p>
          </div>

          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg">
            <p className="text-xs font-medium text-slate-500">Sprint Health</p>
            <div className="mt-1.5 flex items-center gap-2">
              <span
                data-testid="health-indicator"
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold border rounded-md ${healthStyles}`}
              >
                <HealthIcon className="w-3.5 h-3.5 shrink-0" />
                {health.status}
              </span>
            </div>
          </div>

          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Completion Progress</span>
              <span className="font-mono tabular-nums text-slate-900 font-semibold">
                {health.completionPercent}%
              </span>
            </div>
            <div className="mt-2.5 h-2 w-full bg-slate-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-blue-600 transition-all duration-300"
                style={{ width: `${health.completionPercent}%` }}
              />
            </div>
            <p className="text-xs text-slate-500 mt-1.5 tabular-nums">
              {health.completedCount} of {health.totalCount} tasks done
            </p>
          </div>

          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg">
            <p className="text-xs font-medium text-slate-500">Remaining Workload</p>
            <p className="text-2xl font-mono tabular-nums font-semibold text-slate-900 mt-1">
              {Math.round((health.remainingMinutes / 60) * 10) / 10}h
            </p>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              {health.remainingMinutes} est. minutes · {health.blockedCount} blocked
            </p>
          </div>
        </div>
      </section>

      {/* Blocker SOS & 10-Minute Focus Huddle Alert Strip */}
      {sosTasks.length > 0 && (
        <section
          role="region"
          aria-label="Active Blocker SOS Alerts"
          className="bg-red-50 border border-red-200 rounded-xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
        >
          <div className="space-y-2 min-w-0">
            <div className="flex items-center gap-2 text-red-800 font-display font-semibold text-sm">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>
                Active Blocker SOS ({sosTasks.length} teammate{sosTasks.length > 1 ? 's' : ''} requesting help)
              </span>
            </div>
            <div className="space-y-1.5">
              {sosTasks.map((task) => {
                const owner = memberMap.get(task.assigneeId);
                return (
                  <div
                    key={task.id}
                    className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-red-900"
                  >
                    <span className="font-semibold">{owner?.name ?? 'Teammate'}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium">{task.title}:</span>
                    <span className="text-red-800">
                      {task.sosDescription || 'Stuck on implementation blocker'}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleResolveSos(task.id)}
                      className="ml-1 underline font-semibold text-red-900 hover:text-red-700"
                    >
                      Mark Resolved
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 10-Minute Focus Huddle Timer */}
          <div className="flex flex-wrap items-center gap-3 bg-white border border-red-200 rounded-lg px-4 py-2.5 shrink-0">
            <div>
              <p className="text-[11px] font-semibold text-red-700">10-Min Focus Huddle</p>
              <p
                data-testid="huddle-timer"
                className="text-lg font-mono tabular-nums font-bold text-slate-900"
              >
                {formatHuddleTimer(huddleSeconds)}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setHuddleRunning((prev) => !prev)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-md whitespace-nowrap"
              >
                {huddleRunning ? (
                  <>
                    <Pause className="w-3.5 h-3.5" />
                    Pause
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    Start Huddle
                  </>
                )}
              </button>
              <button
                type="button"
                aria-label="Reset 10-minute huddle timer"
                onClick={() => {
                  setHuddleRunning(false);
                  setHuddleSeconds(600);
                }}
                className="p-1.5 text-slate-600 hover:text-slate-900 border border-slate-200 rounded-md"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Panic Mode Rebalancer Feedback */}
      {rebalanceError && (
        <div role="alert" className="bg-red-50 border border-red-200 rounded-xl p-4 text-xs font-medium text-red-800">
          {rebalanceError}
        </div>
      )}

      {rebalanceResult && (
        <section
          aria-label="Workload Rebalance Summary"
          className="bg-blue-50 border border-blue-200 rounded-xl p-4 sm:p-5 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-display font-semibold text-blue-950 flex items-center gap-2">
              <RefreshCw className="w-4 h-4 text-blue-700" />
              Panic Mode Workload Rebalance
            </h2>
            <button
              type="button"
              onClick={() => setRebalanceResult(null)}
              className="text-xs font-medium text-blue-800 hover:underline"
            >
              Dismiss
            </button>
          </div>
          <p className="text-xs text-blue-900">{rebalanceResult.summary}</p>
          {rebalanceResult.actions.length > 0 && (
            <ul className="space-y-1 text-xs text-blue-950 pt-1">
              {rebalanceResult.actions.map((act) => (
                <li key={act.taskId} className="flex flex-wrap items-center gap-1.5">
                  <span className="font-semibold">{act.taskTitle}:</span>
                  <span>{act.fromMemberName}</span>
                  <span aria-hidden="true">→</span>
                  <span className="font-semibold text-blue-700">{act.toMemberName}</span>
                  <span className="text-blue-700">({act.reason})</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* AI Project Planner & Task Auto-Splitter Drawer */}
      {showPlanner && (
        <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
          <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-display font-semibold text-slate-900 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-blue-600" />
                AI Project Planner & Task Auto-Splitter
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Generates step-by-step timed tasks and assigns them automatically based on each member’s registered skills.
              </p>
            </div>
          </div>

          <form onSubmit={handlePlanSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-5">
              <label htmlFor="ai-plan-title" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Project Title
              </label>
              <input
                id="ai-plan-title"
                type="text"
                value={planTitle}
                onChange={(e) => setPlanTitle(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>

            <div className="md:col-span-3">
              <label htmlFor="ai-plan-duration" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Duration Preset
              </label>
              <select
                id="ai-plan-duration"
                value={planDuration}
                onChange={(e) => setPlanDuration(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="12-Hour Hackathon">12-Hour Hackathon</option>
                <option value="24-Hour Hackathon">24-Hour Hackathon</option>
                <option value="4-Week Mini Project">4-Week Mini Project</option>
              </select>
            </div>

            <div className="md:col-span-4 flex items-end justify-between gap-3">
              <label className="flex items-center gap-2 text-xs text-slate-700 pb-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={replaceExisting}
                  onChange={(e) => setReplaceExisting(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600"
                />
                Replace existing tasks
              </label>

              <button
                type="submit"
                disabled={planning}
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-lg whitespace-nowrap shrink-0"
              >
                {planning ? 'Generating Roadmap...' : 'Generate AI Roadmap'}
              </button>
            </div>

            <div className="md:col-span-12">
              <label htmlFor="ai-plan-problem" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Short Problem Description
              </label>
              <textarea
                id="ai-plan-problem"
                rows={2}
                value={planProblem}
                onChange={(e) => setPlanProblem(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>

            {plannerError && (
              <p role="alert" className="md:col-span-12 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {plannerError}
              </p>
            )}
            {plannerMessage && (
              <p className="md:col-span-12 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                {plannerMessage}
              </p>
            )}
          </form>
        </section>
      )}

      {/* Manual Task Creator */}
      {showAddTask && (
        <section className="bg-white border border-slate-200 rounded-xl p-5">
          <h2 className="text-sm font-display font-semibold text-slate-900 mb-3">
            Add Sprint Task
          </h2>
          <form onSubmit={handleManualTaskSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-4">
              <label htmlFor="manual-task-title" className="block text-xs font-semibold text-slate-700 mb-1">
                Task Title *
              </label>
              <input
                id="manual-task-title"
                type="text"
                required
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                placeholder="e.g. Build Export CSV Endpoint"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div className="md:col-span-2">
              <label htmlFor="manual-task-skill" className="block text-xs font-semibold text-slate-700 mb-1">
                Skill
              </label>
              <select
                id="manual-task-skill"
                value={newTaskSkill}
                onChange={(e) => setNewTaskSkill(e.target.value as SkillCategory)}
                className="w-full px-2.5 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                {SKILL_CATEGORIES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-3">
              <label htmlFor="manual-task-assignee" className="block text-xs font-semibold text-slate-700 mb-1">
                Assign To
              </label>
              <select
                id="manual-task-assignee"
                value={newTaskAssignee}
                onChange={(e) => setNewTaskAssignee(e.target.value)}
                className="w-full px-2.5 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.primarySkill})
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-1">
              <label htmlFor="manual-task-min" className="block text-xs font-semibold text-slate-700 mb-1">
                Mins
              </label>
              <input
                id="manual-task-min"
                type="number"
                min={15}
                max={480}
                value={newTaskMinutes}
                onChange={(e) => setNewTaskMinutes(Number(e.target.value) || 60)}
                className="w-full px-2.5 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
              />
            </div>
            <div className="md:col-span-2 flex gap-2">
              <button
                type="submit"
                className="flex-1 py-2 px-3 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg"
              >
                Add Task
              </button>
            </div>
            <div className="md:col-span-12">
              <label htmlFor="manual-task-desc" className="sr-only">
                Task description
              </label>
              <input
                id="manual-task-desc"
                type="text"
                value={newTaskDesc}
                onChange={(e) => setNewTaskDesc(e.target.value)}
                placeholder="Optional short implementation notes..."
                className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg"
              />
            </div>
          </form>
        </section>
      )}

      {/* 4-Column Interactive Kanban Board */}
      <section aria-label="Kanban Task Board" className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
        {TASK_STATUSES.map((columnStatus) => {
          const colTasks = room.tasks.filter((t) => t.status === columnStatus);

          const colDotColor =
            columnStatus === 'Completed'
              ? 'text-emerald-700'
              : columnStatus === 'Blocked'
                ? 'text-red-700'
                : columnStatus === 'In Progress'
                  ? 'text-blue-700'
                  : 'text-slate-700';

          return (
            <div
              key={columnStatus}
              data-testid={`kanban-col-${columnStatus.toLowerCase().replace(/\s+/g, '-')}`}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => handleDropOnColumn(e, columnStatus)}
              className="bg-slate-100/70 border border-slate-200 rounded-xl p-3.5 space-y-3 min-h-[320px]"
            >
              <div className="flex items-center justify-between px-1">
                <h2 className={`text-sm font-display font-semibold ${colDotColor}`}>
                  {columnStatus}
                </h2>
                <span className="text-xs font-mono tabular-nums font-semibold text-slate-500">
                  {colTasks.length}
                </span>
              </div>

              {colTasks.length === 0 ? (
                <div className="py-10 px-3 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-lg bg-white/50">
                  No tasks in {columnStatus}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {colTasks.map((task) => {
                    const assignee = memberMap.get(task.assigneeId);
                    const isSosPromptOpen = sosPromptTaskId === task.id;

                    return (
                      <article
                        key={task.id}
                        draggable
                        onDragStart={(e) => {
                          setDraggedTaskId(task.id);
                          e.dataTransfer.setData('text/plain', task.id);
                        }}
                        className={`bg-white border rounded-lg p-3.5 space-y-2.5 cursor-grab active:cursor-grabbing ${
                          task.sosActive
                            ? 'border-red-300 bg-red-50/30'
                            : 'border-slate-200'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-sm font-semibold text-slate-900 leading-snug">
                            {task.title}
                          </h3>
                        </div>

                        <p className="text-xs text-slate-600 leading-relaxed">
                          {task.description}
                        </p>

                        <div className="text-xs text-slate-500 flex flex-wrap items-center gap-1.5">
                          <span className="font-medium text-slate-700">{task.requiredSkill}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{task.estimatedMinutes}m</span>
                          {task.sosActive && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-semibold text-red-700">SOS Active</span>
                            </>
                          )}
                        </div>

                        {/* Assignee & Status Controls */}
                        <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            {assignee && (
                              <Avatar
                                name={assignee.name}
                                src={assignee.avatarUrl}
                                size="sm"
                              />
                            )}
                            <label htmlFor={`assign-${task.id}`} className="sr-only">
                              Assignee for {task.title}
                            </label>
                            <select
                              id={`assign-${task.id}`}
                              value={task.assigneeId}
                              onChange={(e) =>
                                onUpdateTask(room.id, task.id, {
                                  assigneeId: e.target.value,
                                })
                              }
                              className="text-xs font-medium text-slate-700 bg-transparent border-none focus:outline-none truncate max-w-[115px] cursor-pointer"
                            >
                              {members.map((m) => (
                                <option key={m.id} value={m.id}>
                                  {m.name}
                                </option>
                              ))}
                            </select>
                          </div>

                          <label htmlFor={`status-${task.id}`} className="sr-only">
                            Status for {task.title}
                          </label>
                          <select
                            id={`status-${task.id}`}
                            value={task.status}
                            onChange={(e) =>
                              onUpdateTask(room.id, task.id, {
                                status: e.target.value as TaskStatus,
                              })
                            }
                            className="px-2 py-1 text-xs font-medium bg-slate-50 border border-slate-200 rounded text-slate-700 cursor-pointer"
                          >
                            {TASK_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* Raise SOS Action */}
                        {task.status !== 'Completed' && !task.sosActive && (
                          <div>
                            {isSosPromptOpen ? (
                              <div className="space-y-2 pt-1">
                                <label htmlFor={`sos-input-${task.id}`} className="sr-only">
                                  Describe blocker issue for {task.title}
                                </label>
                                <input
                                  id={`sos-input-${task.id}`}
                                  type="text"
                                  value={sosNote}
                                  onChange={(e) => setSosNote(e.target.value)}
                                  placeholder="Describe bug or API blocker..."
                                  className="w-full px-2.5 py-1.5 text-xs border border-red-200 rounded bg-white"
                                />
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => handleRaiseSos(task.id)}
                                    className="px-2.5 py-1 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded"
                                  >
                                    Broadcast SOS
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSosPromptTaskId(null);
                                      setSosNote('');
                                    }}
                                    className="px-2 py-1 text-xs text-slate-600 hover:text-slate-900"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setSosPromptTaskId(task.id)}
                                className="text-xs font-medium text-red-700 hover:text-red-800 hover:underline"
                              >
                                Raise SOS
                              </button>
                            )}
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </section>
    </div>
  );
}
