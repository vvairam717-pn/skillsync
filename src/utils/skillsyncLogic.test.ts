import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildReadmeMarkdown,
  calculateCandidateMatchScore,
  calculateGitHubContributionScores,
  computeProjectHealth,
  parseGitHubRepoUrl,
  rebalanceWorkload,
} from './skillsyncLogic';
import { ProjectRoom, StudentProfile, TaskItem } from '../types';

const sampleMembers: StudentProfile[] = [
  {
    id: 'm1',
    name: 'Arjun Nair',
    email: 'arjun@college.edu',
    roleTitle: 'Frontend Lead',
    primarySkill: 'Frontend',
    secondarySkills: ['UI/UX', 'Presentation'],
    proficiency: 'Expert',
    availability: 'Open for Hackathon',
    githubUsername: 'arjunnair-dev',
    bio: 'React and TypeScript specialist.',
  },
  {
    id: 'm2',
    name: 'Meera Iyer',
    email: 'meera@college.edu',
    roleTitle: 'Backend Architect',
    primarySkill: 'Backend',
    secondarySkills: ['Database'],
    proficiency: 'Advanced',
    availability: 'Open for Hackathon',
    githubUsername: 'meeraiyer-api',
    bio: 'Node.js and API design.',
  },
  {
    id: 'm3',
    name: 'Rohan Kulkarni',
    email: 'rohan@college.edu',
    roleTitle: 'AI Engineer',
    primarySkill: 'AI/ML',
    secondarySkills: ['Backend'],
    proficiency: 'Expert',
    availability: 'Open for Hackathon',
    githubUsername: 'rohan-ml',
    bio: 'LLM orchestration and data pipelines.',
  },
];

test('calculateCandidateMatchScore prioritizes open primary skill gaps', () => {
  const requirements = [
    { skill: 'Frontend' as const, count: 1 },
    { skill: 'AI/ML' as const, count: 1 },
  ];

  // Arjun already fills Frontend
  const currentTeam = [sampleMembers[0]];
  const aiCandidate = sampleMembers[2];
  const backendCandidate = sampleMembers[1];

  const aiMatch = calculateCandidateMatchScore(aiCandidate, requirements, currentTeam);
  const backendMatch = calculateCandidateMatchScore(backendCandidate, requirements, currentTeam);

  assert.equal(aiMatch.fillsGap, true);
  assert.ok(aiMatch.score >= 85, `Expected AI match >= 85, got ${aiMatch.score}`);
  assert.ok(aiMatch.score > backendMatch.score);
});

test('computeProjectHealth detects Critical Risk when multiple tasks are blocked', () => {
  const now = Date.parse('2026-12-07T12:00:00Z');
  const deadline = '2026-12-07T20:00:00Z';
  const tasks: TaskItem[] = [
    {
      id: 't1',
      title: 'Auth API',
      description: 'JWT auth',
      requiredSkill: 'Backend',
      assigneeId: 'm2',
      estimatedMinutes: 90,
      status: 'Blocked',
      sosActive: true,
      createdAt: '2026-12-07T08:00:00Z',
      updatedAt: '2026-12-07T10:00:00Z',
    },
    {
      id: 't2',
      title: 'Database Migration',
      description: 'Schema sync',
      requiredSkill: 'Database',
      assigneeId: 'm2',
      estimatedMinutes: 60,
      status: 'Blocked',
      sosActive: false,
      createdAt: '2026-12-07T08:00:00Z',
      updatedAt: '2026-12-07T10:00:00Z',
    },
    {
      id: 't3',
      title: 'UI Shell',
      description: 'Layout',
      requiredSkill: 'Frontend',
      assigneeId: 'm1',
      estimatedMinutes: 60,
      status: 'Completed',
      sosActive: false,
      createdAt: '2026-12-07T08:00:00Z',
      updatedAt: '2026-12-07T09:00:00Z',
    },
  ];

  const health = computeProjectHealth(tasks, deadline, now);
  assert.equal(health.status, 'Critical Risk');
  assert.equal(health.completionPercent, 33);
  assert.equal(health.blockedCount, 2);
});

