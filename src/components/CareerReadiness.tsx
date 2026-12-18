import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  HelpCircle,
  RefreshCw,
  RotateCcw,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import type { AppPage } from "./Header";
import type {
  NextBestAction,
  ProgressState,
  ReadinessSnapshot,
  SavedProject,
} from "../types/growthTools";
import {
  awardXP,
  getLevelInfo,
  getLocalDateString,
  getProgressState,
} from "../utils/progressStore";
import { EmptyStateIllustration } from "./ThemeIllustrations";

const HISTORY_STORAGE_KEY = "jobdecoder_readiness_history_v1";

interface CategoryMetric {
  id: "skill-gap" | "roadmap" | "resume-matcher" | "projects" | "skill-quest";
  label: string;
  baseWeight: number;
  normalizedWeight: number;
  score: number | null;
  detail: string;
  actionLabel: string;
}

interface CareerReadinessProps {
  onNavigate: (page: AppPage) => void;
}

function getStatusBadge(score: number) {
  if (score >= 75) {
    return {
      label: "Strong",
      classes:
        "bg-[var(--status-success-bg)] text-[var(--accent-mint)] border-[var(--status-success-border)]",
    };
  }
  if (score >= 45) {
    return {
      label: "Good",
      classes:
        "bg-[rgba(155,232,245,0.14)] text-[var(--accent-aqua)] border-[var(--border-glass)]",
    };
  }
  return {
    label: "Needs work",
    classes:
      "bg-[var(--status-warn-bg)] text-[var(--accent-yellow)] border-[var(--status-warn-border)]",
  };
}

function loadHistory(): ReadinessSnapshot[] {
  try {
    const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ReadinessSnapshot[]).slice(-30) : [];
  } catch {
    return [];
  }
}

function saveDailySnapshot(score: number): ReadinessSnapshot[] {
  const today = getLocalDateString();
  const current = loadHistory();
  const existingIdx = current.findIndex((item) => item.date === today);
  const next = [...current];
  if (existingIdx >= 0) {
    next[existingIdx] = { date: today, score };
  } else {
    next.push({ date: today, score });
  }
  const trimmed = next.slice(-30);
  try {
    window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // ignore storage errors
  }
  return trimmed;
}

function buildRuleBasedFallback(categories: CategoryMetric[]): NextBestAction[] {
  const actions: NextBestAction[] = [];

  const missingFirst = categories.find((c) => c.score === null);
  if (missingFirst) {
    actions.push({
      title: `Add data in ${missingFirst.label}`,
      reason: "Completing this section gives you a more accurate overall readiness score.",
      targetPage: missingFirst.id,
    });
  }

  const lowestScored = [...categories]
    .filter((c) => c.score !== null)
    .sort((a, b) => (a.score ?? 0) - (b.score ?? 0))[0];

  if (lowestScored) {
    actions.push({
      title: `Boost your ${lowestScored.label} score (currently ${lowestScored.score}%)`,
      reason: "Focusing on your lowest category lifts your overall readiness fastest.",
      targetPage: lowestScored.id,
    });
  }

  actions.push({
    title: "Complete a quick Skill Quest quiz",
    reason: "Practicing short quizzes reinforces core skills and builds your daily streak.",
    targetPage: "skill-quest",
  });

  return actions.slice(0, 3);
}

