import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  BookOpen,
  Briefcase,
  Calendar,
  ChevronDown,
  ChevronUp,
  Clock,
  FolderGit2,
  GraduationCap,
  Layers,
  Loader2,
  Printer,
  RefreshCw,
  Sparkles,
  Trash2,
} from "lucide-react";
import type {
  LearningRoadmapResult,
  LearningStyle,
  RoadmapPrefill,
} from "../types/careerTools";

const STORAGE_KEY = "jobdecoder_learning_roadmap_v1";

interface SavedRoadmapState {
  targetRole: string;
  missingSkillsText: string;
  hoursPerWeek: number;
  totalWeeks: number;
  learningStyle: LearningStyle;
  roadmap: LearningRoadmapResult | null;
  checkedTasks: Record<string, boolean>;
}

interface LearningRoadmapProps {
  prefill: RoadmapPrefill | null;
  onConsumePrefill?: () => void;
}

function loadSavedState(): SavedRoadmapState | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as SavedRoadmapState;
  } catch {
    return null;
  }
}

function saveState(state: SavedRoadmapState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private-mode errors safely
  }
}

function getTaskKey(phaseIndex: number, taskIndex: number): string {
  return `p${phaseIndex}-t${taskIndex}`;
}

export function LearningRoadmap({ prefill, onConsumePrefill }: LearningRoadmapProps) {
  const initialSaved = loadSavedState();

  const [targetRole, setTargetRole] = useState(
    prefill?.targetRole || initialSaved?.targetRole || ""
  );
  const [missingSkillsText, setMissingSkillsText] = useState(
    prefill?.missingSkills.length
      ? prefill.missingSkills.join(", ")
      : initialSaved?.missingSkillsText || ""
  );
  const [hoursPerWeek, setHoursPerWeek] = useState<number>(
    initialSaved?.hoursPerWeek || 8
  );
  const [totalWeeks, setTotalWeeks] = useState<number>(
    initialSaved?.totalWeeks || 8
  );
  const [learningStyle, setLearningStyle] = useState<LearningStyle>(
    initialSaved?.learningStyle || "Mixed"
  );
  const [roadmap, setRoadmap] = useState<LearningRoadmapResult | null>(
    initialSaved?.roadmap || null
  );
  const [checkedTasks, setCheckedTasks] = useState<Record<string, boolean>>(
    initialSaved?.checkedTasks || {}
  );
  const [openPhases, setOpenPhases] = useState<Record<number, boolean>>({});

  const [validationError, setValidationError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const resultsRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (prefill) {
      setTargetRole(prefill.targetRole);
      setMissingSkillsText(prefill.missingSkills.join(", "));
      setValidationError(null);
      setApiError(null);
      onConsumePrefill?.();
    }
  }, [prefill, onConsumePrefill]);

  useEffect(() => {
    saveState({
      targetRole,
      missingSkillsText,
      hoursPerWeek,
      totalWeeks,
      learningStyle,
      roadmap,
      checkedTasks,
    });
  }, [
    targetRole,
    missingSkillsText,
    hoursPerWeek,
    totalWeeks,
    learningStyle,
    roadmap,
    checkedTasks,
  ]);

  const parsedMissingSkills = missingSkillsText
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const generateRoadmap = async () => {
    if (!targetRole.trim() || targetRole.trim().length < 2) {
      setValidationError("Please enter a target job role.");
      return;
    }

    if (parsedMissingSkills.length === 0) {
      setValidationError(
        "Please enter at least one skill you want to learn (comma-separated)."
      );
      return;
    }

    if (!Number.isFinite(hoursPerWeek) || hoursPerWeek < 1 || hoursPerWeek > 60) {
      setValidationError("Please choose between 1 and 60 study hours per week.");
      return;
    }

    setValidationError(null);
    setApiError(null);
    setIsLoading(true);

    try {
      const response = await fetch("/api/learning-roadmap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetRole: targetRole.trim(),
          missingSkills: parsedMissingSkills,
          hoursPerWeek,
          totalWeeks,
          learningStyle,
        }),
      });

      const data = (await response.json()) as {
        roadmap?: LearningRoadmapResult;
        error?: string;
      };

      if (!response.ok || !data.roadmap) {
        throw new Error(
          data.error || "We couldn't generate your learning roadmap right now."
        );
      }

      setRoadmap(data.roadmap);
      setCheckedTasks({});
      const initialOpen: Record<number, boolean> = {};
      data.roadmap.phases.forEach((_, idx) => {
        initialOpen[idx] = true;
      });
      setOpenPhases(initialOpen);

      window.setTimeout(() => {
        resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 80);
    } catch (err) {
      setApiError(
        err instanceof Error
          ? err.message
          : "Something went wrong while building your roadmap."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const toggleTask = (key: string) => {
    setCheckedTasks((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const togglePhase = (index: number) => {
    setOpenPhases((prev) => ({
      ...prev,
      [index]: !(prev[index] ?? true),
    }));
  };

  const handleClearRoadmap = () => {
    setRoadmap(null);
    setCheckedTasks({});
    setApiError(null);
    setValidationError(null);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  const totalTasks = roadmap
    ? roadmap.phases.reduce((sum, p) => sum + p.topics.length + 1, 0)
    : 0;
  const completedTasks = roadmap
    ? roadmap.phases.reduce((sum, p, phaseIdx) => {
        const topicDone = p.topics.filter((_, topicIdx) =>
          Boolean(checkedTasks[getTaskKey(phaseIdx, topicIdx)])
        ).length;
        const projectDone = checkedTasks[getTaskKey(phaseIdx, p.topics.length)]
          ? 1
          : 0;
        return sum + topicDone + projectDone;
      }, 0)
    : 0;
  const progressPercent =
    totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  return (
    <section className="mx-auto max-w-5xl pt-8 pb-16 sm:pt-10">
      <div className="mb-7 print:hidden">
        <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl [text-wrap:balance]">
          Generate Your <span className="text-gradient-aqua">Career Roadmap</span>
        </h1>
        <p className="mt-2.5 text-sm sm:text-base text-[var(--text-secondary)] max-w-2xl leading-relaxed">
          Turn missing skills into a week-by-week study schedule fitted to your weekly hours and favorite way of learning.
        </p>
      </div>

      {/* Form Card (hidden when printing) */}
      <div className="glass-card p-5 sm:p-7 space-y-5 print:hidden">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div>
            <label
              htmlFor="roadmap-target-role"
              className="flex items-center gap-2 text-sm font-semibold text-white mb-2"
            >
              <Briefcase className="h-4 w-4 text-[var(--accent-aqua)]" />
              <span>Target role</span>
            </label>
            <input
              id="roadmap-target-role"
              type="text"
              value={targetRole}
              onChange={(e) => {
                setTargetRole(e.target.value);
                setValidationError(null);
              }}
              disabled={isLoading}
              placeholder="e.g. Junior Web Developer Intern"
              className="input-pill w-full px-4 py-2.5 text-sm sm:text-base"
            />
          </div>

          <div>
            <label
              htmlFor="roadmap-hours"
              className="flex items-center gap-2 text-sm font-semibold text-white mb-2"
            >
              <Clock className="h-4 w-4 text-[var(--accent-yellow)]" />
              <span>Available time per week (hours)</span>
            </label>
            <div className="flex items-center gap-2">
              <input
                id="roadmap-hours"
                type="number"
                min={1}
                max={60}
                value={hoursPerWeek}
                onChange={(e) => setHoursPerWeek(Number(e.target.value) || 1)}
                disabled={isLoading}
                className="input-pill w-24 px-3.5 py-2.5 font-mono text-sm sm:text-base tabular-nums"
              />
              <div className="flex flex-wrap gap-1.5">
                {[5, 8, 12, 20].map((hrs) => (
                  <button
                    key={hrs}
                    type="button"
                    onClick={() => setHoursPerWeek(hrs)}
                    disabled={isLoading}
                    className={`rounded-full border px-3 py-1.5 font-mono text-xs font-bold tabular-nums cursor-pointer transition-all ${
                      hoursPerWeek === hrs
                        ? "border-[var(--border-active)] bg-[rgba(155,232,245,0.18)] text-[var(--accent-aqua)]"
                        : "border-[var(--border-subtle)] bg-white/5 text-[var(--text-secondary)] hover:text-white"
                    }`}
                  >
                    {hrs}h
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div>
          <label
            htmlFor="roadmap-skills"
            className="flex items-center gap-2 text-sm font-semibold text-white mb-2"
          >
            <Layers className="h-4 w-4 text-[var(--accent-aqua)]" />
            <span>Skills to learn (comma-separated)</span>
          </label>
          <textarea
            id="roadmap-skills"
            rows={2}
            value={missingSkillsText}
            onChange={(e) => {
              setMissingSkillsText(e.target.value);
              setValidationError(null);
            }}
            disabled={isLoading}
            placeholder="e.g. React, REST APIs, TypeScript, Unit Testing"
            className="input-glass w-full px-4 py-2.5 text-sm sm:text-base"
          />
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div>
            <span className="flex items-center gap-2 text-sm font-semibold text-white mb-2">
              <Calendar className="h-4 w-4 text-[var(--accent-coral)]" />
              <span>Preferred duration</span>
            </span>
            <div className="grid grid-cols-3 gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-input)] p-1">
              {[4, 8, 12].map((weeks) => (
                <button
                  key={weeks}
                  type="button"
                  onClick={() => setTotalWeeks(weeks)}
                  disabled={isLoading}
                  className={`rounded-full py-2 px-2 text-xs sm:text-sm font-bold tabular-nums transition-all cursor-pointer ${
                    totalWeeks === weeks
                      ? "bg-gradient-to-r from-[var(--accent-aqua)] to-[var(--accent-sky)] text-[var(--bg-dark-ink)] shadow-sm"
                      : "text-[var(--text-secondary)] hover:text-white"
                  }`}
                >
                  {weeks} weeks
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="flex items-center gap-2 text-sm font-semibold text-white mb-2">
              <GraduationCap className="h-4 w-4 text-[var(--accent-pink)]" />
              <span>Learning style</span>
            </span>
            <div className="grid grid-cols-4 gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-input)] p-1">
              {(["Videos", "Reading", "Projects", "Mixed"] as LearningStyle[]).map(
                (style) => (
                  <button
                    key={style}
                    type="button"
                    onClick={() => setLearningStyle(style)}
                    disabled={isLoading}
                    className={`rounded-full py-2 px-1.5 text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                      learningStyle === style
                        ? "bg-gradient-to-r from-[var(--accent-aqua)] to-[var(--accent-sky)] text-[var(--bg-dark-ink)] shadow-sm"
                        : "text-[var(--text-secondary)] hover:text-white"
                    }`}
                  >
                    {style}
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

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="button"
            onClick={generateRoadmap}
            disabled={isLoading}
            className="btn-primary-pill inline-flex min-h-[44px] items-center justify-center gap-2 px-6 py-2.5 text-sm cursor-pointer whitespace-nowrap"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Building roadmap...</span>
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                <span>{roadmap ? "Regenerate" : "Generate My Roadmap"}</span>
              </>
            )}
          </button>

          {roadmap && (
            <button
              type="button"
              onClick={handleClearRoadmap}
              disabled={isLoading}
              className="btn-ghost-pill inline-flex min-h-[44px] items-center gap-1.5 px-4 py-2 text-sm font-semibold cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="h-4 w-4" />
              <span>Clear saved roadmap</span>
            </button>
          )}
        </div>
      </div>

      {/* API Error */}
      {apiError && !isLoading && (
        <div
          role="alert"
          className="mt-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-2xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-5 text-[var(--status-danger-text)] print:hidden"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-coral)]" />
            <div>
              <h2 className="text-base font-bold text-white">Unable to build roadmap right now</h2>
              <p className="mt-1 text-sm">{apiError}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={generateRoadmap}
            className="btn-primary-pill inline-flex min-h-[40px] items-center gap-2 px-5 py-2 text-sm cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw className="h-4 w-4" />
            <span>Try again</span>
          </button>
        </div>
      )}

      {/* Roadmap Timeline & Progress */}
      {roadmap && !isLoading && (
        <div ref={resultsRef} className="mt-8 space-y-6 animate-fade-slide-up">
          <article className="glass-card p-6 sm:p-8">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
              <div>
                <h2 className="text-2xl font-extrabold text-white">
                  {roadmap.targetRole} Study Plan
                </h2>
                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs sm:text-sm text-[var(--accent-aqua)] font-mono tabular-nums">
                  <span>{roadmap.totalWeeks} weeks</span>
                  <span aria-hidden="true">·</span>
                  <span>{roadmap.hoursPerWeek} hrs/week</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-sans text-[var(--text-secondary)]">
                    {roadmap.learningStyle} style
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 print:hidden">
                <button
                  type="button"
                  onClick={generateRoadmap}
                  className="btn-secondary-pill inline-flex min-h-[40px] items-center gap-1.5 px-4 py-2 text-xs sm:text-sm cursor-pointer whitespace-nowrap"
                >
                  <RefreshCw className="h-4 w-4 text-[var(--accent-aqua)]" />
                  <span>Regenerate</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="btn-primary-pill inline-flex min-h-[40px] items-center gap-1.5 px-4 py-2 text-xs sm:text-sm cursor-pointer whitespace-nowrap"
                >
                  <Printer className="h-4 w-4" />
                  <span>Download as PDF/Print</span>
                </button>
              </div>
            </div>

            <p className="mt-4 text-base text-[var(--text-secondary)] leading-relaxed">
              {roadmap.overview}
            </p>

            <div className="mt-6 border-t border-[var(--border-subtle)] pt-5">
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="font-semibold text-[var(--text-secondary)]">
                  Saved progress (persists automatically)
                </span>
                <span className="font-mono font-bold text-[var(--accent-aqua)] tabular-nums">
                  {completedTasks} of {totalTasks} completed – {progressPercent}%
                </span>
              </div>
              <div
                className="mt-2.5 h-3 w-full overflow-hidden rounded-full bg-[var(--chart-track)]"
                role="progressbar"
                aria-valuenow={progressPercent}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[var(--accent-aqua)] to-[var(--accent-sky)] transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>
          </article>

          <div className="relative space-y-4">
            {roadmap.phases.map((phase, phaseIdx) => {
              const isOpen = openPhases[phaseIdx] ?? true;
              const phaseTotal = phase.topics.length + 1;
              const phaseDone =
                phase.topics.filter((_, tIdx) =>
                  Boolean(checkedTasks[getTaskKey(phaseIdx, tIdx)])
                ).length +
                (checkedTasks[getTaskKey(phaseIdx, phase.topics.length)] ? 1 : 0);

              return (
                <div
                  key={`${phase.weekLabel}-${phaseIdx}`}
                  className="glass-card overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => togglePhase(phaseIdx)}
                    aria-expanded={isOpen}
                    className="flex w-full items-center justify-between gap-4 bg-white/6 px-5 py-4 text-left hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[var(--accent-aqua)] to-[var(--accent-sky)] font-mono text-sm font-extrabold text-[var(--bg-dark-ink)] tabular-nums">
                        {phaseIdx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[var(--accent-aqua)] tabular-nums">
                          <span className="font-bold">{phase.weekLabel}</span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 text-[var(--text-secondary)]">
                            <Clock className="h-3.5 w-3.5" />
                            {phase.estimatedHours} hrs
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="text-[var(--text-secondary)]">
                            {phaseDone}/{phaseTotal} done
                          </span>
                        </div>
                        <h3 className="text-base sm:text-lg font-bold text-white mt-0.5">
                          {phase.title}
                        </h3>
                      </div>
                    </div>

                    <span className="print:hidden shrink-0 text-[var(--accent-aqua)]">
                      {isOpen ? (
                        <ChevronUp className="h-5 w-5" />
                      ) : (
                        <ChevronDown className="h-5 w-5" />
                      )}
                    </span>
                  </button>

                  {isOpen && (
                    <div className="p-5 sm:p-6 space-y-5 border-t border-[var(--border-subtle)]">
                      <div>
                        <div className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-2.5">
                          Topics &amp; Tasks
                        </div>
                        <ul className="divide-y divide-[var(--border-subtle)] rounded-2xl border border-[var(--border-subtle)] bg-white/4 overflow-hidden">
                          {phase.topics.map((topic, topicIdx) => {
                            const key = getTaskKey(phaseIdx, topicIdx);
                            const checked = Boolean(checkedTasks[key]);
                            return (
                              <li key={key}>
                                <label
                                  htmlFor={`roadmap-${key}`}
                                  className="flex min-h-[46px] cursor-pointer items-start gap-3 px-4 py-3 hover:bg-white/6 transition-colors"
                                >
                                  <input
                                    id={`roadmap-${key}`}
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => toggleTask(key)}
                                    className="mt-1 h-4 w-4 shrink-0 rounded border-[var(--border-glass)] accent-[var(--accent-aqua)] cursor-pointer"
                                  />
                                  <span
                                    className={`text-sm sm:text-base leading-snug ${
                                      checked
                                        ? "line-through text-[var(--text-muted)] opacity-60"
                                        : "text-white font-medium"
                                    }`}
                                  >
                                    {topic}
                                  </span>
                                </label>
                              </li>
                            );
                          })}
                        </ul>
                      </div>

                      {(() => {
                        const projectKey = getTaskKey(phaseIdx, phase.topics.length);
                        const projectChecked = Boolean(checkedTasks[projectKey]);
                        return (
                          <label
                            htmlFor={`roadmap-${projectKey}`}
                            className="flex cursor-pointer items-start gap-3 rounded-2xl border border-[var(--border-glass)] bg-[rgba(155,232,245,0.1)] p-4 hover:bg-[rgba(155,232,245,0.15)] transition-colors"
                          >
                            <input
                              id={`roadmap-${projectKey}`}
                              type="checkbox"
                              checked={projectChecked}
                              onChange={() => toggleTask(projectKey)}
                              className="mt-1 h-4 w-4 shrink-0 rounded border-[var(--border-glass)] accent-[var(--accent-aqua)] cursor-pointer"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--accent-aqua)]">
                                <FolderGit2 className="h-3.5 w-3.5" />
                                <span>Hands-on Mini Project</span>
                              </div>
                              <p
                                className={`mt-1 text-sm sm:text-base leading-relaxed ${
                                  projectChecked
                                    ? "line-through text-[var(--text-muted)] opacity-60"
                                    : "text-white font-medium"
                                }`}
                              >
                                {phase.miniProject}
                              </p>
                            </div>
                          </label>
                        );
                      })()}

                      <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)] pt-1">
                        <BookOpen className="h-3.5 w-3.5 shrink-0 text-[var(--accent-aqua)]" />
                        <span className="font-bold text-white">
                          Recommended resources:
                        </span>
                        <span>{phase.recommendedResourceTypes.join(" · ")}</span>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
