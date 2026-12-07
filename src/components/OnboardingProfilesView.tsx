import { ArrowRight, CheckCircle2, Clock, UserCheck, UserPlus } from 'lucide-react';
import { FormEvent, useMemo, useState } from 'react';
import {
  AVAILABILITY_STATUSES,
  AvailabilityStatus,
  PROFICIENCY_LEVELS,
  ProficiencyLevel,
  SKILL_CATEGORIES,
  SkillCategory,
  StudentProfile,
} from '../types';
import { Avatar } from './Avatar';

interface OnboardingProfilesViewProps {
  students: StudentProfile[];
  activeStudentId: string;
  onSelectActiveStudent: (id: string) => void;
  onCreateStudent: (payload: {
    name: string;
    email: string;
    roleTitle: string;
    primarySkill: SkillCategory;
    secondarySkills: SkillCategory[];
    proficiency: ProficiencyLevel;
    availability: AvailabilityStatus;
    githubUsername: string;
    bio: string;
  }) => Promise<void>;
  onUpdateAvailability: (id: string, availability: AvailabilityStatus) => Promise<void>;
  onGoToCommandBoard: () => void;
  onGoToMatchmaker: () => void;
}

export function OnboardingProfilesView({
  students,
  activeStudentId,
  onSelectActiveStudent,
  onCreateStudent,
  onUpdateAvailability,
  onGoToCommandBoard,
  onGoToMatchmaker,
}: OnboardingProfilesViewProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [roleTitle, setRoleTitle] = useState('');
  const [primarySkill, setPrimarySkill] = useState<SkillCategory>('Frontend');
  const [secondarySkills, setSecondarySkills] = useState<SkillCategory[]>(['UI/UX']);
  const [proficiency, setProficiency] = useState<ProficiencyLevel>('Advanced');
  const [availability, setAvailability] = useState<AvailabilityStatus>('Open for Hackathon');
  const [githubUsername, setGithubUsername] = useState('');
  const [bio, setBio] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  const [availabilityFilter, setAvailabilityFilter] = useState<string>('All');
  const [skillFilter, setSkillFilter] = useState<string>('All');

  const activeStudent = useMemo(
    () => students.find((s) => s.id === activeStudentId) ?? students[0],
    [students, activeStudentId]
  );

  const filteredStudents = useMemo(() => {
    return students.filter((s) => {
      const availOk =
        availabilityFilter === 'All' || s.availability === availabilityFilter;
      const skillOk =
        skillFilter === 'All' ||
        s.primarySkill === skillFilter ||
        s.secondarySkills.includes(skillFilter as SkillCategory);
      return availOk && skillOk;
    });
  }, [students, availabilityFilter, skillFilter]);

  const toggleSecondary = (skill: SkillCategory) => {
    if (skill === primarySkill) return;
    setSecondarySkills((prev) =>
      prev.includes(skill) ? prev.filter((s) => s !== skill) : [...prev, skill].slice(0, 3)
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    if (!name.trim() || !email.trim()) {
      setFormError('Please enter your full name and college email.');
      return;
    }

    setSubmitting(true);
    try {
      await onCreateStudent({
        name: name.trim(),
        email: email.trim(),
        roleTitle: roleTitle.trim() || `${primarySkill} Engineer`,
        primarySkill,
        secondarySkills: secondarySkills.filter((s) => s !== primarySkill),
        proficiency,
        availability,
        githubUsername: githubUsername.trim().replace(/^@/, ''),
        bio: bio.trim(),
      });
      setFormSuccess(`Created skill card for ${name.trim()}.`);
      setName('');
      setEmail('');
      setRoleTitle('');
      setGithubUsername('');
      setBio('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save student profile.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Crisp Hero Overview & Quick Workspace Actions */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 lg:p-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
        <div className="max-w-2xl space-y-2.5">
          <p className="text-xs font-medium text-blue-600">
            Hackathon & Final-Year Team Command Center
          </p>
          <h1 className="text-2xl sm:text-3xl font-display font-bold tracking-tight text-slate-900 [text-wrap:balance]">
            Assemble balanced student teams and ship without deadline panic
          </h1>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
            Register student skill cards, fill role gaps with transparent Match % scoring,
            auto-split sprints with AI, and share live GitHub verification links with faculty mentors.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onGoToCommandBoard}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            Enter Command Board
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onGoToMatchmaker}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            Open Matchmaker
          </button>
        </div>
      </section>

      {/* Main Split: Left Onboarding Form | Right Student Skill Roster */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Create Student Skill Card */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-lg font-display font-semibold text-slate-900">
                Create Student Skill Card
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Profiles feed directly into the Teammate Matchmaker and AI Task Splitter.
              </p>
            </div>
            <UserPlus className="w-5 h-5 text-slate-400 shrink-0 mt-0.5" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="stu-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Full Name *
                </label>
                <input
                  id="stu-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Siddharth Rao"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>

              <div>
                <label htmlFor="stu-email" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  College Email *
                </label>
                <input
                  id="stu-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="siddharth@cse.edu"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="stu-role" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Preferred Role Title
                </label>
                <input
                  id="stu-role"
                  type="text"
                  value={roleTitle}
                  onChange={(e) => setRoleTitle(e.target.value)}
                  placeholder="e.g. Full-Stack Builder"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>

              <div>
                <label htmlFor="stu-github" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  GitHub Username
                </label>
                <input
                  id="stu-github"
                  type="text"
                  value={githubUsername}
                  onChange={(e) => setGithubUsername(e.target.value)}
                  placeholder="siddharth-dev"
                  className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="stu-primary" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Primary Skill
                </label>
                <select
                  id="stu-primary"
                  value={primarySkill}
                  onChange={(e) => {
                    const next = e.target.value as SkillCategory;
                    setPrimarySkill(next);
                    setSecondarySkills((prev) => prev.filter((s) => s !== next));
                  }}
                  className="w-full px-2.5 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                >
                  {SKILL_CATEGORIES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="stu-proficiency" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Proficiency
                </label>
                <select
                  id="stu-proficiency"
                  value={proficiency}
                  onChange={(e) => setProficiency(e.target.value as ProficiencyLevel)}
                  className="w-full px-2.5 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                >
                  {PROFICIENCY_LEVELS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="stu-availability" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Availability Status
                </label>
                <select
                  id="stu-availability"
                  value={availability}
                  onChange={(e) => setAvailability(e.target.value as AvailabilityStatus)}
                  className="w-full px-2.5 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                >
                  {AVAILABILITY_STATUSES.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                Secondary Skills (Select up to 3)
              </span>
              <div className="flex flex-wrap gap-1.5">
                {SKILL_CATEGORIES.filter((s) => s !== primarySkill).map((skill) => {
                  const selected = secondarySkills.includes(skill);
                  return (
                    <button
                      key={skill}
                      type="button"
                      onClick={() => toggleSecondary(skill)}
                      aria-pressed={selected}
                      className={`px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                        selected
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {skill}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label htmlFor="stu-bio" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Short Strength Summary
              </label>
              <textarea
                id="stu-bio"
                rows={2}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Stack experience, past hackathons, or target role..."
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            {formError && (
              <p role="alert" className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {formError}
              </p>
            )}

            {formSuccess && (
              <p className="text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                {formSuccess}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-lg transition-colors"
            >
              {submitting ? 'Saving Skill Card...' : 'Save Student Skill Card'}
            </button>
          </form>
        </section>

        {/* Right: Student Roster & Availability Filter */}
        <section className="lg:col-span-7 space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h2 className="text-lg font-display font-semibold text-slate-900">
                  Registered Student Roster ({filteredStudents.length})
                </h2>
                {activeStudent && (
                  <p className="text-xs text-slate-500 mt-0.5">
                    Signed in as <span className="font-semibold text-slate-800">{activeStudent.name}</span> · {activeStudent.primarySkill}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2">
                <label htmlFor="filter-skill" className="sr-only">
                  Filter by skill
                </label>
                <select
                  id="filter-skill"
                  value={skillFilter}
                  onChange={(e) => setSkillFilter(e.target.value)}
                  className="px-3 py-1.5 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-700"
                >
                  <option value="All">All Skills</option>
                  {SKILL_CATEGORIES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Availability Segmented Tabs */}
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(['All', ...AVAILABILITY_STATUSES] as const).map((status) => {
                const isSelected = availabilityFilter === status;
                return (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setAvailabilityFilter(status)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      isSelected
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {status}
                  </button>
                );
              })}
            </div>

            {/* Roster List */}
            {filteredStudents.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-lg">
                No student profiles match this filter. Adjust filters or create a new skill card.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {filteredStudents.map((student) => {
                  const isActive = student.id === activeStudent?.id;
                  const isAvailable = student.availability !== 'Busy';
                  return (
                    <article
                      key={student.id}
                      className="py-4 first:pt-2 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="flex items-start gap-3.5 min-w-0">
                        <Avatar name={student.name} src={student.avatarUrl} size="md" />
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-semibold text-slate-900">
                              {student.name}
                            </h3>
                            <span className="text-xs text-slate-400" aria-hidden="true">·</span>
                            <span className="text-xs text-slate-600">{student.roleTitle}</span>
                          </div>

                          <p className="text-xs text-slate-600">
                            <span className="font-semibold text-slate-800">{student.primarySkill}</span>
                            {' · '}
                            <span>{student.proficiency}</span>
                            {student.secondarySkills.length > 0 && (
                              <>
                                {' · '}
                                <span>Also: {student.secondarySkills.join(', ')}</span>
                              </>
                            )}
                            {' · '}
                            <span className="font-mono text-slate-500">@{student.githubUsername}</span>
                          </p>

                          <p className="text-xs text-slate-500 line-clamp-2">{student.bio}</p>
                        </div>
                      </div>

                      <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                        <div className="flex items-center gap-1.5 text-xs font-medium">
                          {isAvailable ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          ) : (
                            <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          )}
                          <select
                            aria-label={`Availability for ${student.name}`}
                            value={student.availability}
                            onChange={(e) =>
                              onUpdateAvailability(
                                student.id,
                                e.target.value as AvailabilityStatus
                              )
                            }
                            className={`text-xs font-medium bg-transparent border-none focus:outline-none cursor-pointer ${
                              isAvailable ? 'text-emerald-700' : 'text-amber-700'
                            }`}
                          >
                            {AVAILABILITY_STATUSES.map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        </div>

                        <button
                          type="button"
                          onClick={() => onSelectActiveStudent(student.id)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                            isActive
                              ? 'bg-blue-50 text-blue-700 border-blue-200'
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                          {isActive ? 'Active Profile' : 'Switch Profile'}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
