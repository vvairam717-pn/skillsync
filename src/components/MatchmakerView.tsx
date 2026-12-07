import { Plus, Sparkles, UserMinus, UserPlus, Users } from 'lucide-react';
import { FormEvent, useMemo, useState } from 'react';
import {
  ProjectRoom,
  RoleRequirement,
  SKILL_CATEGORIES,
  SkillCategory,
  StudentProfile,
} from '../types';
import { rankCandidatesForRoom } from '../utils/skillsyncLogic';
import { Avatar } from './Avatar';

interface MatchmakerViewProps {
  rooms: ProjectRoom[];
  activeRoom: ProjectRoom;
  students: StudentProfile[];
  onSelectRoom: (roomId: string) => void;
  onCreateRoom: (payload: {
    title: string;
    problemStatement: string;
    durationLabel: string;
    durationHours: number;
    mentorName: string;
    techStack: string[];
    roleRequirements: RoleRequirement[];
    memberIds: string[];
  }) => Promise<void>;
  onUpdateRoom: (roomId: string, patch: Partial<ProjectRoom>) => Promise<void>;
  onOpenCommandBoard: () => void;
}

export function MatchmakerView({
  rooms,
  activeRoom,
  students,
  onSelectRoom,
  onCreateRoom,
  onUpdateRoom,
  onOpenCommandBoard,
}: MatchmakerViewProps) {
  const [showCreateRoom, setShowCreateRoom] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newProblem, setNewProblem] = useState('');
  const [newDuration, setNewDuration] = useState('24-Hour Hackathon');
  const [newHours, setNewHours] = useState(24);
  const [newMentor, setNewMentor] = useState('Dr. Tamilselvi R');
  const [newStack, setNewStack] = useState('React, TypeScript, Node.js, Gemini AI');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const currentMembers = useMemo(
    () => students.filter((s) => activeRoom.memberIds.includes(s.id)),
    [students, activeRoom.memberIds]
  );

  const rankedCandidates = useMemo(
    () => rankCandidatesForRoom(students, activeRoom),
    [students, activeRoom]
  );

  const roleCoverage = useMemo(() => {
    const filledBySkill = new Map<SkillCategory, number>();
    for (const m of currentMembers) {
      filledBySkill.set(m.primarySkill, (filledBySkill.get(m.primarySkill) ?? 0) + 1);
    }

    return SKILL_CATEGORIES.map((skill) => {
      const target =
        activeRoom.roleRequirements.find((r) => r.skill === skill)?.count ?? 0;
      const filled = filledBySkill.get(skill) ?? 0;
      return { skill, target, filled };
    });
  }, [activeRoom.roleRequirements, currentMembers]);

  const handleAdjustRole = async (skill: SkillCategory, delta: number) => {
    const nextRequirements: RoleRequirement[] = SKILL_CATEGORIES.map((s) => {
      const existing =
        activeRoom.roleRequirements.find((r) => r.skill === s)?.count ?? 0;
      const nextCount = s === skill ? Math.max(0, Math.min(6, existing + delta)) : existing;
      return { skill: s, count: nextCount };
    }).filter((r) => r.count > 0);

    await onUpdateRoom(activeRoom.id, { roleRequirements: nextRequirements });
  };

  const handleAddMember = async (studentId: string) => {
    if (activeRoom.memberIds.includes(studentId)) return;
    await onUpdateRoom(activeRoom.id, {
      memberIds: [...activeRoom.memberIds, studentId],
    });
  };

  const handleRemoveMember = async (studentId: string) => {
    if (activeRoom.memberIds.length <= 1) return;
    await onUpdateRoom(activeRoom.id, {
      memberIds: activeRoom.memberIds.filter((id) => id !== studentId),
    });
  };

  const handleCreateSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    if (!newTitle.trim() || !newProblem.trim()) {
      setCreateError('Please enter a project title and short problem statement.');
      return;
    }

    setCreating(true);
    try {
      await onCreateRoom({
        title: newTitle.trim(),
        problemStatement: newProblem.trim(),
        durationLabel: newDuration,
        durationHours: newHours,
        mentorName: newMentor.trim() || 'Dr. Tamilselvi R',
        techStack: newStack
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        roleRequirements: [
          { skill: 'Frontend', count: 2 },
          { skill: 'Backend', count: 2 },
          { skill: 'AI/ML', count: 1 },
          { skill: 'UI/UX', count: 1 },
        ],
        memberIds: students.slice(0, 1).map((s) => s.id),
      });
      setShowCreateRoom(false);
      setNewTitle('');
      setNewProblem('');
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Unable to create project room.');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Workspace Room Header */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-xl font-display font-bold text-slate-900">
            Smart Teammate Matchmaker & Role Gap Finder
          </h1>
          <p className="text-xs text-slate-600">
            Configure target role counts for your project room and add highest-match teammates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label htmlFor="matchmaker-room-select" className="sr-only">
            Select active project room
          </label>
          <select
            id="matchmaker-room-select"
            value={activeRoom.id}
            onChange={(e) => onSelectRoom(e.target.value)}
            className="px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-800 max-w-[260px] truncate"
          >
            {rooms.map((r) => (
              <option key={r.id} value={r.id}>
                {r.title}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setShowCreateRoom((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            {showCreateRoom ? 'Cancel' : 'New Project Room'}
          </button>

          <button
            type="button"
            onClick={onOpenCommandBoard}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            Open Command Board
          </button>
        </div>
      </section>

      {/* Collapsible New Room Creator */}
      {showCreateRoom && (
        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="text-base font-display font-semibold text-slate-900 mb-4">
            Create New Project Room
          </h2>
          <form onSubmit={handleCreateSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="room-title" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Project Title *
              </label>
              <input
                id="room-title"
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g. MedQueue — Clinic Triage Assistant"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="room-duration" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Sprint Duration
                </label>
                <select
                  id="room-duration"
                  value={newDuration}
                  onChange={(e) => {
                    const label = e.target.value;
                    setNewDuration(label);
                    if (label.includes('12-Hour')) setNewHours(12);
                    else if (label.includes('24-Hour')) setNewHours(24);
                    else setNewHours(672);
                  }}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  <option value="12-Hour Hackathon">12-Hour Hackathon</option>
                  <option value="24-Hour Hackathon">24-Hour Hackathon</option>
                  <option value="4-Week Mini Project">4-Week Mini Project</option>
                </select>
              </div>
              <div>
                <label htmlFor="room-mentor" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Faculty Mentor
                </label>
                <input
                  id="room-mentor"
                  type="text"
                  value={newMentor}
                  onChange={(e) => setNewMentor(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            <div className="md:col-span-2">
              <label htmlFor="room-problem" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Problem Description *
              </label>
              <textarea
                id="room-problem"
                rows={2}
                required
                value={newProblem}
                onChange={(e) => setNewProblem(e.target.value)}
                placeholder="What problem does your team solve and who uses it?"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>

            <div className="md:col-span-2 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="flex-1">
                <label htmlFor="room-stack" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Tech Stack (comma-separated)
                </label>
                <input
                  id="room-stack"
                  type="text"
                  value={newStack}
                  onChange={(e) => setNewStack(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <button
                type="submit"
                disabled={creating}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg whitespace-nowrap shrink-0"
              >
                {creating ? 'Creating Room...' : 'Create Project Room'}
              </button>
            </div>

            {createError && (
              <p role="alert" className="md:col-span-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {createError}
              </p>
            )}
          </form>
        </section>
      )}

      {/* Main Matchmaker Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Role Requirements & Current Team Roster */}
        <div className="lg:col-span-5 space-y-6">
          <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-display font-semibold text-slate-900">
                Role Requirement Targets
              </h2>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                {currentMembers.length} members assigned
              </span>
            </div>

            <div className="divide-y divide-slate-100">
              {roleCoverage.map(({ skill, target, filled }) => {
                const hasGap = target > filled;
                return (
                  <div
                    key={skill}
                    className="py-2.5 flex items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-medium text-slate-900">{skill}</p>
                      <p className="text-xs text-slate-500 tabular-nums">
                        {filled} assigned / {target} required
                        {hasGap && (
                          <span className="text-amber-700 font-medium">
                            {' · '}
                            {target - filled} open slot{target - filled > 1 ? 's' : ''}
                          </span>
                        )}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        aria-label={`Decrease ${skill} requirement`}
                        onClick={() => handleAdjustRole(skill, -1)}
                        className="w-7 h-7 flex items-center justify-center rounded-md border border-slate-200 text-slate-700 hover:bg-slate-50 text-sm font-semibold"
                      >
                        -
                      </button>
                      <span className="w-6 text-center text-xs font-mono tabular-nums font-semibold text-slate-900">
                        {target}
                      </span>
                      <button
                        type="button"
                        aria-label={`Increase ${skill} requirement`}
                        onClick={() => handleAdjustRole(skill, 1)}
                        className="w-7 h-7 flex items-center justify-center rounded-md border border-slate-200 text-slate-700 hover:bg-slate-50 text-sm font-semibold"
                      >
                        +
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-display font-semibold text-slate-900 flex items-center gap-2">
                <Users className="w-4 h-4 text-slate-500" />
                Current Room Roster ({currentMembers.length})
              </h2>
            </div>

            <div className="divide-y divide-slate-100">
              {currentMembers.map((member) => (
                <div
                  key={member.id}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar name={member.name} src={member.avatarUrl} size="sm" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {member.name}
                      </p>
                      <p className="text-xs text-slate-500 truncate">
                        {member.primarySkill} · {member.proficiency}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={currentMembers.length <= 1}
                    aria-label={`Remove ${member.name} from room`}
                    onClick={() => handleRemoveMember(member.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-red-700 border border-slate-200 hover:border-red-200 rounded-md disabled:opacity-40 whitespace-nowrap shrink-0"
                  >
                    <UserMinus className="w-3.5 h-3.5" />
                    Remove
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Right: Ranked Teammate Recommendations */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-display font-semibold text-slate-900 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-blue-600" />
                Recommended Teammates by Match Score
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Ranked dynamically against open skill gaps, secondary skills, proficiency, and availability.
              </p>
            </div>
          </div>

          {rankedCandidates.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-lg">
              All registered students are currently assigned to this room. Register additional
              students in the Profiles tab to match more teammates.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {rankedCandidates.map((match) => (
                <article
                  key={match.student.id}
                  className="py-4 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <Avatar
                      name={match.student.name}
                      src={match.student.avatarUrl}
                      size="md"
                    />
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-slate-900">
                          {match.student.name}
                        </h3>
                        <span className="text-xs font-mono tabular-nums font-semibold text-blue-700">
                          {match.score}% Match
                        </span>
                        {match.fillsGap && (
                          <span className="text-xs font-medium text-emerald-700">
                            · Fills Open Gap
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-slate-600">{match.reason}</p>

                      <p className="text-xs text-slate-500">
                        {match.student.primarySkill} · {match.student.proficiency}
                        {match.student.secondarySkills.length > 0 &&
                          ` · Secondary: ${match.student.secondarySkills.join(', ')}`}
                        {' · '}
                        {match.student.availability}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleAddMember(match.student.id)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    Add to Room
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
