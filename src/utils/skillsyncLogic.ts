import {
  CandidateMatch,
  GitHubContributorStat,
  ProficiencyLevel,
  ProjectHealthSummary,
  ProjectRoom,
  ReassignmentAction,
  RoleRequirement,
  SkillCategory,
  StudentProfile,
  TaskItem,
} from '../types';

const PROFICIENCY_POINTS: Record<ProficiencyLevel, number> = {
  Beginner: 6,
  Intermediate: 10,
  Advanced: 13,
  Expert: 15,
};

/**
 * Computes a transparent 0-100 match score comparing a student profile
 * against a room's open role requirements and current team roster.
 */
export function calculateCandidateMatchScore(
  student: StudentProfile,
  requirements: RoleRequirement[],
  currentMembers: StudentProfile[]
): CandidateMatch {
  const activeRequirements = requirements.filter((r) => r.count > 0);
  if (activeRequirements.length === 0) {
    return {
      student,
      score: student.availability === 'Busy' ? 40 : 65,
      matchedSkills: [],
      fillsGap: false,
      reason: 'General availability match (no specific role targets configured)',
    };
  }

  // Count how many slots are currently filled per skill
  const filledCounts = new Map<SkillCategory, number>();
  for (const member of currentMembers) {
    filledCounts.set(member.primarySkill, (filledCounts.get(member.primarySkill) ?? 0) + 1);
  }

  const openSkills = new Set<SkillCategory>();
  const allRequestedSkills = new Set<SkillCategory>();
  for (const req of activeRequirements) {
    allRequestedSkills.add(req.skill);
    const filled = filledCounts.get(req.skill) ?? 0;
    if (filled < req.count) {
      openSkills.add(req.skill);
    }
  }

  const matchedSkills: SkillCategory[] = [];
  let score = 0;
  let fillsGap = false;

  if (openSkills.has(student.primarySkill)) {
    score += 65;
    matchedSkills.push(student.primarySkill);
    fillsGap = true;
  } else if (allRequestedSkills.has(student.primarySkill)) {
    score += 40;
    matchedSkills.push(student.primarySkill);
  } else {
    score += 12;
  }

  // Secondary skills overlap
  const secondaryMatches = student.secondarySkills.filter((s) =>
    allRequestedSkills.has(s)
  );
  for (const skill of secondaryMatches) {
    if (!matchedSkills.includes(skill)) {
      matchedSkills.push(skill);
    }
  }

  const secondaryOpenMatches = student.secondarySkills.filter((s) => openSkills.has(s));
  if (secondaryOpenMatches.length > 0) {
    score += Math.min(12, secondaryOpenMatches.length * 8);
    fillsGap = true;
  } else if (secondaryMatches.length > 0) {
    score += Math.min(8, secondaryMatches.length * 5);
  }

  // Proficiency weight (up to 15 pts)
  score += PROFICIENCY_POINTS[student.proficiency];

  // Availability weight (up to 10 pts)
  if (student.availability === 'Open for Hackathon' || student.availability === 'Open for Final-Year') {
    score += 10;
  } else {
    score = Math.max(15, score - 18);
  }

  const clamped = Math.max(0, Math.min(99, Math.round(score)));

  let reason = '';
  if (openSkills.has(student.primarySkill)) {
    reason = `Fills open ${student.primarySkill} slot (${student.proficiency})`;
  } else if (secondaryOpenMatches.length > 0) {
    reason = `Covers open ${secondaryOpenMatches[0]} gap via secondary skill`;
  } else if (matchedSkills.length > 0) {
    reason = `Reinforces ${matchedSkills.join(' & ')} (${student.proficiency})`;
  } else {
    reason = `${student.primarySkill} specialist available as flex support`;
  }

  if (student.availability === 'Busy') {
    reason += ' · Currently marked Busy';
  }

  return {
    student,
    score: clamped,
    matchedSkills,
    fillsGap,
    reason,
  };
}

