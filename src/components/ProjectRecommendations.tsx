import { useEffect, useState } from "react";
import {
  AlertCircle,
  Bookmark,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  Gauge,
  Layers,
  Play,
  RefreshCw,
  Sparkles,
  Trash2,
} from "lucide-react";
import type {
  ProjectDifficulty,
  ProjectIdea,
  ProjectStatus,
  SavedProject,
} from "../types/growthTools";
import { EmptyStateIllustration } from "./ThemeIllustrations";

const SAVED_PROJECTS_KEY = "jobdecoder_projects_v1";

function loadSavedProjects(): SavedProject[] {
  try {
    const raw = window.localStorage.getItem(SAVED_PROJECTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedProject[]) : [];
  } catch {
    return [];
  }
}

function saveProjectsToStorage(projects: SavedProject[]): void {
  try {
    window.localStorage.setItem(SAVED_PROJECTS_KEY, JSON.stringify(projects));
  } catch {
    // ignore storage quota errors
  }
}

function getPrefilledFromSkillGap(): { skills: string; targetRole: string } {
  try {
    const raw = window.localStorage.getItem("jobdecoder_skill_gap_v1");
    if (!raw) return { skills: "", targetRole: "" };
    const parsed = JSON.parse(raw) as {
      targetRole?: string;
      currentSkills?: string[];
      missingSkills?: Array<{ name: string }>;
    };
    const combinedSkills = [
      ...(Array.isArray(parsed.currentSkills) ? parsed.currentSkills : []),
      ...(Array.isArray(parsed.missingSkills)
        ? parsed.missingSkills.slice(0, 4).map((m) => m.name)
        : []),
    ];
    return {
      skills: Array.from(new Set(combinedSkills)).join(", "),
      targetRole: parsed.targetRole || "",
    };
  } catch {
    return { skills: "", targetRole: "" };
  }
}

function getDifficultyBadge(difficulty: ProjectDifficulty) {
  switch (difficulty) {
    case "Beginner":
      return "border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success-text)]";
    case "Intermediate":
      return "border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] text-[var(--status-warn-text)]";
    case "Advanced":
      return "border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger-text)]";
  }
}

function getStatusBadge(status: ProjectStatus) {
  switch (status) {
    case "saved":
      return {
        label: "Saved",
        classes: "border-[var(--border-subtle)] bg-white/10 text-[var(--text-secondary)]",
      };
    case "started":
      return {
        label: "In Progress",
        classes:
          "border-[var(--border-glass)] bg-[rgba(155,232,245,0.14)] text-[var(--accent-aqua)]",
      };
    case "completed":
      return {
        label: "Completed",
        classes:
          "border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--accent-mint)]",
      };
  }
}

