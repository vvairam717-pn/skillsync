import { ExternalLink, GitBranch, GitCommit, RefreshCw } from 'lucide-react';
import { FormEvent, useState } from 'react';
import { ProjectRoom, StudentProfile } from '../types';
import { Avatar } from './Avatar';

interface GitHubPulseViewProps {
  room: ProjectRoom;
  students: StudentProfile[];
  onSyncGitHub: (roomId: string, repoUrl: string) => Promise<void>;
}

const BAR_COLORS = [
  'bg-blue-600',
  'bg-emerald-600',
  'bg-slate-700',
  'bg-amber-600',
  'bg-indigo-600',
  'bg-teal-600',
];

export function GitHubPulseView({
  room,
  students,
  onSyncGitHub,
}: GitHubPulseViewProps) {
  const [repoInput, setRepoInput] = useState(
    room.githubPulse?.repoUrl || 'https://github.com/expressjs/express'
  );
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  const studentMap = new Map(students.map((s) => [s.id, s]));
  const pulse = room.githubPulse;

  const handleSync = async (e: FormEvent) => {
    e.preventDefault();
    setSyncError(null);
    if (!repoInput.trim()) {
      setSyncError('Paste a public GitHub repository URL to analyze commits.');
      return;
    }
    setSyncing(true);
    try {
      await onSyncGitHub(room.id, repoInput.trim());
    } catch (err) {
      setSyncError(
        err instanceof Error ? err.message : 'Unable to fetch GitHub repository data.'
      );
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Zero-Config GitHub Sync Bar */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-display font-bold text-slate-900">
              Live GitHub Repo Pulse & Fair Contribution Tracker
            </h1>
            <p className="text-xs text-slate-600 mt-1">
              Sync any public GitHub repository to pull commit activity, files changed, and transparent contribution scores for all team members.
            </p>
          </div>

          {pulse && (
            <div className="text-xs text-slate-500 shrink-0 tabular-nums">
              {pulse.isLiveGitHub ? 'Live GitHub API Sync' : 'Workspace Baseline'} ·{' '}
              {new Date(pulse.syncedAt).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </div>
          )}
        </div>

        <form onSubmit={handleSync} className="flex flex-col sm:flex-row gap-3">
          <label htmlFor="github-repo-url" className="sr-only">
            Public GitHub repository URL
          </label>
          <input
            id="github-repo-url"
            type="url"
            value={repoInput}
            onChange={(e) => setRepoInput(e.target.value)}
            placeholder="https://github.com/owner/repository"
            className="flex-1 px-3.5 py-2.5 text-sm font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
          />
          <button
            type="submit"
            disabled={syncing}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
            {syncing ? 'Analyzing Repo...' : 'Sync Repository'}
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <span>Quick test public repos:</span>
          {[
            'https://github.com/expressjs/express',
            'https://github.com/vitejs/vite',
            'https://github.com/tailwindlabs/tailwindcss',
          ].map((sampleUrl) => (
            <button
              key={sampleUrl}
              type="button"
              onClick={() => setRepoInput(sampleUrl)}
              className="font-mono text-blue-700 hover:underline"
            >
              {sampleUrl.replace('https://github.com/', '')}
            </button>
          ))}
        </div>

        {syncError && (
          <p role="alert" className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            {syncError}
          </p>
        )}
      </section>

      {!pulse ? (
        <div className="bg-white border border-dashed border-slate-300 rounded-xl p-12 text-center text-sm text-slate-500">
          Paste a public GitHub repository URL above and click Sync Repository to calculate member contribution percentages.
        </div>
      ) : (
        <>
          {/* Proportion Strip + Contributor Table */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <GitBranch className="w-4 h-4 text-slate-500" />
                <h2 className="text-base font-display font-semibold text-slate-900">
                  {pulse.owner}/{pulse.repo}
                </h2>
                <a
                  href={pulse.repoUrl}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="Open repository on GitHub"
                  className="text-slate-400 hover:text-slate-700"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
              <p className="text-xs font-mono tabular-nums text-slate-600">
                {pulse.totalCommits} analyzed commits · {pulse.contributors.length} team members
              </p>
            </div>

            {/* Stacked Horizontal Contribution Bar */}
            <div>
              <div className="h-3.5 w-full rounded-md overflow-hidden flex bg-slate-100 border border-slate-200">
                {pulse.contributors.map((c, idx) => (
                  <div
                    key={c.memberId ?? c.githubUsername}
                    title={`${c.memberName}: ${c.contributionPercent}%`}
                    className={`${BAR_COLORS[idx % BAR_COLORS.length]} h-full transition-all duration-300`}
                    style={{ width: `${c.contributionPercent}%` }}
                  />
                ))}
              </div>
            </div>

            {/* Data Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                    <th className="py-2.5 pr-4">Team Member</th>
                    <th className="py-2.5 px-3">GitHub Handle</th>
                    <th className="py-2.5 px-3 text-right">Commits</th>
                    <th className="py-2.5 px-3 text-right">Files Changed</th>
                    <th className="py-2.5 px-3">Last Active</th>
                    <th className="py-2.5 pl-3 text-right w-48">Contribution %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {pulse.contributors.map((c, idx) => {
                    const student = c.memberId ? studentMap.get(c.memberId) : undefined;
                    return (
                      <tr key={c.memberId ?? c.githubUsername} className="hover:bg-slate-50/70">
                        <td className="py-3 pr-4">
                          <div className="flex items-center gap-2.5">
                            <Avatar
                              name={c.memberName}
                              src={student?.avatarUrl}
                              size="sm"
                            />
                            <div>
                              <p className="text-sm font-semibold text-slate-900">
                                {c.memberName}
                              </p>
                              <p className="text-xs text-slate-500">
                                {student?.primarySkill ?? 'Contributor'}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 font-mono text-xs text-slate-600">
                          @{c.githubUsername}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-900 font-medium">
                          {c.commits}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                          {c.filesChanged}
                        </td>
                        <td className="py-3 px-3 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                          {new Date(c.lastActiveAt).toLocaleDateString()} ·{' '}
                          {new Date(c.lastActiveAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </td>
                        <td className="py-3 pl-3">
                          <div className="flex items-center justify-end gap-2.5">
                            <div className="w-24 h-2 bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className={`h-full ${BAR_COLORS[idx % BAR_COLORS.length]}`}
                                style={{ width: `${c.contributionPercent}%` }}
                              />
                            </div>
                            <span className="font-mono tabular-nums text-xs font-semibold text-slate-900 w-10 text-right">
                              {c.contributionPercent}%
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Recent Commits Stream */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
            <h2 className="text-base font-display font-semibold text-slate-900 flex items-center gap-2">
              <GitCommit className="w-4 h-4 text-slate-500" />
              Recent Verified Commits
            </h2>

            <div className="divide-y divide-slate-100">
              {pulse.contributors
                .flatMap((c) =>
                  c.recentCommits.map((rc) => ({
                    ...rc,
                    memberName: c.memberName,
                    githubUsername: c.githubUsername,
                  }))
                )
                .sort((a, b) => (b.date > a.date ? 1 : -1))
                .slice(0, 10)
                .map((commit) => (
                  <div
                    key={`${commit.sha}-${commit.memberName}`}
                    className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-mono text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded shrink-0">
                        {commit.sha}
                      </span>
                      <span className="font-medium text-slate-900 truncate">
                        {commit.message}
                      </span>
                    </div>
                    <div className="text-slate-500 shrink-0 tabular-nums">
                      {commit.memberName} (@{commit.githubUsername}) · {commit.filesChanged} files
                    </div>
                  </div>
                ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