export function rankCandidatesForRoom(
  students: StudentProfile[],
  room: ProjectRoom
): CandidateMatch[] {
  const memberSet = new Set(room.memberIds);
  const currentMembers = students.filter((s) => memberSet.has(s.id));
  const candidates = students.filter((s) => !memberSet.has(s.id));

  return candidates
    .map((student) =>
      calculateCandidateMatchScore(student, room.roleRequirements, currentMembers)
    )
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (a.fillsGap !== b.fillsGap) return a.fillsGap ? -1 : 1;
      return a.student.name.localeCompare(b.student.name);
    });
}

/**
 * Computes real-time project completion %, remaining workload, and health status.
 */
export function computeProjectHealth(
  tasks: TaskItem[],
  deadlineIso: string,
  nowMs: number = Date.now()
): ProjectHealthSummary {
  const totalCount = tasks.length;
  const completedCount = tasks.filter((t) => t.status === 'Completed').length;
  const blockedCount = tasks.filter((t) => t.status === 'Blocked' || t.sosActive).length;

  const completionPercent =
    totalCount === 0 ? 0 : Math.round((completedCount / totalCount) * 100);

  const remainingMinutes = tasks
    .filter((t) => t.status !== 'Completed')
    .reduce((acc, t) => acc + Math.max(0, t.estimatedMinutes), 0);

  const msRemaining = Math.max(0, new Date(deadlineIso).getTime() - nowMs);
  const hoursRemaining = Number((msRemaining / (1000 * 60 * 60)).toFixed(1));

  if (totalCount === 0) {
    return {
      status: 'On Track',
      completionPercent: 0,
      completedCount: 0,
      totalCount: 0,
      blockedCount: 0,
      remainingMinutes: 0,
      hoursRemaining,
      summary: 'No tasks queued yet. Run the AI Project Planner to break down milestones.',
    };
  }

  // Evaluate risk from blockers, remaining hours vs team capacity, and deadline proximity
  const remainingTeamHours = remainingMinutes / 60;
  if (
    blockedCount >= 2 ||
    (hoursRemaining <= 4 && completionPercent < 65) ||
    (hoursRemaining > 0 && remainingTeamHours > hoursRemaining * 3.5)
  ) {
    return {
      status: 'Critical Risk',
      completionPercent,
      completedCount,
      totalCount,
      blockedCount,
      remainingMinutes,
      hoursRemaining,
      summary:
        blockedCount > 0
          ? `${blockedCount} active blocker${blockedCount > 1 ? 's' : ''} threatening deadline`
          : 'Remaining workload exceeds safe pace before deadline',
    };
  }

  if (blockedCount === 1 || (hoursRemaining <= 10 && completionPercent < 50)) {
    return {
      status: 'Slightly Behind',
      completionPercent,
      completedCount,
      totalCount,
      blockedCount,
      remainingMinutes,
      hoursRemaining,
      summary:
        blockedCount === 1
          ? '1 blocked task detected — consider Panic Mode rebalance or Huddle'
          : 'Completion pace is slightly behind the deadline curve',
    };
  }

  return {
    status: 'On Track',
    completionPercent,
    completedCount,
    totalCount,
    blockedCount,
    remainingMinutes,
    hoursRemaining,
    summary: `${completedCount} of ${totalCount} tasks completed with steady velocity`,
  };
}

/**
 * AI "Panic Mode" Workload Rebalancer (deterministic core):
 * Detects overloaded or blocked team members and redistributes pending ("To Do")
 * tasks to teammates who finished their work early and possess matching skills.
 */