test('rebalanceWorkload moves pending To Do tasks away from blocked members to idle skilled teammates', () => {
  const tasks: TaskItem[] = [
    {
      id: 't1',
      title: 'Fix OAuth Callback',
      description: 'Blocked on token exchange',
      requiredSkill: 'Backend',
      assigneeId: 'm2',
      estimatedMinutes: 60,
      status: 'Blocked',
      sosActive: true,
      createdAt: '2026-12-07T08:00:00Z',
      updatedAt: '2026-12-07T10:00:00Z',
    },
    {
      id: 't2',
      title: 'Implement Rate Limiter Middleware',
      description: 'Pending API hardening',
      requiredSkill: 'Backend',
      assigneeId: 'm2',
      estimatedMinutes: 90,
      status: 'To Do',
      sosActive: false,
      createdAt: '2026-12-07T08:00:00Z',
      updatedAt: '2026-12-07T10:00:00Z',
    },
    {
      id: 't3',
      title: 'Model Prompt Pipeline',
      description: 'Done early',
      requiredSkill: 'AI/ML',
      assigneeId: 'm3',
      estimatedMinutes: 60,
      status: 'Completed',
      sosActive: false,
      createdAt: '2026-12-07T08:00:00Z',
      updatedAt: '2026-12-07T09:30:00Z',
    },
  ];

  const { updatedTasks, actions } = rebalanceWorkload(tasks, sampleMembers);
  assert.equal(actions.length, 1);
  assert.equal(actions[0].taskId, 't2');
  // Rohan (m3) has secondary skill Backend and 0 active minutes
  assert.equal(actions[0].toMemberId, 'm3');
  const movedTask = updatedTasks.find((t) => t.id === 't2');
  assert.equal(movedTask?.assigneeId, 'm3');
});

test('calculateGitHubContributionScores normalizes percentages to exactly 100%', () => {
  const scores = calculateGitHubContributionScores([
    {
      githubUsername: 'a',
      memberName: 'A',
      commits: 12,
      additions: 400,
      deletions: 40,
      filesChanged: 14,
      lastActiveAt: '2026-12-07T10:00:00Z',
      recentCommits: [],
    },
    {
      githubUsername: 'b',
      memberName: 'B',
      commits: 7,
      additions: 220,
      deletions: 25,
      filesChanged: 9,
      lastActiveAt: '2026-12-07T09:00:00Z',
      recentCommits: [],
    },
    {
      githubUsername: 'c',
      memberName: 'C',
      commits: 5,
      additions: 110,
      deletions: 10,
      filesChanged: 6,
      lastActiveAt: '2026-12-07T08:00:00Z',
      recentCommits: [],
    },
  ]);

  const total = scores.reduce((sum, s) => sum + s.contributionPercent, 0);
  assert.equal(total, 100);
  assert.ok(scores[0].contributionPercent > scores[1].contributionPercent);
  assert.ok(scores[1].contributionPercent > scores[2].contributionPercent);
});

test('parseGitHubRepoUrl rejects non-GitHub hosts (SSRF guard) and parses valid URLs', () => {
  assert.equal(parseGitHubRepoUrl('http://127.0.0.1:3000/owner/repo'), null);
  assert.equal(parseGitHubRepoUrl('https://evil.example.com/owner/repo'), null);

  const valid = parseGitHubRepoUrl('https://github.com/vercel/next.js.git');
  assert.deepEqual(valid, {
    owner: 'vercel',
    repo: 'next.js',
    normalizedUrl: 'https://github.com/vercel/next.js',
  });
});

test('buildReadmeMarkdown includes project title, mentor, and completed tasks', () => {
  const room: ProjectRoom = {
    id: 'r1',
    slug: 'smartcampus-ai',
    title: 'SmartCampus AI',
    problemStatement: 'Automated lab equipment scheduling.',
    durationLabel: '24-Hour Hackathon',
    deadlineIso: '2026-12-08T12:00:00Z',
    createdAt: '2026-12-07T06:00:00Z',
    techStack: ['React', 'TypeScript', 'Gemini'],
    roleRequirements: [],
    memberIds: ['m1'],
    mentorName: 'Dr. Tamilselvi R',
    tasks: [
      {
        id: 't1',
        title: 'Interactive Booking Calendar',
        description: 'Slot grid UI',
        requiredSkill: 'Frontend',
        assigneeId: 'm1',
        estimatedMinutes: 90,
        status: 'Completed',
        sosActive: false,
        createdAt: '2026-12-07T06:00:00Z',
        updatedAt: '2026-12-07T08:00:00Z',
      },
    ],
  };

  const md = buildReadmeMarkdown(room, [sampleMembers[0]]);
  assert.ok(md.includes('# SmartCampus AI'));
  assert.ok(md.includes('Dr. Tamilselvi R'));
  assert.ok(md.includes('[x] **Interactive Booking Calendar**'));
});