export function CareerReadiness({ onNavigate }: CareerReadinessProps) {
  const [showFormula, setShowFormula] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [history, setHistory] = useState<ReadinessSnapshot[]>(() => loadHistory());

  const [aiActions, setAiActions] = useState<NextBestAction[]>([]);
  const [actionsLoading, setActionsLoading] = useState(false);
  const [actionsError, setActionsError] = useState<string | null>(null);
  const [milestoneBanner, setMilestoneBanner] = useState<string | null>(null);

  const rawMetrics = useMemo(() => {
    let targetRole = "";
    let skillGapScore: number | null = null;
    let missingCount = 0;

    try {
      const gapRaw = window.localStorage.getItem("jobdecoder_skill_gap_v1");
      if (gapRaw) {
        const parsed = JSON.parse(gapRaw) as {
          targetRole?: string;
          readinessScore?: number;
          missingSkills?: unknown[];
        };
        if (typeof parsed.readinessScore === "number") {
          skillGapScore = Math.max(0, Math.min(100, Math.round(parsed.readinessScore)));
        }
        if (parsed.targetRole) targetRole = parsed.targetRole;
        if (Array.isArray(parsed.missingSkills)) {
          missingCount = parsed.missingSkills.length;
        }
      }
    } catch {
      // ignore
    }

    let roadmapScore: number | null = null;
    let roadmapDetail = "No roadmap created yet";
    try {
      const rmRaw = window.localStorage.getItem("jobdecoder_learning_roadmap_v1");
      if (rmRaw) {
        const rm = JSON.parse(rmRaw) as {
          roadmap?: { phases?: Array<{ topics?: string[] }> };
          checkedTasks?: Record<string, boolean>;
        };
        const phases = rm.roadmap?.phases;
        if (Array.isArray(phases) && phases.length > 0) {
          const total = phases.reduce(
            (sum, p) => sum + (Array.isArray(p.topics) ? p.topics.length : 0) + 1,
            0
          );
          const done = Object.values(rm.checkedTasks || {}).filter(Boolean).length;
          roadmapScore = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0;
          roadmapDetail = `${done} of ${total} roadmap tasks completed`;
        }
      }
    } catch {
      // ignore
    }

    let resumeScore: number | null = null;
    try {
      const resRaw = window.localStorage.getItem("jobdecoder_resume_match_metric_v1");
      if (resRaw) {
        const parsed = JSON.parse(resRaw) as { matchPercentage?: number };
        if (typeof parsed.matchPercentage === "number") {
          resumeScore = Math.max(0, Math.min(100, Math.round(parsed.matchPercentage)));
        }
      }
    } catch {
      // ignore
    }

    let projectScore: number | null = null;
    let projectDetail = "No saved or completed projects yet";
    try {
      const projRaw = window.localStorage.getItem("jobdecoder_projects_v1");
      if (projRaw) {
        const projects = JSON.parse(projRaw) as SavedProject[];
        if (Array.isArray(projects) && projects.length > 0) {
          const completed = projects.filter((p) => p.status === "completed").length;
          const started = projects.filter((p) => p.status === "started").length;
          projectScore = Math.min(100, completed * 50 + started * 25 + 15);
          projectDetail = `${completed} completed · ${started} in progress`;
        }
      }
    } catch {
      // ignore
    }

    let questScore: number | null = null;
    let questDetail = "Complete a Skill Quest quiz to track practice";
    try {
      const progress: ProgressState = getProgressState();
      if (progress.xp > 0 || progress.quizzesCompleted > 0) {
        const lvl = getLevelInfo(progress.xp);
        questScore = Math.min(
          100,
          progress.quizzesCompleted * 20 + progress.streak * 8 + lvl.level * 8
        );
        questDetail = `Level ${lvl.level} · ${progress.streak}d streak · ${progress.quizzesCompleted} quizzes`;
      }
    } catch {
      // ignore
    }

    const baseCategories: Array<Omit<CategoryMetric, "normalizedWeight">> = [
      {
        id: "skill-gap",
        label: "Skill Gap Analyzer",
        baseWeight: 30,
        score: skillGapScore,
        detail:
          skillGapScore !== null
            ? `${skillGapScore}% match · ${missingCount} skills to learn`
            : "Run Skill Gap Analyzer to score your current skills",
        actionLabel: "Open Skill Gap Analyzer",
      },
      {
        id: "roadmap",
        label: "Learning Roadmap",
        baseWeight: 25,
        score: roadmapScore,
        detail: roadmapDetail,
        actionLabel: "Open Learning Roadmap",
      },
      {
        id: "resume-matcher",
        label: "Resume Matcher",
        baseWeight: 20,
        score: resumeScore,
        detail:
          resumeScore !== null
            ? `Last resume match score: ${resumeScore}%`
            : "Compare your resume against a job description",
        actionLabel: "Open Resume Matcher",
      },
      {
        id: "projects",
        label: "Project Portfolio",
        baseWeight: 15,
        score: projectScore,
        detail: projectDetail,
        actionLabel: "Open Project Ideas",
      },
      {
        id: "skill-quest",
        label: "Skill Quest Practice",
        baseWeight: 10,
        score: questScore,
        detail: questDetail,
        actionLabel: "Open Skill Quest",
      },
    ];

    const activeWeightSum = baseCategories
      .filter((c) => c.score !== null)
      .reduce((sum, c) => sum + c.baseWeight, 0);

    const categories: CategoryMetric[] = baseCategories.map((c) => ({
      ...c,
      normalizedWeight:
        c.score !== null && activeWeightSum > 0
          ? Math.round((c.baseWeight / activeWeightSum) * 100)
          : 0,
    }));

    const overallScore =
      activeWeightSum > 0
        ? Math.round(
            baseCategories.reduce((sum, c) => {
              if (c.score === null) return sum;
              return sum + c.score * (c.baseWeight / activeWeightSum);
            }, 0)
          )
        : 0;

    return {
      targetRole,
      categories,
      overallScore,
      hasAnyData: activeWeightSum > 0,
    };
  }, []);

  useEffect(() => {
    if (!rawMetrics.hasAnyData) return;
    const updated = saveDailySnapshot(rawMetrics.overallScore);
    setHistory(updated);

    const milestones = [90, 75, 50, 25];
    const hit = milestones.find((m) => rawMetrics.overallScore >= m);
    if (hit) {
      setMilestoneBanner(`Milestone reached: You crossed ${hit}% overall readiness!`);
      try {
        if (typeof awardXP === "function") {
          awardXP(35, `Readiness milestone ${hit}%`, `readiness_milestone_${hit}`);
        }
      } catch {
        // ignore if progress module unavailable
      }
    }
  }, [rawMetrics.hasAnyData, rawMetrics.overallScore]);

  const fetchNextBestActions = async () => {
    setActionsLoading(true);
    setActionsError(null);
    try {
      const response = await fetch("/api/readiness-actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          overallScore: rawMetrics.overallScore,
          targetRole: rawMetrics.targetRole,
          categories: rawMetrics.categories.map((c) => ({
            name: c.label,
            score: c.score,
            detail: c.detail,
          })),
        }),
      });

      const data = (await response.json()) as {
        actions?: NextBestAction[];
        error?: string;
      };

      if (!response.ok || !Array.isArray(data.actions) || data.actions.length === 0) {
        throw new Error(data.error || "Using smart local suggestions.");
      }

      setAiActions(data.actions);
    } catch {
      setActionsError("Showing offline suggestions (AI refresh unavailable right now).");
      setAiActions(buildRuleBasedFallback(rawMetrics.categories));
    } finally {
      setActionsLoading(false);
    }
  };

  useEffect(() => {
    if (rawMetrics.hasAnyData) {
      void fetchNextBestActions();
    } else {
      setAiActions(buildRuleBasedFallback(rawMetrics.categories));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleResetHistory = () => {
    try {
      window.localStorage.removeItem(HISTORY_STORAGE_KEY);
    } catch {
      // ignore
    }
    setHistory([]);
    setConfirmReset(false);
  };

  const score = rawMetrics.overallScore;
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (score / 100) * circumference;

  const radarCenter = 110;
  const radarRadius = 78;
  const radarPoints = rawMetrics.categories.map((cat, idx) => {
    const angle = (Math.PI * 2 * idx) / 5 - Math.PI / 2;
    const valueRatio = (cat.score ?? 0) / 100;
    const x = radarCenter + Math.cos(angle) * radarRadius * valueRatio;
    const y = radarCenter + Math.sin(angle) * radarRadius * valueRatio;
    const labelX = radarCenter + Math.cos(angle) * (radarRadius + 22);
    const labelY = radarCenter + Math.sin(angle) * (radarRadius + 22);
    const outerX = radarCenter + Math.cos(angle) * radarRadius;
    const outerY = radarCenter + Math.sin(angle) * radarRadius;
    return { cat, x, y, labelX, labelY, outerX, outerY };
  });

  const radarPolygon = radarPoints.map((p) => `${p.x},${p.y}`).join(" ");

  return (
    <section className="mx-auto max-w-5xl pt-8 pb-16 sm:pt-10 space-y-6">
      <div className="mb-4">
        <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl [text-wrap:balance]">
          Career Readiness <span className="text-gradient-aqua">Dashboard</span>
        </h1>
        <p className="mt-2.5 text-sm sm:text-base text-[var(--text-secondary)] max-w-2xl leading-relaxed">
          Your overall job preparation score combined across skill analysis, roadmap progress, resume match, projects, and practice quizzes.
        </p>
      </div>

      {milestoneBanner && (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-[var(--border-glass)] bg-[rgba(155,232,245,0.14)] px-5 py-3 text-sm font-bold text-[var(--accent-aqua)]">
          <Sparkles className="h-4 w-4 shrink-0" />
          <span>{milestoneBanner}</span>
        </div>
      )}

      {/* Overall Score + Radar Chart */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <article className="glass-card p-6 sm:p-8 flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row items-center gap-6">
            <div className="relative flex h-36 w-36 shrink-0 items-center justify-center">
              <svg className="h-36 w-36 -rotate-90" viewBox="0 0 136 136" aria-hidden="true">
                <circle
                  cx="68"
                  cy="68"
                  r={radius}
                  fill="none"
                  strokeWidth="12"
                  style={{ stroke: "var(--chart-track)" }}
                />
                <circle
                  cx="68"
                  cy="68"
                  r={radius}
                  fill="none"
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                  style={{ stroke: "var(--chart-primary)" }}
                  className="transition-all duration-500"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-mono text-3xl font-extrabold text-white tabular-nums">
                  {rawMetrics.hasAnyData ? `${score}%` : "—"}
                </span>
                <span className="text-xs font-medium text-[var(--text-muted)]">
                  Overall
                </span>
              </div>
            </div>

            <div>
              <h2 className="text-xl font-extrabold text-white">
                {rawMetrics.hasAnyData
                  ? rawMetrics.targetRole
                    ? `Readiness for ${rawMetrics.targetRole}`
                    : "Overall Readiness Score"
                  : "Start your career prep"}
              </h2>
              <p className="mt-2 text-sm text-[var(--text-secondary)] leading-relaxed">
                {rawMetrics.hasAnyData
                  ? "This score updates automatically as you complete roadmap tasks, tailor your resume, build projects, and pass Skill Quest quizzes."
                  : "Use any of the tools below—like Skill Gap Analyzer or Resume Matcher—to start tracking your readiness score."}
              </p>

              <button
                type="button"
                onClick={() => setShowFormula((v) => !v)}
                className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-[var(--accent-aqua)] hover:underline cursor-pointer"
              >
                <HelpCircle className="h-4 w-4" />
                <span>{showFormula ? "Hide formula" : "How is this calculated?"}</span>
              </button>
            </div>
          </div>

          {showFormula && (
            <div className="glass-panel mt-5 p-4 text-xs text-[var(--text-secondary)] space-y-1.5">
              <div className="font-bold text-white">Transparent Weighted Formula</div>
              <p>
                Base weights: Skill Gap (30%), Roadmap (25%), Resume Match (20%), Projects (15%), Skill Quest (10%). Categories without data yet are excluded and remaining weights re-normalize to 100%.
              </p>
              <div className="pt-1 font-mono text-[11px] text-[var(--accent-aqua)] tabular-nums">
                {rawMetrics.categories
                  .map(
                    (c) =>
                      `${c.label}: ${
                        c.score !== null
                          ? `${c.score}% × ${c.normalizedWeight}%`
                          : "No data (excluded)"
                      }`
                  )
                  .join(" · ")}
              </div>
            </div>
          )}
        </article>

        {/* Pure SVG Radar Chart Recolored via CSS Variables */}
        <article className="glass-card p-6 flex flex-col items-center justify-center">
          <div className="w-full flex items-center justify-between mb-2">
            <h2 className="text-base font-bold text-white">Category Balance</h2>
            <span className="text-xs text-[var(--text-muted)]">5 readiness pillars</span>
          </div>
          <svg
            viewBox="0 0 220 220"
            className="w-full max-w-[260px] h-auto"
            role="img"
            aria-label="Radar chart of career readiness categories"
          >
            {[0.25, 0.5, 0.75, 1].map((ring) => (
              <polygon
                key={ring}
                points={rawMetrics.categories
                  .map((_, idx) => {
                    const angle = (Math.PI * 2 * idx) / 5 - Math.PI / 2;
                    return `${radarCenter + Math.cos(angle) * radarRadius * ring},${
                      radarCenter + Math.sin(angle) * radarRadius * ring
                    }`;
                  })
                  .join(" ")}
                fill="none"
                stroke="var(--chart-grid)"
                strokeWidth="1"
              />
            ))}
            {radarPoints.map((p, i) => (
              <line
                key={i}
                x1={radarCenter}
                y1={radarCenter}
                x2={p.outerX}
                y2={p.outerY}
                stroke="var(--chart-grid)"
                strokeWidth="1"
              />
            ))}
            {rawMetrics.hasAnyData && (
              <polygon
                points={radarPolygon}
                fill="var(--chart-primary-fill)"
                stroke="var(--chart-primary)"
                strokeWidth="2"
              />
            )}
            {radarPoints.map((p) => (
              <text
                key={p.cat.id}
                x={p.labelX}
                y={p.labelY}
                textAnchor="middle"
                dominantBaseline="middle"
                className="fill-[var(--text-secondary)] text-[9px] font-bold"
              >
                {p.cat.label.split(" ")[0]}
              </text>
            ))}
          </svg>
        </article>
      </div>

      {/* Category Breakdown Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {rawMetrics.categories.map((cat) => {
          if (cat.score === null) {
            return (
              <div
                key={cat.id}
                className="glass-card flex flex-col justify-between border-dashed border-[var(--border-glass)] p-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-bold text-white">{cat.label}</h3>
                    <span className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
                      {cat.baseWeight}% weight
                    </span>
                  </div>
                  <p className="mt-2 text-xs sm:text-sm text-[var(--text-secondary)]">
                    No data yet — {cat.detail}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate(cat.id)}
                  className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-[var(--accent-aqua)] hover:underline cursor-pointer"
                >
                  <span>{cat.actionLabel}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            );
          }

          const badge = getStatusBadge(cat.score);
          return (
            <div
              key={cat.id}
              className="glass-card flex flex-col justify-between p-5 transition-transform duration-200 hover:-translate-y-0.5"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-base font-bold text-white">{cat.label}</h3>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${badge.classes}`}
                  >
                    {badge.label}
                  </span>
                </div>

                <div className="mt-3 flex items-baseline justify-between">
                  <span className="font-mono text-2xl font-extrabold text-white tabular-nums">
                    {cat.score}%
                  </span>
                  <span className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
                    Active weight: {cat.normalizedWeight}%
                  </span>
                </div>

                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--chart-track)]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[var(--accent-aqua)] to-[var(--accent-sky)] transition-all duration-300"
                    style={{ width: `${cat.score}%` }}
                  />
                </div>
                <p className="mt-2.5 text-xs text-[var(--text-secondary)]">{cat.detail}</p>
              </div>

              <button
                type="button"
                onClick={() => onNavigate(cat.id)}
                className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-[var(--accent-aqua)] hover:underline cursor-pointer"
              >
                <span>Open {cat.label}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>

      {/* Next Best Actions + 30-Day Trend */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <article className="glass-card p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="text-lg font-bold text-white">
              <span aria-hidden="true" className="mr-2">
                🚀
              </span>
              Next Best Actions
            </h2>
            <button
              type="button"
              onClick={() => void fetchNextBestActions()}
              disabled={actionsLoading}
              className="btn-secondary-pill inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs cursor-pointer disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 text-[var(--accent-aqua)] ${
                  actionsLoading ? "animate-spin" : ""
                }`}
              />
              <span>Refresh</span>
            </button>
          </div>

          {actionsError && (
            <div className="mb-3 flex items-center gap-2 text-xs text-[var(--text-muted)]">
              <AlertCircle className="h-3.5 w-3.5 shrink-0 text-[var(--accent-yellow)]" />
              <span>{actionsError}</span>
            </div>
          )}

          <div className="space-y-3">
            {aiActions.map((act, idx) => (
              <div key={idx} className="glass-panel p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-sm font-bold text-white">
                      {idx + 1}. {act.title}
                    </div>
                    <p className="mt-1 text-xs text-[var(--text-secondary)] leading-relaxed">
                      {act.reason}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate(act.targetPage)}
                    className="btn-primary-pill px-3.5 py-1 text-xs cursor-pointer shrink-0"
                  >
                    Go
                  </button>
                </div>
              </div>
            ))}
          </div>
        </article>

        <article className="glass-card p-6 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <h2 className="flex items-center gap-2 text-lg font-bold text-white">
                <TrendingUp className="h-5 w-5 text-[var(--accent-aqua)]" />
                <span>30-Day Score Trend</span>
              </h2>

              {history.length > 0 && !confirmReset && (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--accent-coral)] cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset tracker history</span>
                </button>
              )}
            </div>

            {confirmReset && (
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3.5 py-2.5 text-xs text-[var(--status-danger-text)]">
                <span>Clear all saved readiness history snapshots?</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleResetHistory}
                    className="rounded-full bg-[var(--accent-coral)] px-3.5 py-1 font-bold text-[var(--bg-dark-ink)] cursor-pointer"
                  >
                    Confirm reset
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="btn-secondary-pill px-3.5 py-1 font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {history.length === 0 ? (
              <div className="glass-panel border-dashed p-6 text-center text-sm text-[var(--text-secondary)]">
                <EmptyStateIllustration accent="yellow" />
                <p className="mt-2">
                  Daily score snapshots appear here automatically as you build your readiness.
                </p>
              </div>
            ) : (
              <div>
                <svg
                  viewBox="0 0 320 130"
                  className="w-full h-36 overflow-visible"
                  role="img"
                  aria-label="30-day readiness score trend"
                >
                  {[0, 50, 100].map((val) => {
                    const y = 110 - val;
                    return (
                      <g key={val}>
                        <line
                          x1="28"
                          y1={y}
                          x2="310"
                          y2={y}
                          stroke="var(--chart-grid)"
                          strokeDasharray="3 3"
                        />
                        <text
                          x="22"
                          y={y + 3}
                          textAnchor="end"
                          className="fill-[var(--text-muted)] text-[9px] font-mono"
                        >
                          {val}
                        </text>
                      </g>
                    );
                  })}

                  {history.length > 1 && (
                    <polyline
                      fill="none"
                      stroke="var(--chart-primary)"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={history
                        .map((pt, i) => {
                          const x = 32 + (i / (history.length - 1)) * 274;
                          const y = 110 - pt.score;
                          return `${x},${y}`;
                        })
                        .join(" ")}
                    />
                  )}

                  {history.map((pt, i) => {
                    const x =
                      history.length === 1
                        ? 170
                        : 32 + (i / (history.length - 1)) * 274;
                    const y = 110 - pt.score;
                    return (
                      <circle
                        key={pt.date}
                        cx={x}
                        cy={y}
                        r="4"
                        fill="var(--chart-primary)"
                        stroke="var(--bg-sidebar)"
                        strokeWidth="1.5"
                      >
                        <title>{`${pt.date}: ${pt.score}%`}</title>
                      </circle>
                    );
                  })}
                </svg>

                <div className="mt-2 flex items-center justify-between font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                  <span>{history[0]?.date}</span>
                  <span>
                    {history.length} {history.length === 1 ? "day" : "days"} logged
                  </span>
                  <span>{history[history.length - 1]?.date}</span>
                </div>
              </div>
            )}
          </div>
        </article>
      </div>
    </section>
  );
}