export function rebalanceWorkload(
  tasks: TaskItem[],
  members: StudentProfile[],
  nowIso: string = new Date().toISOString()
): { updatedTasks: TaskItem[]; actions: ReassignmentAction[] } {
  if (members.length < 2 || tasks.length === 0) {
    return { updatedTasks: tasks, actions: [] };
  }

  const memberMap = new Map(members.map((m) => [m.id, m]));

  // Track active load (minutes of non-completed tasks) and completion counts per member
  const getMemberLoad = (list: TaskItem[], memberId: string) =>
    list
      .filter((t) => t.assigneeId === memberId && t.status !== 'Completed')
      .reduce((sum, t) => sum + t.estimatedMinutes, 0);

  const getBlockedCount = (list: TaskItem[], memberId: string) =>
    list.filter((t) => t.assigneeId === memberId && (t.status === 'Blocked' || t.sosActive))
      .length;

  const workingTasks = tasks.map((t) => ({ ...t }));
  const actions: ReassignmentAction[] = [];

  // Identify bottlenecked members (either has a Blocked/SOS task OR load > avg * 1.25)
  const totalActiveMinutes = workingTasks
    .filter((t) => t.status !== 'Completed')
    .reduce((sum, t) => sum + t.estimatedMinutes, 0);
  const avgLoad = totalActiveMinutes / members.length;

  const candidateTasksToMove = workingTasks.filter((t) => {
    if (t.status !== 'To Do') return false;
    const ownerBlocked = getBlockedCount(workingTasks, t.assigneeId) > 0;
    const ownerOverloaded = getMemberLoad(workingTasks, t.assigneeId) > avgLoad * 1.15;
    return ownerBlocked || ownerOverloaded;
  });

  // Sort longest pending tasks first so impact is immediate
  candidateTasksToMove.sort((a, b) => b.estimatedMinutes - a.estimatedMinutes);

  for (const task of candidateTasksToMove) {
    const currentOwner = memberMap.get(task.assigneeId);
    const currentOwnerLoad = getMemberLoad(workingTasks, task.assigneeId);
    const currentOwnerBlocked = getBlockedCount(workingTasks, task.assigneeId) > 0;

    // Score potential receivers who are NOT blocked and have lower active load
    const eligibleReceivers = members
      .filter((m) => m.id !== task.assigneeId)
      .filter((m) => getBlockedCount(workingTasks, m.id) === 0)
      .map((m) => {
        const load = getMemberLoad(workingTasks, m.id);
        const skillMatchScore =
          m.primarySkill === task.requiredSkill
            ? 3
            : m.secondarySkills.includes(task.requiredSkill)
              ? 2
              : 0;
        const completedByMember = workingTasks.filter(
          (t) => t.assigneeId === m.id && t.status === 'Completed'
        ).length;

        return {
          member: m,
          load,
          skillMatchScore,
          completedByMember,
        };
      })
      .filter((r) => {
        // Must have meaningfully less load than the overloaded/blocked owner
        return currentOwnerBlocked ? r.load <= currentOwnerLoad : r.load + task.estimatedMinutes <= currentOwnerLoad;
      })
      .sort((a, b) => {
        if (b.skillMatchScore !== a.skillMatchScore) {
          return b.skillMatchScore - a.skillMatchScore;
        }
        if (a.load !== b.load) {
          return a.load - b.load;
        }
        return b.completedByMember - a.completedByMember;
      });

    if (eligibleReceivers.length === 0) continue;

    const best = eligibleReceivers[0];
    const targetIdx = workingTasks.findIndex((t) => t.id === task.id);
    if (targetIdx === -1) continue;

    const fromName = currentOwner?.name ?? 'Teammate';
    workingTasks[targetIdx] = {
      ...workingTasks[targetIdx],
      assigneeId: best.member.id,
      updatedAt: nowIso,
    };

    const skillNote =
      best.skillMatchScore === 3
        ? `primary ${task.requiredSkill} match`
        : best.skillMatchScore === 2
          ? `secondary ${task.requiredSkill} skill`
          : 'spare sprint capacity';

    actions.push({
      taskId: task.id,
      taskTitle: task.title,
      fromMemberId: task.assigneeId,
      fromMemberName: fromName,
      toMemberId: best.member.id,
      toMemberName: best.member.name,
      reason: currentOwnerBlocked
        ? `${fromName} is blocked — reassigned to ${best.member.name} (${skillNote})`
        : `Balanced load from ${fromName} to ${best.member.name} (${skillNote})`,
    });
  }

  return { updatedTasks: workingTasks, actions };
}

/**
 * Normalizes raw commit + filesChanged metrics into fair 0-100% scores summing to 100%.
 */
