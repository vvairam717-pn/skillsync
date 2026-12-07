import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Lock,
  Presentation,
  Sparkles,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { PitchSlide, ProjectRoom, StudentProfile } from '../types';
import { buildReadmeMarkdown, computeProjectHealth } from '../utils/skillsyncLogic';
import { Avatar } from './Avatar';

interface MentorAuditExportViewProps {
  room: ProjectRoom;
  students: StudentProfile[];
  isPublicAuditMode?: boolean;
  onExitPublicAudit?: () => void;
  onGeneratePitchOutline?: (
    roomId: string
  ) => Promise<{ slides: PitchSlide[]; readmeMarkdown: string }>;
}

export function MentorAuditExportView({
  room,
  students,
  isPublicAuditMode = false,
  onExitPublicAudit,
  onGeneratePitchOutline,
}: MentorAuditExportViewProps) {
  const [subTab, setSubTab] = useState<'mentor' | 'export'>('mentor');
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedReadme, setCopiedReadme] = useState(false);
  const [copiedPitch, setCopiedPitch] = useState(false);
  const [generatingPitch, setGeneratingPitch] = useState(false);
  const [pitchError, setPitchError] = useState<string | null>(null);

  const members = useMemo(
    () => students.filter((s) => room.memberIds.includes(s.id)),
    [students, room.memberIds]
  );

  const health = useMemo(
    () => computeProjectHealth(room.tasks, room.deadlineIso),
    [room.tasks, room.deadlineIso]
  );

  const readmeMarkdown = useMemo(
    () => room.readmeMarkdown || buildReadmeMarkdown(room, members),
    [room, members]
  );

  const shareUrl = `${window.location.origin}/?audit=${encodeURIComponent(room.slug)}`;

  const handleCopyLink = async () => {
    await navigator.clipboard.writeText(shareUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleCopyReadme = async () => {
    await navigator.clipboard.writeText(readmeMarkdown);
    setCopiedReadme(true);
    setTimeout(() => setCopiedReadme(false), 2000);
  };

  const handleDownloadReadme = () => {
    const blob = new Blob([readmeMarkdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${room.slug || 'README'}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleGeneratePitch = async () => {
    if (!onGeneratePitchOutline) return;
    setPitchError(null);
    setGeneratingPitch(true);
    try {
      await onGeneratePitchOutline(room.id);
    } catch (err) {
      setPitchError(err instanceof Error ? err.message : 'Unable to generate pitch outline.');
    } finally {
      setGeneratingPitch(false);
    }
  };

  const handleCopyPitch = async () => {
    const slides = room.pitchSlides ?? [];
    const text = slides
      .map(
        (s) =>
          `Slide ${s.slideNumber}: ${s.title}\n` +
          s.talkingPoints.map((pt) => `- ${pt}`).join('\n')
      )
      .join('\n\n');
    await navigator.clipboard.writeText(text);
    setCopiedPitch(true);
    setTimeout(() => setCopiedPitch(false), 2000);
  };

  const activeView = isPublicAuditMode ? 'mentor' : subTab;

  return (
    <div className="space-y-6">
      {/* Top Bar when inside Team Workspace */}
      {!isPublicAuditMode && (
        <section className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
            <button
              type="button"
              onClick={() => setSubTab('mentor')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                subTab === 'mentor'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Mentor Read-Only Portal
            </button>
            <button
              type="button"
              onClick={() => setSubTab('export')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                subTab === 'export'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              README.md & Pitch Deck
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <input
              type="text"
              readOnly
              aria-label="Shareable Mentor Audit URL"
              value={shareUrl}
              className="px-3 py-1.5 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-700 w-full sm:w-64 truncate"
            />
            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-800 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap shrink-0"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedLink ? 'Copied Link' : 'Copy Mentor URL'}
            </button>
          </div>
        </section>
      )}

      {/* Public Mentor Read-Only Header */}
      {isPublicAuditMode && (
        <section className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-blue-700">
              <Lock className="w-3.5 h-3.5" />
              <span>No-Login Read-Only Audit Portal</span>
              <span aria-hidden="true">·</span>
              <span>Reviewer: {room.mentorName}</span>
            </div>
            <h1 className="text-2xl font-display font-bold text-slate-900">
              {room.title}
            </h1>
            <p className="text-xs text-slate-600 max-w-3xl">{room.problemStatement}</p>
          </div>

          {onExitPublicAudit && (
            <button
              type="button"
              onClick={onExitPublicAudit}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap shrink-0"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Return to Team Workspace
            </button>
          )}
        </section>
      )}

      {/* VIEW A: Mentor & Judge Read-Only Audit Portal */}
      {activeView === 'mentor' && (
        <div className="space-y-6">
          {/* At-a-Glance Evaluation Metrics */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">Overall Completion</p>
              <p className="text-3xl font-mono tabular-nums font-bold text-slate-900 mt-1">
                {health.completionPercent}%
              </p>
              <p className="text-xs text-slate-500 mt-1 tabular-nums">
                {health.completedCount} of {health.totalCount} milestones complete
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">Timeline Progress</p>
              <p className="text-3xl font-mono tabular-nums font-bold text-slate-900 mt-1">
                {health.hoursRemaining}h
              </p>
              <p className="text-xs text-slate-500 mt-1">
                remaining in {room.durationLabel}
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">Sprint Health Status</p>
              <p
                className={`text-lg font-display font-bold mt-2 ${
                  health.status === 'On Track'
                    ? 'text-emerald-700'
                    : health.status === 'Slightly Behind'
                      ? 'text-amber-700'
                      : 'text-red-700'
                }`}
              >
                {health.status}
              </p>
              <p className="text-xs text-slate-500 mt-1">{health.summary}</p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">Verified GitHub Activity</p>
              <p className="text-3xl font-mono tabular-nums font-bold text-slate-900 mt-1">
                {room.githubPulse?.totalCommits ?? 0}
              </p>
              <p className="text-xs text-slate-500 mt-1 truncate">
                {room.githubPulse
                  ? `${room.githubPulse.owner}/${room.githubPulse.repo}`
                  : 'Repository pending sync'}
              </p>
            </div>
          </section>

          {/* Verified Individual Contributions */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h2 className="text-base font-display font-semibold text-slate-900">
                Verified Individual Contributions ({members.length} Members)
              </h2>
              <p className="text-xs text-slate-500">
                Faculty Mentor: <span className="font-semibold text-slate-800">{room.mentorName}</span>
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                    <th className="py-2.5 pr-4">Student</th>
                    <th className="py-2.5 px-3">Assigned Role</th>
                    <th className="py-2.5 px-3 text-right">Tasks Done</th>
                    <th className="py-2.5 px-3 text-right">Commits</th>
                    <th className="py-2.5 pl-3 text-right">GitHub Share</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {members.map((member) => {
                    const memberTasks = room.tasks.filter((t) => t.assigneeId === member.id);
                    const doneCount = memberTasks.filter((t) => t.status === 'Completed').length;
                    const ghStat = room.githubPulse?.contributors.find(
                      (c) => c.memberId === member.id
                    );

                    return (
                      <tr key={member.id}>
                        <td className="py-3 pr-4">
                          <div className="flex items-center gap-2.5">
                            <Avatar name={member.name} src={member.avatarUrl} size="sm" />
                            <div>
                              <p className="text-sm font-semibold text-slate-900">
                                {member.name}
                              </p>
                              <p className="text-xs font-mono text-slate-500">
                                @{member.githubUsername}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-xs text-slate-700">
                          {member.roleTitle} · {member.primarySkill}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-xs text-slate-900">
                          {doneCount} / {memberTasks.length}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-xs text-slate-900">
                          {ghStat?.commits ?? 0}
                        </td>
                        <td className="py-3 pl-3 text-right font-mono tabular-nums text-xs font-semibold text-blue-700">
                          {ghStat?.contributionPercent ?? 0}%
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Read-Only Milestone Summary */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
            <h2 className="text-base font-display font-semibold text-slate-900">
              Deliverable & Milestone Audit Log
            </h2>

            <div className="divide-y divide-slate-100">
              {room.tasks.map((task) => {
                const owner = members.find((m) => m.id === task.assigneeId);
                return (
                  <div
                    key={task.id}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <CheckCircle2
                        className={`w-4 h-4 shrink-0 ${
                          task.status === 'Completed'
                            ? 'text-emerald-600'
                            : task.status === 'Blocked'
                              ? 'text-red-600'
                              : 'text-slate-300'
                        }`}
                      />
                      <span className="font-semibold text-slate-900 truncate">
                        {task.title}
                      </span>
                    </div>
                    <div className="text-slate-500 shrink-0 tabular-nums">
                      {owner?.name ?? 'Team'} · {task.requiredSkill} ·{' '}
                      <span
                        className={`font-semibold ${
                          task.status === 'Completed'
                            ? 'text-emerald-700'
                            : task.status === 'Blocked'
                              ? 'text-red-700'
                              : 'text-slate-700'
                        }`}
                      >
                        {task.status}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* VIEW B: One-Click Submission & README.md + 5-Slide Pitch Generator */}
      {activeView === 'export' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Auto-Compiled README.md */}
          <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-display font-semibold text-slate-900 flex items-center gap-2">
                  <FileText className="w-4 h-4 text-slate-500" />
                  Auto-Compiled README.md
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Ready for GitHub submission with team roles, tech stack, and completed features.
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleCopyReadme}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap"
                >
                  {copiedReadme ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedReadme ? 'Copied' : 'Copy'}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadReadme}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download README.md
                </button>
              </div>
            </div>

            <pre className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono text-slate-800 whitespace-pre-wrap overflow-x-auto max-h-[540px] leading-relaxed">
              {readmeMarkdown}
            </pre>
          </section>

          {/* Right: 5-Slide Pitch Outline Helper */}
          <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-display font-semibold text-slate-900 flex items-center gap-2">
                  <Presentation className="w-4 h-4 text-blue-600" />
                  5-Slide Final Pitch Outline
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Structured presentation guide tailored from your completed milestones.
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {room.pitchSlides && room.pitchSlides.length > 0 && (
                  <button
                    type="button"
                    onClick={handleCopyPitch}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap"
                  >
                    {copiedPitch ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedPitch ? 'Copied' : 'Copy Deck'}
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleGeneratePitch}
                  disabled={generatingPitch}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-lg whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {generatingPitch ? 'Generating...' : 'Regenerate with AI'}
                </button>
              </div>
            </div>

            {pitchError && (
              <p role="alert" className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {pitchError}
              </p>
            )}

            {!room.pitchSlides || room.pitchSlides.length === 0 ? (
              <div className="py-12 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-lg">
                Click Regenerate with AI to build a 5-slide pitch outline for your demo.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {room.pitchSlides.map((slide) => (
                  <article key={slide.slideNumber} className="py-3.5 first:pt-1 last:pb-1 space-y-1.5">
                    <h3 className="text-sm font-display font-semibold text-slate-900">
                      0{slide.slideNumber}. {slide.title}
                    </h3>
                    <ul className="space-y-1 pl-4 list-disc text-xs text-slate-600">
                      {slide.talkingPoints.map((pt, i) => (
                        <li key={i}>{pt}</li>
                      ))}
                    </ul>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
