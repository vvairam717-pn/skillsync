import { useCallback, useEffect, useMemo, useState } from 'react';
import { CommandDashboardView } from './components/CommandDashboardView';
import { GitHubPulseView } from './components/GitHubPulseView';
import { MatchmakerView } from './components/MatchmakerView';
import { MentorAuditExportView } from './components/MentorAuditExportView';
import { OnboardingProfilesView } from './components/OnboardingProfilesView';
import { TopBar, WorkspaceTab } from './components/TopBar';
import {
  AppStatePayload,
  AvailabilityStatus,
  PitchSlide,
  ProficiencyLevel,
  ProjectRoom,
  ReassignmentAction,
  RoleRequirement,
  SkillCategory,
  StudentProfile,
  TaskItem,
} from './types';

async function apiJson<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      typeof data?.error === 'string' ? data.error : `Request failed (${res.status})`
    );
  }
  return data as T;
}

export default function App() {
  const [state, setState] = useState<AppStatePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<WorkspaceTab>(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') return 'board';
    return 'profiles';
  });

  const [auditSlug, setAuditSlug] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('audit');
  });

  const [auditData, setAuditData] = useState<{
    room: ProjectRoom;
    members: StudentProfile[];
  } | null>(null);

  const [activeRoomId, setActiveRoomId] = useState<string>('');
  const [activeStudentId, setActiveStudentId] = useState<string>('');

  const fetchWorkspace = useCallback(async () => {
    try {
      setLoading(true);
      setLoadError(null);
      const data = await apiJson<AppStatePayload>('/api/state');
      setState(data);
      setActiveRoomId((prev) =>
        prev && data.rooms.some((r) => r.id === prev) ? prev : data.rooms[0]?.id ?? ''
      );
      setActiveStudentId((prev) =>
        prev && data.students.some((s) => s.id === prev)
          ? prev
          : data.students[0]?.id ?? ''
      );
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load SkillSync.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (auditSlug) {
      setLoading(true);
      apiJson<{ room: ProjectRoom; members: StudentProfile[] }>(
        `/api/audit/${encodeURIComponent(auditSlug)}`
      )
        .then((payload) => {
          setAuditData(payload);
          setLoadError(null);
        })
        .catch((err) => {
          setLoadError(err instanceof Error ? err.message : 'Audit room not found.');
        })
        .finally(() => setLoading(false));
    } else {
      fetchWorkspace();
    }
  }, [auditSlug, fetchWorkspace]);

  const activeRoom = useMemo(() => {
    if (!state) return null;
    return state.rooms.find((r) => r.id === activeRoomId) ?? state.rooms[0] ?? null;
  }, [state, activeRoomId]);

  const handleCreateStudent = async (payload: {
    name: string;
    email: string;
    roleTitle: string;
    primarySkill: SkillCategory;
    secondarySkills: SkillCategory[];
    proficiency: ProficiencyLevel;
    availability: AvailabilityStatus;
    githubUsername: string;
    bio: string;
  }) => {
    const created = await apiJson<StudentProfile>('/api/students', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setState((prev) =>
      prev ? { ...prev, students: [created, ...prev.students] } : prev
    );
    setActiveStudentId(created.id);
  };

  const handleUpdateAvailability = async (
    id: string,
    availability: AvailabilityStatus
  ) => {
    const updated = await apiJson<StudentProfile>(`/api/students/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ availability }),
    });
    setState((prev) =>
      prev
        ? {
            ...prev,
            students: prev.students.map((s) => (s.id === id ? updated : s)),
          }
        : prev
    );
  };

  const handleCreateRoom = async (payload: {
    title: string;
    problemStatement: string;
    durationLabel: string;
    durationHours: number;
    mentorName: string;
    techStack: string[];
    roleRequirements: RoleRequirement[];
    memberIds: string[];
  }) => {
    const created = await apiJson<ProjectRoom>('/api/rooms', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setState((prev) =>
      prev ? { ...prev, rooms: [created, ...prev.rooms] } : prev
    );
    setActiveRoomId(created.id);
  };

  const handleUpdateRoom = async (roomId: string, patch: Partial<ProjectRoom>) => {
    const updated = await apiJson<ProjectRoom>(`/api/rooms/${roomId}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    setState((prev) =>
      prev
        ? {
            ...prev,
            rooms: prev.rooms.map((r) => (r.id === roomId ? updated : r)),
          }
        : prev
    );
  };

  const handleAddTask = async (
    roomId: string,
    payload: {
      title: string;
      description: string;
      requiredSkill: SkillCategory;
      assigneeId: string;
      estimatedMinutes: number;
    }
  ) => {
    const created = await apiJson<TaskItem>(`/api/rooms/${roomId}/tasks`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setState((prev) =>
      prev
        ? {
            ...prev,
            rooms: prev.rooms.map((r) =>
              r.id === roomId ? { ...r, tasks: [...r.tasks, created] } : r
            ),
          }
        : prev
    );
  };

  const handleUpdateTask = async (
    roomId: string,
    taskId: string,
    patch: Partial<TaskItem>
  ) => {
    const updated = await apiJson<TaskItem>(
      `/api/rooms/${roomId}/tasks/${taskId}`,
      {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }
    );
    setState((prev) =>
      prev
        ? {
            ...prev,
            rooms: prev.rooms.map((r) =>
              r.id === roomId
                ? {
                    ...r,
                    tasks: r.tasks.map((t) => (t.id === taskId ? updated : t)),
                  }
                : r
            ),
          }
        : prev
    );
  };

  const handleRunAiPlanner = async (
    roomId: string,
    payload: {
      title: string;
      problemStatement: string;
      durationLabel: string;
      replaceExisting: boolean;
    }
  ) => {
    const res = await apiJson<{ room: ProjectRoom; generatedCount: number }>(
      `/api/rooms/${roomId}/ai-plan`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
    setState((prev) =>
      prev
        ? {
            ...prev,
            rooms: prev.rooms.map((r) => (r.id === roomId ? res.room : r)),
          }
        : prev
    );
    return { generatedCount: res.generatedCount };
  };

  const handleRunRebalance = async (roomId: string) => {
    const res = await apiJson<{
      room: ProjectRoom;
      actions: ReassignmentAction[];
      summary: string;
    }>(`/api/rooms/${roomId}/rebalance`, {
      method: 'POST',
    });
    setState((prev) =>
      prev
        ? {
            ...prev,
            rooms: prev.rooms.map((r) => (r.id === roomId ? res.room : r)),
          }
        : prev
    );
    return { actions: res.actions, summary: res.summary };
  };

  const handleSyncGitHub = async (roomId: string, repoUrl: string) => {
    const res = await apiJson<{ room: ProjectRoom }>(
      `/api/rooms/${roomId}/github-sync`,
      {
        method: 'POST',
        body: JSON.stringify({ repoUrl }),
      }
    );
    setState((prev) =>
      prev
        ? {
            ...prev,
            rooms: prev.rooms.map((r) => (r.id === roomId ? res.room : r)),
          }
        : prev
    );
  };

  const handleGeneratePitchOutline = async (roomId: string) => {
    const res = await apiJson<{
      room: ProjectRoom;
      slides: PitchSlide[];
      readmeMarkdown: string;
    }>(`/api/rooms/${roomId}/pitch-outline`, {
      method: 'POST',
    });
    setState((prev) =>
      prev
        ? {
            ...prev,
            rooms: prev.rooms.map((r) => (r.id === roomId ? res.room : r)),
          }
        : prev
    );
    return { slides: res.slides, readmeMarkdown: res.readmeMarkdown };
  };

  const openPublicAuditPreview = () => {
    if (!activeRoom) return;
    const nextUrl = `${window.location.pathname}?audit=${encodeURIComponent(activeRoom.slug)}`;
    window.history.pushState({}, '', nextUrl);
    setAuditSlug(activeRoom.slug);
  };

  const exitPublicAuditPreview = () => {
    window.history.pushState({}, '', window.location.pathname);
    setAuditSlug(null);
    setAuditData(null);
    setActiveTab('audit');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <div className="h-5 w-36 bg-slate-200 rounded animate-pulse" />
          <div className="h-4 w-full bg-slate-100 rounded animate-pulse" />
          <div className="h-4 w-2/3 bg-slate-100 rounded animate-pulse" />
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-red-200 rounded-xl p-6 space-y-4">
          <h1 className="text-lg font-display font-bold text-slate-900">
            Unable to load workspace
          </h1>
          <p className="text-sm text-red-700">{loadError}</p>
          <button
            type="button"
            onClick={() => {
              if (auditSlug) exitPublicAuditPreview();
              else fetchWorkspace();
            }}
            className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  // Standalone No-Login Mentor & Judge Read-Only Audit View
  if (auditSlug && auditData) {
    return (
      <div className="min-h-screen bg-slate-50">
        <main className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <MentorAuditExportView
            room={auditData.room}
            students={auditData.members}
            isPublicAuditMode={true}
            onExitPublicAudit={exitPublicAuditPreview}
          />
        </main>
      </div>
    );
  }

  if (!state || !activeRoom) {
    return null;
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenMentorPreview={openPublicAuditPreview}
      />

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {activeTab === 'profiles' && (
          <OnboardingProfilesView
            students={state.students}
            activeStudentId={activeStudentId}
            onSelectActiveStudent={setActiveStudentId}
            onCreateStudent={handleCreateStudent}
            onUpdateAvailability={handleUpdateAvailability}
            onGoToCommandBoard={() => setActiveTab('board')}
            onGoToMatchmaker={() => setActiveTab('matchmaker')}
          />
        )}

        {activeTab === 'matchmaker' && (
          <MatchmakerView
            rooms={state.rooms}
            activeRoom={activeRoom}
            students={state.students}
            onSelectRoom={setActiveRoomId}
            onCreateRoom={handleCreateRoom}
            onUpdateRoom={handleUpdateRoom}
            onOpenCommandBoard={() => setActiveTab('board')}
          />
        )}

        {activeTab === 'board' && (
          <CommandDashboardView
            room={activeRoom}
            rooms={state.rooms}
            students={state.students}
            onSelectRoom={setActiveRoomId}
            onAddTask={handleAddTask}
            onUpdateTask={handleUpdateTask}
            onRunAiPlanner={handleRunAiPlanner}
            onRunRebalance={handleRunRebalance}
          />
        )}

        {activeTab === 'pulse' && (
          <GitHubPulseView
            room={activeRoom}
            students={state.students}
            onSyncGitHub={handleSyncGitHub}
          />
        )}

        {activeTab === 'audit' && (
          <MentorAuditExportView
            room={activeRoom}
            students={state.students}
            isPublicAuditMode={false}
            onGeneratePitchOutline={handleGeneratePitchOutline}
          />
        )}
      </main>
    </div>
  );
}