export function calculateGitHubContributionScores(
  stats: Omit<GitHubContributorStat, 'contributionPercent'>[]
): GitHubContributorStat[] {
  if (stats.length === 0) return [];

  const weights = stats.map((s) => s.commits * 3 + s.filesChanged * 1.5);
  const totalWeight = weights.reduce((a, b) => a + b, 0);

  if (totalWeight === 0) {
    return stats.map((s) => ({ ...s, contributionPercent: 0 }));
  }

  const rawPercents = weights.map((w) => (w / totalWeight) * 100);
  const floored = rawPercents.map((p) => Math.floor(p));
  let remainder = 100 - floored.reduce((a, b) => a + b, 0);

  const indicesByFraction = rawPercents
    .map((p, idx) => ({ idx, frac: p - floored[idx] }))
    .sort((a, b) => b.frac - a.frac);

  for (let i = 0; i < indicesByFraction.length && remainder > 0; i++) {
    floored[indicesByFraction[i].idx] += 1;
    remainder -= 1;
  }

  return stats.map((s, idx) => ({
    ...s,
    contributionPercent: floored[idx],
  }));
}

/**
 * Strictly validates and extracts owner/repo from a public GitHub URL (SSRF-safe).
 */
export function parseGitHubRepoUrl(
  rawUrl: string
): { owner: string; repo: string; normalizedUrl: string } | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  if (host !== 'github.com' && host !== 'www.github.com') {
    return null;
  }

  const segments = parsed.pathname
    .replace(/^\/+|\/+$/g, '')
    .split('/')
    .filter(Boolean);

  if (segments.length < 2) return null;

  const owner = segments[0];
  const repo = segments[1].replace(/\.git$/i, '');

  if (!/^[A-Za-z0-9_.-]+$/.test(owner) || !/^[A-Za-z0-9_.-]+$/.test(repo)) {
    return null;
  }

  return {
    owner,
    repo,
    normalizedUrl: `https://github.com/${owner}/${repo}`,
  };
}

/**
 * Compiles a clean, GitHub-ready README.md from room metadata, team roster, and completed tasks.
 */
export function buildReadmeMarkdown(
  room: ProjectRoom,
  members: StudentProfile[]
): string {
  const memberMap = new Map(members.map((m) => [m.id, m]));
  const completedTasks = room.tasks.filter((t) => t.status === 'Completed');
  const activeTasks = room.tasks.filter((t) => t.status !== 'Completed');
  const completionPct =
    room.tasks.length === 0
      ? 0
      : Math.round((completedTasks.length / room.tasks.length) * 100);

  const techBadges =
    room.techStack.length > 0
      ? room.techStack.map((t) => `\`${t}\``).join(' · ')
      : '`TypeScript` · `React` · `Node.js`';

  const teamLines = members
    .map((m) => {
      const gh = m.githubUsername ? ` (@${m.githubUsername})` : '';
      return `- **${m.name}**${gh} — ${m.roleTitle} (*${m.primarySkill}*, ${m.proficiency})`;
    })
    .join('\n');

  const completedLines =
    completedTasks.length > 0
      ? completedTasks
          .map((t) => {
            const owner = memberMap.get(t.assigneeId)?.name ?? 'Team';
            return `- [x] **${t.title}** (${t.requiredSkill}, assigned to ${owner})`;
          })
          .join('\n')
      : '- [ ] Initial prototype deliverables in progress';

  const upcomingLines =
    activeTasks.length > 0
      ? activeTasks
          .map((t) => `- [ ] ${t.title} (*${t.status}*)`)
          .join('\n')
      : '- All planned sprint milestones completed.';

  const repoLine = room.githubPulse?.repoUrl
    ? `\n**Repository:** ${room.githubPulse.repoUrl} (${room.githubPulse.totalCommits} verified commits)`
    : '';

  return `# ${room.title}

> ${room.problemStatement}

**Duration:** ${room.durationLabel} | **Progress:** ${completionPct}% (${completedTasks.length}/${room.tasks.length} tasks completed) | **Faculty Mentor:** ${room.mentorName}${repoLine}

## Tech Stack
${techBadges}

## Team Roster & Roles
${teamLines}

## Completed Features
${completedLines}

## Remaining Roadmap
${upcomingLines}

## Quick Start
\`\`\`bash
npm install
npm run dev
\`\`\`

---
*Compiled with SkillSync Project Command Center*
`;
}
