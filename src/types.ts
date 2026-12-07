export const SKILL_CATEGORIES = [
  'Frontend',
  'Backend',
  'UI/UX',
  'AI/ML',
  'Database',
  'Testing',
  'Presentation',
] as const;

export type SkillCategory = (typeof SKILL_CATEGORIES)[number];

export const PROFICIENCY_LEVELS = [
  'Beginner',
  'Intermediate',
  'Advanced',
  'Expert',
] as const;

export type ProficiencyLevel = (typeof PROFICIENCY_LEVELS)[number];

export const AVAILABILITY_STATUSES = [
  'Open for Hackathon',
  'Open for Final-Year',
  'Busy',
] as const;

export type AvailabilityStatus = (typeof AVAILABILITY_STATUSES)[number];

export const TASK_STATUSES = [
  'To Do',
  'In Progress',
  'Blocked',
  'Completed',
] as const;

export type TaskStatus = (typeof TASK_STATUSES)[number];

export interface StudentProfile {
  id: string;
  name: string;
  email: string;
  roleTitle: string;
  primarySkill: SkillCategory;
  secondarySkills: SkillCategory[];
  proficiency: ProficiencyLevel;
  availability: AvailabilityStatus;
  githubUsername: string;
  avatarUrl?: string;
  bio: string;
}

export interface RoleRequirement {
  skill: SkillCategory;
  count: number;
}

export interface TaskItem {
  id: string;
  title: string;
  description: string;
  requiredSkill: SkillCategory;
  assigneeId: string;
  estimatedMinutes: number;
  status: TaskStatus;
  sosActive: boolean;
  sosDescription?: string;
  sosStartedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CommitSummary {
  sha: string;
  message: string;
  date: string;
  filesChanged: number;
}

export interface GitHubContributorStat {
  githubUsername: string;
  memberId?: string;
  memberName: string;
  commits: number;
  additions: number;
  deletions: number;
  filesChanged: number;
  lastActiveAt: string;
  contributionPercent: number;
  recentCommits: CommitSummary[];
}

export interface GitHubPulseData {
  repoUrl: string;
  owner: string;
  repo: string;
  syncedAt: string;
  isLiveGitHub: boolean;
  totalCommits: number;
  contributors: GitHubContributorStat[];
}

export interface PitchSlide {
  slideNumber: number;
  title: string;
  talkingPoints: string[];
}

export interface ProjectRoom {
  id: string;
  slug: string;
  title: string;
  problemStatement: string;
  durationLabel: string;
  deadlineIso: string;
  createdAt: string;
  techStack: string[];
  roleRequirements: RoleRequirement[];
  memberIds: string[];
  tasks: TaskItem[];
  githubPulse?: GitHubPulseData;
  mentorName: string;
  pitchSlides?: PitchSlide[];
  readmeMarkdown?: string;
}

export interface CandidateMatch {
  student: StudentProfile;
  score: number;
  matchedSkills: SkillCategory[];
  fillsGap: boolean;
  reason: string;
}

export type HealthStatus = 'On Track' | 'Slightly Behind' | 'Critical Risk';

export interface ProjectHealthSummary {
  status: HealthStatus;
  completionPercent: number;
  completedCount: number;
  totalCount: number;
  blockedCount: number;
  remainingMinutes: number;
  hoursRemaining: number;
  summary: string;
}

export interface ReassignmentAction {
  taskId: string;
  taskTitle: string;
  fromMemberId: string;
  fromMemberName: string;
  toMemberId: string;
  toMemberName: string;
  reason: string;
}

export interface AppStatePayload {
  students: StudentProfile[];
  rooms: ProjectRoom[];
}