export function ProjectRecommendations() {
  const prefilled = getPrefilledFromSkillGap();

  const [skillsText, setSkillsText] = useState(prefilled.skills);
  const [targetRole, setTargetRole] = useState(prefilled.targetRole);
  const [difficulty, setDifficulty] = useState<ProjectDifficulty>("Beginner");
  const [timeAvailable, setTimeAvailable] = useState("2 weeks");
  const [interests, setInterests] = useState("");

  const [activeTab, setActiveTab] = useState<"discover" | "my-projects">("discover");
  const [generatedProjects, setGeneratedProjects] = useState<ProjectIdea[]>([]);
  const [savedProjects, setSavedProjects] = useState<SavedProject[]>(() =>
    loadSavedProjects()
  );
  const [expandedCards, setExpandedCards] = useState<Record<string, boolean>>({});

  const [validationError, setValidationError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    saveProjectsToStorage(savedProjects);
  }, [savedProjects]);

  const parsedSkills = skillsText
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const handleGenerate = async (appendMode = false) => {
    if (parsedSkills.length === 0) {
      setValidationError(
        "Please enter at least one skill (comma-separated, e.g. HTML, CSS, React)."
      );
      return;
    }

    if (!targetRole.trim() || targetRole.trim().length < 2) {
      setValidationError("Please enter a target job role.");
      return;
    }

    setValidationError(null);
    setApiError(null);
    setIsLoading(true);
    setActiveTab("discover");

    try {
      const excludeTitles = appendMode
        ? [
            ...generatedProjects.map((p) => p.title),
            ...savedProjects.map((p) => p.title),
          ]
        : [];

      const response = await fetch("/api/project-recommendations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          skills: parsedSkills,
          targetRole: targetRole.trim(),
          difficulty,
          timeAvailable,
          interests: interests.trim(),
          excludeTitles,
        }),
      });

      const payload = (await response.json()) as {
        projects?: Array<Omit<ProjectIdea, "id">>;
        error?: string;
      };

      if (!response.ok || !Array.isArray(payload.projects)) {
        throw new Error(
          payload.error || "Could not generate project ideas right now."
        );
      }

      const withIds: ProjectIdea[] = payload.projects.map((p, idx) => ({
        ...p,
        id: `${p.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Date.now()}-${idx}`,
      }));

      setGeneratedProjects((prev) => (appendMode ? [...withIds, ...prev] : withIds));
    } catch (err) {
      setApiError(
        err instanceof Error
          ? err.message
          : "Something went wrong generating projects."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const upsertSavedProject = (project: ProjectIdea, status: ProjectStatus) => {
    setSavedProjects((prev) => {
      const existingIdx = prev.findIndex(
        (p) => p.title.toLowerCase() === project.title.toLowerCase()
      );
      const updatedEntry: SavedProject = {
        ...project,
        status,
        updatedAt: new Date().toISOString(),
      };
      if (existingIdx >= 0) {
        const copy = [...prev];
        copy[existingIdx] = updatedEntry;
        return copy;
      }
      return [updatedEntry, ...prev];
    });
  };

  const removeSavedProject = (title: string) => {
    setSavedProjects((prev) =>
      prev.filter((p) => p.title.toLowerCase() !== title.toLowerCase())
    );
  };

  const getSavedStatusForTitle = (title: string): ProjectStatus | null => {
    const found = savedProjects.find(
      (p) => p.title.toLowerCase() === title.toLowerCase()
    );
    return found ? found.status : null;
  };

  const toggleExpand = (id: string) => {
    setExpandedCards((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const renderProjectCard = (project: ProjectIdea, showRemoveButton = false) => {
    const isExpanded = Boolean(expandedCards[project.id]);
    const currentStatus = getSavedStatusForTitle(project.title);
    const statusBadge = currentStatus ? getStatusBadge(currentStatus) : null;

    return (
      <article
        key={project.id}
        className="glass-card p-6 transition-transform duration-200 hover:-translate-y-0.5"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span
                className={`rounded-full border px-3 py-0.5 text-xs font-bold ${getDifficultyBadge(
                  project.difficulty
                )}`}
              >
                {project.difficulty}
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-mono text-[var(--text-muted)]">
                <Clock className="h-3.5 w-3.5 text-[var(--accent-aqua)]" />
                {project.estimatedTime}
              </span>
              {statusBadge && (
                <span
                  className={`rounded-full border px-3 py-0.5 text-xs font-bold ${statusBadge.classes}`}
                >
                  {statusBadge.label}
                </span>
              )}
            </div>

            <h3 className="text-xl font-bold text-white">{project.title}</h3>
          </div>

          {showRemoveButton && (
            <button
              type="button"
              onClick={() => removeSavedProject(project.title)}
              aria-label={`Remove ${project.title}`}
              className="rounded-full p-2 text-[var(--text-muted)] hover:bg-[var(--status-danger-bg)] hover:text-[var(--accent-coral)] cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>

        <p className="mt-2.5 text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
          {project.description}
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          {project.skillsPracticed.map((skill) => (
            <span
              key={skill}
              className="rounded-full border border-[var(--border-glass)] bg-[rgba(155,232,245,0.12)] px-3 py-1 text-xs font-semibold text-[var(--accent-aqua)]"
            >
              {skill}
            </span>
          ))}
        </div>

        <div className="mt-4 border-t border-[var(--border-subtle)] pt-4">
          <button
            type="button"
            onClick={() => toggleExpand(project.id)}
            aria-expanded={isExpanded}
            className="inline-flex items-center gap-1.5 text-sm font-bold text-[var(--accent-aqua)] hover:underline cursor-pointer"
          >
            <span>
              {isExpanded
                ? "Hide project details"
                : "View features, tech stack & portfolio value"}
            </span>
            {isExpanded ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </button>

          {isExpanded && (
            <div className="glass-panel mt-4 space-y-4 p-4 text-sm">
              <div>
                <div className="font-bold text-white mb-1">
                  Why this helps your portfolio
                </div>
                <p className="text-[var(--text-secondary)] leading-relaxed">
                  {project.whyThisProject}
                </p>
              </div>

              <div>
                <div className="font-bold text-white mb-1.5">
                  Suggested tech stack
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {project.suggestedTechStack.map((tech) => (
                    <span
                      key={tech}
                      className="rounded-full border border-[var(--border-subtle)] bg-white/8 px-3 py-0.5 text-xs font-mono text-[var(--accent-aqua)]"
                    >
                      {tech}
                    </span>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <div className="font-bold text-white mb-1.5">Key features</div>
                  <ul className="list-disc pl-4 space-y-1 text-[var(--text-secondary)]">
                    {project.keyFeatures.map((feat, i) => (
                      <li key={i}>{feat}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <div className="font-bold text-white mb-1.5">Stretch goals</div>
                  <ul className="list-disc pl-4 space-y-1 text-[var(--text-secondary)]">
                    {project.stretchGoals.map((goal, i) => (
                      <li key={i}>{goal}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => upsertSavedProject(project, "saved")}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-4 py-1.5 text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              currentStatus === "saved"
                ? "border-[var(--accent-yellow)] bg-[var(--accent-yellow)] text-[var(--bg-dark-ink)]"
                : "border-[var(--border-subtle)] bg-white/6 text-[var(--text-secondary)] hover:text-white"
            }`}
          >
            <Bookmark className="h-3.5 w-3.5" />
            <span>{currentStatus === "saved" ? "Saved" : "Save project"}</span>
          </button>

          <button
            type="button"
            onClick={() => upsertSavedProject(project, "started")}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-4 py-1.5 text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              currentStatus === "started"
                ? "border-transparent bg-gradient-to-r from-[var(--accent-aqua)] to-[var(--accent-sky)] text-[var(--bg-dark-ink)]"
                : "border-[var(--border-glass)] bg-[rgba(155,232,245,0.12)] text-[var(--accent-aqua)] hover:bg-[rgba(155,232,245,0.2)]"
            }`}
          >
            <Play className="h-3.5 w-3.5" />
            <span>{currentStatus === "started" ? "Started" : "Mark as started"}</span>
          </button>

          <button
            type="button"
            onClick={() => upsertSavedProject(project, "completed")}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-4 py-1.5 text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              currentStatus === "completed"
                ? "border-transparent bg-[var(--accent-mint)] text-[var(--bg-dark-ink)]"
                : "border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--accent-mint)] hover:brightness-110"
            }`}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>
              {currentStatus === "completed" ? "Completed" : "Mark as completed"}
            </span>
          </button>
        </div>
      </article>
    );
  };

  return (
    <section className="mx-auto max-w-5xl pt-8 pb-16 sm:pt-10">
      <div className="mb-7">
        <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl [text-wrap:balance]">
          Portfolio <span className="text-gradient-aqua">Project Ideas</span>
        </h1>
        <p className="mt-2.5 text-sm sm:text-base text-[var(--text-secondary)] max-w-2xl leading-relaxed">
          Get portfolio-ready project ideas matched to your skills, timeframe, and target role—and track what you build.
        </p>
      </div>

      {/* Tabs */}
      <div className="mb-6 flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-input)] p-1 w-fit">
        <button
          type="button"
          onClick={() => setActiveTab("discover")}
          className={`rounded-full px-5 py-2 text-sm font-bold transition-all cursor-pointer ${
            activeTab === "discover"
              ? "bg-gradient-to-r from-[var(--accent-aqua)] to-[var(--accent-sky)] text-[var(--bg-dark-ink)] shadow-sm"
              : "text-[var(--text-secondary)] hover:text-white"
          }`}
        >
          Discover Ideas
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("my-projects")}
          className={`rounded-full px-5 py-2 text-sm font-bold transition-all cursor-pointer font-mono tabular-nums ${
            activeTab === "my-projects"
              ? "bg-gradient-to-r from-[var(--accent-aqua)] to-[var(--accent-sky)] text-[var(--bg-dark-ink)] shadow-sm"
              : "text-[var(--text-secondary)] hover:text-white"
          }`}
        >
          <span className="font-sans">My Projects</span> ({savedProjects.length})
        </button>
      </div>

      {activeTab === "discover" && (
        <>
          <div className="glass-card p-5 sm:p-7 space-y-5">
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <div>
                <label
                  htmlFor="proj-target-role"
                  className="flex items-center gap-2 text-sm font-semibold text-white mb-2"
                >
                  <Briefcase className="h-4 w-4 text-[var(--accent-aqua)]" />
                  <span>Target job role</span>
                </label>
                <input
                  id="proj-target-role"
                  type="text"
                  value={targetRole}
                  onChange={(e) => {
                    setTargetRole(e.target.value);
                    setValidationError(null);
                  }}
                  disabled={isLoading}
                  placeholder="e.g. Frontend Developer Intern"
                  className="input-pill w-full px-4 py-2.5 text-sm sm:text-base"
                />
              </div>

              <div>
                <label
                  htmlFor="proj-interests"
                  className="flex items-center gap-2 text-sm font-semibold text-white mb-2"
                >
                  <Compass className="h-4 w-4 text-[var(--accent-coral)]" />
                  <span>Optional interests</span>
                </label>
                <input
                  id="proj-interests"
                  type="text"
                  value={interests}
                  onChange={(e) => setInterests(e.target.value)}
                  disabled={isLoading}
                  placeholder="e.g. Healthcare, Fintech, Gaming, Climate..."
                  className="input-pill w-full px-4 py-2.5 text-sm sm:text-base"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="proj-skills"
                className="flex items-center gap-2 text-sm font-semibold text-white mb-2"
              >
                <Layers className="h-4 w-4 text-[var(--accent-aqua)]" />
                <span>Skills you want to practice (comma-separated)</span>
              </label>
              <input
                id="proj-skills"
                type="text"
                value={skillsText}
                onChange={(e) => {
                  setSkillsText(e.target.value);
                  setValidationError(null);
                }}
                disabled={isLoading}
                placeholder="e.g. React, TypeScript, REST APIs, Tailwind CSS"
                className="input-pill w-full px-4 py-2.5 text-sm sm:text-base"
              />
            </div>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <div>
                <span className="flex items-center gap-2 text-sm font-semibold text-white mb-2">
                  <Gauge className="h-4 w-4 text-[var(--accent-yellow)]" />
                  <span>Difficulty</span>
                </span>
                <div className="grid grid-cols-3 gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-input)] p-1">
                  {(["Beginner", "Intermediate", "Advanced"] as ProjectDifficulty[]).map(
                    (lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setDifficulty(lvl)}
                        disabled={isLoading}
                        className={`rounded-full py-2 px-2 text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                          difficulty === lvl
                            ? "bg-gradient-to-r from-[var(--accent-aqua)] to-[var(--accent-sky)] text-[var(--bg-dark-ink)] shadow-sm"
                            : "text-[var(--text-secondary)] hover:text-white"
                        }`}
                      >
                        {lvl}
                      </button>
                    )
                  )}
                </div>
              </div>

              <div>
                <span className="flex items-center gap-2 text-sm font-semibold text-white mb-2">
                  <Clock className="h-4 w-4 text-[var(--accent-pink)]" />
                  <span>Time available</span>
                </span>
                <div className="grid grid-cols-3 gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-input)] p-1">
                  {["Weekend", "2 weeks", "1 month"].map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTimeAvailable(t)}
                      disabled={isLoading}
                      className={`rounded-full py-2 px-2 text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                        timeAvailable === t
                          ? "bg-gradient-to-r from-[var(--accent-aqua)] to-[var(--accent-sky)] text-[var(--bg-dark-ink)] shadow-sm"
                          : "text-[var(--text-secondary)] hover:text-white"
                      }`}
                    >
                      {t}
                    </button>
                  ))}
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

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => void handleGenerate(false)}
                disabled={isLoading}
                className="btn-primary-pill inline-flex min-h-[44px] items-center gap-2 px-6 py-2.5 text-sm cursor-pointer"
              >
                <Sparkles className="h-4 w-4" />
                <span>{isLoading ? "Generating ideas..." : "Recommend Projects"}</span>
              </button>

              {generatedProjects.length > 0 && !isLoading && (
                <button
                  type="button"
                  onClick={() => void handleGenerate(true)}
                  className="btn-secondary-pill inline-flex min-h-[44px] items-center gap-2 px-5 py-2.5 text-sm cursor-pointer"
                >
                  <RefreshCw className="h-4 w-4 text-[var(--accent-aqua)]" />
                  <span>Generate more ideas</span>
                </button>
              )}
            </div>
          </div>

          {apiError && !isLoading && (
            <div
              role="alert"
              className="mt-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-2xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-5 text-[var(--status-danger-text)]"
            >
              <div className="flex items-start gap-3">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-coral)]" />
                <span>{apiError}</span>
              </div>
              <button
                type="button"
                onClick={() => void handleGenerate(false)}
                className="btn-primary-pill inline-flex min-h-[40px] items-center gap-2 px-5 py-2 text-sm cursor-pointer shrink-0"
              >
                <RefreshCw className="h-4 w-4" />
                <span>Try again</span>
              </button>
            </div>
          )}

          {isLoading && (
            <div className="mt-8 space-y-4 animate-pulse">
              {[1, 2, 3].map((n) => (
                <div key={n} className="glass-card p-6 space-y-3">
                  <div className="h-5 w-40 rounded bg-white/15" />
                  <div className="h-6 w-2/3 rounded bg-white/15" />
                  <div className="h-4 w-full rounded bg-white/10" />
                  <div className="h-4 w-5/6 rounded bg-white/10" />
                </div>
              ))}
            </div>
          )}

          {!isLoading && generatedProjects.length > 0 && (
            <div className="mt-8 space-y-5 animate-fade-slide-up">
              {generatedProjects.map((project) => renderProjectCard(project, false))}
            </div>
          )}
        </>
      )}

      {activeTab === "my-projects" && (
        <div className="space-y-5">
          {savedProjects.length === 0 ? (
            <div className="glass-card p-10 text-center">
              <EmptyStateIllustration accent="coral" />
              <h2 className="mt-4 text-xl font-bold text-white">
                No saved projects yet
              </h2>
              <p className="mt-1.5 text-sm text-[var(--text-secondary)] max-w-md mx-auto">
                Generate ideas on the Discover tab and save or start projects to track your portfolio here.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab("discover")}
                className="btn-primary-pill mt-5 inline-flex items-center gap-2 px-6 py-2.5 text-sm cursor-pointer"
              >
                Discover Project Ideas
              </button>
            </div>
          ) : (
            savedProjects.map((project) => renderProjectCard(project, true))
          )}
        </div>
      )}
    </section>
  );
}
