import { useRef, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Gauge,
  Layers,
  Loader2,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import type {
  ExperienceLevel,
  SkillGapImportance,
  SkillGapResult,
} from "../types/careerTools";

const PRESET_ROLES = [
  "Junior Web Developer Intern",
  "Frontend Developer Intern",
  "Backend Developer Intern",
  "Full-Stack Developer Intern",
  "Data Analyst Intern",
  "Software Engineer (Entry Level)",
  "UI/UX Design Intern",
];

const CUSTOM_ROLE_VALUE = "__custom__";

interface SkillGapAnalyzerProps {
  onCreateRoadmap?: (targetRole: string, missingSkills: string[]) => void;
}

function getImportanceBadge(importance: SkillGapImportance) {
  switch (importance) {
    case "High":
      return {
        card: "border-[var(--status-danger-border)] bg-[var(--status-danger-bg)]",
        badge: "bg-[var(--accent-coral)] text-[var(--bg-dark-ink)]",
        label: "High priority",
      };
    case "Medium":
      return {
        card: "border-[var(--status-warn-border)] bg-[var(--status-warn-bg)]",
        badge: "bg-[var(--accent-yellow)] text-[var(--bg-dark-ink)]",
        label: "Medium priority",
      };
    case "Low":
      return {
        card: "border-[var(--border-subtle)] bg-white/6",
        badge: "bg-white/20 text-white",
        label: "Low priority",
      };
  }
}

function getScoreLabel(score: number): {
  text: string;
  colorClass: string;
  strokeColor: string;
} {
  if (score >= 75) {
    return {
      text: "Strong readiness",
      colorClass: "text-[var(--accent-mint)]",
      strokeColor: "var(--accent-mint)",
    };
  }
  if (score >= 45) {
    return {
      text: "Solid foundation",
      colorClass: "text-[var(--accent-aqua)]",
      strokeColor: "var(--accent-aqua)",
    };
  }
  return {
    text: "Early starting point",
    colorClass: "text-[var(--accent-yellow)]",
    strokeColor: "var(--accent-yellow)",
  };
}

export function SkillGapAnalyzer({ onCreateRoadmap }: SkillGapAnalyzerProps) {
  const [skillInput, setSkillInput] = useState("");
  const [skills, setSkills] = useState<string[]>([]);
  const [selectedRoleOption, setSelectedRoleOption] = useState<string>(PRESET_ROLES[0]);
  const [customRole, setCustomRole] = useState("");
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>("Beginner");

  const [validationError, setValidationError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<SkillGapResult | null>(null);

  const resultsRef = useRef<HTMLDivElement | null>(null);

  const resolvedTargetRole =
    selectedRoleOption === CUSTOM_ROLE_VALUE ? customRole.trim() : selectedRoleOption;

  const addSkillsFromString = (raw: string): string[] => {
    const parts = raw
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
    if (parts.length === 0) return skills;

    const merged = [...skills];
    for (const part of parts) {
      if (!merged.some((existing) => existing.toLowerCase() === part.toLowerCase())) {
        merged.push(part);
      }
    }
    setSkills(merged);
    setSkillInput("");
    setValidationError(null);
    return merged;
  };

  const handleSkillKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addSkillsFromString(skillInput);
    }
  };

  const handleRemoveSkill = (skillToRemove: string) => {
    setSkills((prev) => prev.filter((item) => item !== skillToRemove));
  };

  const handleUseSample = () => {
    setSkills(["HTML", "CSS", "Basic JavaScript", "Git"]);
    setSkillInput("");
    setSelectedRoleOption(PRESET_ROLES[0]);
    setExperienceLevel("Beginner");
    setValidationError(null);
    setApiError(null);
  };

  const handleClear = () => {
    setSkills([]);
    setSkillInput("");
    setCustomRole("");
    setResult(null);
    setValidationError(null);
    setApiError(null);
  };

  const handleAnalyze = async () => {
    const finalSkills = skillInput.trim() ? addSkillsFromString(skillInput) : skills;

    if (finalSkills.length === 0) {
      setValidationError(
        "Please add at least one current skill (e.g. HTML, Python, Excel, Git)."
      );
      return;
    }

    if (!resolvedTargetRole || resolvedTargetRole.length < 2) {
      setValidationError("Please enter or choose a target job role.");
      return;
    }

    setValidationError(null);
    setApiError(null);
    setIsLoading(true);
    setResult(null);

    try {
      const response = await fetch("/api/skill-gap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentSkills: finalSkills,
          targetRole: resolvedTargetRole,
          experienceLevel,
        }),
      });

      const data = (await response.json()) as { result?: SkillGapResult; error?: string };

      if (!response.ok || !data.result) {
        throw new Error(
          data.error || "We couldn't analyze your skill gap right now. Please try again."
        );
      }

      setResult(data.result);
      try {
        window.localStorage.setItem(
          "jobdecoder_skill_gap_v1",
          JSON.stringify({
            targetRole: resolvedTargetRole,
            currentSkills: finalSkills,
            readinessScore: data.result.readinessScore,
            missingSkills: data.result.missingSkills,
            matchedSkills: data.result.matchedSkills,
            updatedAt: new Date().toISOString(),
          })
        );
      } catch {
        // ignore storage errors
      }
      window.setTimeout(() => {
        resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 80);
    } catch (err) {
      setApiError(
        err instanceof Error
          ? err.message
          : "Something went wrong while analyzing your skills."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const score = result?.readinessScore ?? 0;
  const scoreMeta = getScoreLabel(score);
  const circleRadius = 46;
  const circumference = 2 * Math.PI * circleRadius;
  const strokeDashoffset = circumference - (score / 100) * circumference;

  return (
    <section className="mx-auto max-w-5xl pt-8 pb-16 sm:pt-10">
      <div className="mb-7">
        <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl [text-wrap:balance]">
          Analyze Your <span className="text-gradient-aqua">Skill Gap</span>
        </h1>
        <p className="mt-2.5 text-sm sm:text-base text-[var(--text-secondary)] max-w-2xl leading-relaxed">
          Compare what you already know against your target job or internship to see your readiness score and what to focus on next.
        </p>
      </div>

      {/* Form Card */}
      <div className="glass-card p-5 sm:p-7 space-y-6">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <label
              htmlFor="skill-gap-skills-input"
              className="flex items-center gap-2 text-sm font-semibold text-white"
            >
              <Layers className="h-4 w-4 text-[var(--accent-aqua)]" />
              <span>Your current skills</span>
            </label>
            <span className="text-xs text-[var(--text-muted)]">
              Press Enter or comma to add tags
            </span>
          </div>

          <div className="flex gap-2">
            <input
              id="skill-gap-skills-input"
              type="text"
              value={skillInput}
              onChange={(e) => setSkillInput(e.target.value)}
              onKeyDown={handleSkillKeyDown}
              disabled={isLoading}
              placeholder="e.g. HTML, CSS, JavaScript, Python, SQL..."
              className="input-pill flex-1 px-4 py-2.5 text-sm sm:text-base"
            />
            <button
              type="button"
              onClick={() => addSkillsFromString(skillInput)}
              disabled={isLoading || !skillInput.trim()}
              className="btn-secondary-pill inline-flex min-h-[42px] items-center gap-1.5 px-4 py-2 text-sm cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4 text-[var(--accent-aqua)]" />
              <span>Add</span>
            </button>
          </div>

          {skills.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {skills.map((skill) => (
                <span
                  key={skill}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-glass)] bg-[rgba(155,232,245,0.14)] px-3.5 py-1 text-sm font-semibold text-[var(--accent-aqua)]"
                >
                  <span>{skill}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveSkill(skill)}
                    aria-label={`Remove ${skill}`}
                    className="rounded-full p-0.5 hover:bg-white/15 hover:text-white cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Target Role & Experience Level */}
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div>
            <label
              htmlFor="target-role-select"
              className="flex items-center gap-2 text-sm font-semibold text-white mb-2"
            >
              <Briefcase className="h-4 w-4 text-[var(--accent-aqua)]" />
              <span>Target job role</span>
            </label>
            <select
              id="target-role-select"
              value={selectedRoleOption}
              onChange={(e) => {
                setSelectedRoleOption(e.target.value);
                setValidationError(null);
              }}
              disabled={isLoading}
              className="input-pill w-full px-4 py-2.5 text-sm sm:text-base"
            >
              {PRESET_ROLES.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
              <option value={CUSTOM_ROLE_VALUE}>Custom role...</option>
            </select>

            {selectedRoleOption === CUSTOM_ROLE_VALUE && (
              <input
                type="text"
                value={customRole}
                onChange={(e) => {
                  setCustomRole(e.target.value);
                  setValidationError(null);
                }}
                disabled={isLoading}
                placeholder="Enter custom role title (e.g. Cloud Support Intern)"
                className="input-pill mt-2.5 w-full px-4 py-2.5 text-sm sm:text-base"
              />
            )}
          </div>

          <div>
            <span className="flex items-center gap-2 text-sm font-semibold text-white mb-2">
              <Gauge className="h-4 w-4 text-[var(--accent-yellow)]" />
              <span>Your current experience level</span>
            </span>
            <div className="grid grid-cols-3 gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-input)] p-1">
              {(["Beginner", "Intermediate", "Advanced"] as ExperienceLevel[]).map(
                (level) => (
                  <button
                    key={level}
                    type="button"
                    onClick={() => setExperienceLevel(level)}
                    disabled={isLoading}
                    className={`rounded-full py-2 px-2 text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap ${
                      experienceLevel === level
                        ? "bg-gradient-to-r from-[var(--accent-aqua)] to-[var(--accent-sky)] text-[var(--bg-dark-ink)] shadow-sm"
                        : "text-[var(--text-secondary)] hover:text-white"
                    }`}
                  >
                    {level}
                  </button>
                )
              )}
            </div>
          </div>
        </div>

        {validationError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-2xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-4 py-3 text-sm text-[var(--status-danger-text)]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-coral)]" />
            <span>{validationError}</span>
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleAnalyze}
              disabled={isLoading}
              className="btn-primary-pill inline-flex min-h-[44px] items-center justify-center gap-2 px-6 py-2.5 text-sm cursor-pointer whitespace-nowrap shrink-0"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Analyzing skill gap...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>Analyze</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleUseSample}
              disabled={isLoading}
              className="btn-secondary-pill inline-flex min-h-[44px] items-center justify-center px-5 py-2.5 text-sm cursor-pointer whitespace-nowrap shrink-0"
            >
              Fill sample skills
            </button>
          </div>

          <button
            type="button"
            onClick={handleClear}
            disabled={isLoading || (skills.length === 0 && !skillInput && !result)}
            className="btn-ghost-pill inline-flex min-h-[44px] items-center gap-1.5 px-4 py-2.5 text-sm font-semibold cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <Trash2 className="h-4 w-4" />
            <span>Clear</span>
          </button>
        </div>
      </div>

      {/* API Error */}
      {apiError && !isLoading && (
        <div
          role="alert"
          className="mt-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-2xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-5 text-[var(--status-danger-text)]"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-coral)]" />
            <div>
              <h2 className="text-base font-bold text-white">Unable to analyze right now</h2>
              <p className="mt-1 text-sm">{apiError}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleAnalyze}
            className="btn-primary-pill inline-flex min-h-[40px] items-center gap-2 px-5 py-2 text-sm cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw className="h-4 w-4" />
            <span>Try again</span>
          </button>
        </div>
      )}

      {/* Results */}
      {result && !isLoading && (
        <div ref={resultsRef} className="mt-8 space-y-6 animate-fade-slide-up">
          <article className="glass-card p-6 sm:p-8">
            <div className="flex flex-col sm:flex-row sm:items-center gap-6">
              <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
                <svg className="h-28 w-28 -rotate-90" viewBox="0 0 112 112" aria-hidden="true">
                  <circle
                    cx="56"
                    cy="56"
                    r={circleRadius}
                    fill="none"
                    strokeWidth="10"
                    style={{ stroke: "var(--chart-track)" }}
                  />
                  <circle
                    cx="56"
                    cy="56"
                    r={circleRadius}
                    fill="none"
                    strokeWidth="10"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeDashoffset}
                    style={{ stroke: scoreMeta.strokeColor }}
                    className="transition-all duration-500"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-mono text-2xl font-bold text-white tabular-nums">
                    {score}%
                  </span>
                  <span className="text-[11px] font-medium text-[var(--text-muted)]">
                    Readiness
                  </span>
                </div>
              </div>

              <div className="flex-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="text-xl sm:text-2xl font-extrabold text-white">
                    Readiness for {resolvedTargetRole}
                  </h2>
                  <span className={`text-sm font-bold ${scoreMeta.colorClass}`}>
                    · {scoreMeta.text}
                  </span>
                </div>
                <p className="mt-2.5 text-base text-[var(--text-secondary)] leading-relaxed">
                  {result.summary}
                </p>

                {onCreateRoadmap && result.missingSkills.length > 0 && (
                  <div className="mt-4">
                    <button
                      type="button"
                      onClick={() =>
                        onCreateRoadmap(
                          resolvedTargetRole,
                          result.missingSkills.map((s) => s.name)
                        )
                      }
                      className="btn-primary-pill inline-flex min-h-[42px] items-center gap-2 px-5 py-2 text-sm cursor-pointer whitespace-nowrap"
                    >
                      <span>Create Learning Roadmap</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </article>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <article className="glass-card p-6">
              <div className="flex items-center justify-between gap-2 mb-4">
                <h3 className="text-lg font-bold text-white">
                  <span aria-hidden="true" className="mr-2">
                    ✅
                  </span>
                  Skills you have
                </h3>
                <span className="font-mono text-xs text-[var(--accent-mint)] tabular-nums">
                  {result.matchedSkills.length} matched
                </span>
              </div>

              {result.matchedSkills.length === 0 ? (
                <p className="text-sm text-[var(--text-secondary)]">
                  None of your listed skills directly match the core role requirements yet—everyone starts somewhere!
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {result.matchedSkills.map((skill, idx) => (
                    <li
                      key={`${skill}-${idx}`}
                      className="flex items-center gap-2.5 rounded-2xl border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-4 py-2.5 text-sm font-semibold text-[var(--status-success-text)]"
                    >
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--accent-mint)]" />
                      <span>{skill}</span>
                    </li>
                  ))}
                </ul>
              )}
            </article>

            <article className="glass-card p-6">
              <div className="flex items-center justify-between gap-2 mb-4">
                <h3 className="text-lg font-bold text-white">
                  <span aria-hidden="true" className="mr-2">
                    🎯
                  </span>
                  Skills to learn
                </h3>
                <span className="font-mono text-xs text-[var(--accent-aqua)] tabular-nums">
                  {result.missingSkills.length} to build
                </span>
              </div>

              {result.missingSkills.length === 0 ? (
                <p className="text-sm text-[var(--text-secondary)]">
                  You already cover the core skills for this role! Consider focusing on projects and interview prep.
                </p>
              ) : (
                <div className="space-y-3">
                  {result.missingSkills.map((item, idx) => {
                    const style = getImportanceBadge(item.importance);
                    return (
                      <div
                        key={`${item.name}-${idx}`}
                        className={`rounded-2xl border p-4 ${style.card}`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-base font-bold text-white">
                            {item.name}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-bold whitespace-nowrap shrink-0 ${style.badge}`}
                          >
                            {style.label}
                          </span>
                        </div>
                        <p className="mt-1.5 text-sm text-[var(--text-secondary)] leading-relaxed">
                          {item.reason}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </article>
          </div>
        </div>
      )}
    </section>
  );
}
