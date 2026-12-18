import { useState } from "react";
import type { RefObject } from "react";
import {
  AlertTriangle,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Flame,
  Gauge,
  Info,
  RotateCcw,
} from "lucide-react";
import type { DifficultyLevel, JobAnalysisResult } from "../types/jobDecoder";
import {
  downloadTextFile,
  formatChecklistAsText,
  formatFullAnalysisAsText,
  getChecklistItemKey,
} from "../utils/exportHelpers";

interface ResultsSectionProps {
  analysis: JobAnalysisResult;
  wasTruncated: boolean;
  checkedItems: Record<string, boolean>;
  onToggleItem: (key: string) => void;
  onReset: () => void;
  resultsRef: RefObject<HTMLElement | null>;
}

function getDifficultyBadgeStyles(level: DifficultyLevel) {
  switch (level) {
    case "Beginner-friendly":
      return {
        container:
          "bg-[var(--status-success-bg)] text-[var(--status-success-text)] border-[var(--status-success-border)]",
        icon: CheckCircle2,
        iconColor: "text-[var(--accent-mint)]",
      };
    case "Intermediate":
      return {
        container:
          "bg-[var(--status-warn-bg)] text-[var(--status-warn-text)] border-[var(--status-warn-border)]",
        icon: Gauge,
        iconColor: "text-[var(--accent-yellow)]",
      };
    case "Advanced":
      return {
        container:
          "bg-[var(--status-danger-bg)] text-[var(--status-danger-text)] border-[var(--status-danger-border)]",
        icon: Flame,
        iconColor: "text-[var(--accent-coral)]",
      };
  }
}

export function ResultsSection({
  analysis,
  wasTruncated,
  checkedItems,
  onToggleItem,
  onReset,
  resultsRef,
}: ResultsSectionProps) {
  const [copied, setCopied] = useState(false);
  const [openPhases, setOpenPhases] = useState<Record<number, boolean>>(() => {
    const initial: Record<number, boolean> = {};
    analysis.learningChecklist.forEach((_, index) => {
      initial[index] = true;
    });
    return initial;
  });

  const totalChecklistItems = analysis.learningChecklist.reduce(
    (sum, phase) => sum + phase.items.length,
    0
  );

  const completedChecklistItems = analysis.learningChecklist.reduce(
    (sum, phase, phaseIndex) =>
      sum +
      phase.items.filter((_, itemIndex) =>
        Boolean(checkedItems[getChecklistItemKey(phaseIndex, itemIndex)])
      ).length,
    0
  );

  const completionPercentage =
    totalChecklistItems > 0
      ? Math.round((completedChecklistItems / totalChecklistItems) * 100)
      : 0;

  const difficultyMeta = getDifficultyBadgeStyles(analysis.difficultyLevel);
  const DifficultyIcon = difficultyMeta.icon;

  const mustHaveSkills = analysis.technicalSkills.filter(
    (s) => s.importance === "Must-have"
  );
  const goodToHaveSkills = analysis.technicalSkills.filter(
    (s) => s.importance !== "Must-have"
  );

  const handleCopyChecklist = async () => {
    const text = formatChecklistAsText(analysis, checkedItems);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    }
  };

  const handleDownloadTxt = () => {
    const content = formatFullAnalysisAsText(analysis, checkedItems);
    const slug =
      analysis.roleTitle
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "") || "role";
    downloadTextFile(`${slug}-jobdecoder.txt`, content);
  };

  const togglePhase = (phaseIndex: number) => {
    setOpenPhases((prev) => ({
      ...prev,
      [phaseIndex]: !prev[phaseIndex],
    }));
  };

  return (
    <section
      ref={resultsRef}
      id="results-section"
      aria-label="Decoded job description results"
      className="mx-auto max-w-5xl pb-16 animate-fade-slide-up"
    >
      {/* Results Toolbar */}
      <div className="glass-card mb-6 flex flex-wrap items-center justify-between gap-3 px-5 py-4">
        <div className="text-sm font-semibold text-[var(--text-secondary)]">
          Your plain-English role breakdown is ready
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleCopyChecklist}
            className="btn-secondary-pill inline-flex min-h-[40px] items-center gap-1.5 px-4 py-2 text-xs sm:text-sm cursor-pointer whitespace-nowrap shrink-0"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 text-[var(--accent-mint)]" />
                <span className="text-[var(--accent-mint)] font-bold">Copied!</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4 text-[var(--accent-aqua)]" />
                <span>Copy checklist</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleDownloadTxt}
            className="btn-secondary-pill inline-flex min-h-[40px] items-center gap-1.5 px-4 py-2 text-xs sm:text-sm cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="h-4 w-4 text-[var(--accent-aqua)]" />
            <span>Download as .txt</span>
          </button>

          <button
            type="button"
            onClick={onReset}
            className="btn-primary-pill inline-flex min-h-[40px] items-center gap-1.5 px-4 py-2 text-xs sm:text-sm cursor-pointer whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Clear / Analyze another</span>
          </button>
        </div>
      </div>

      {/* Notices */}
      {wasTruncated && (
        <div className="mb-6 flex items-start gap-3 rounded-2xl border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] px-5 py-3.5 text-sm text-[var(--status-warn-text)]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-yellow)]" />
          <p>
            This posting was extra long, so JobDecoder analyzed the first 8,000 characters to give you the cleanest summary.
          </p>
        </div>
      )}

      {!analysis.isValidJobPosting && (
        <div
          role="status"
          className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-2xl border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] p-5 text-[var(--status-warn-text)]"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-yellow)]" />
            <div>
              <h3 className="text-base font-bold text-white">
                This doesn&apos;t look like a job or internship posting
              </h3>
              <p className="mt-1 text-sm leading-relaxed">
                {analysis.nonJobNotice ||
                  "Please paste a real job or internship description (from a company careers page, LinkedIn, or campus job board) so I can break down the skills and roadmap accurately."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onReset}
            className="btn-secondary-pill inline-flex min-h-[40px] items-center justify-center px-4 py-2 text-sm cursor-pointer whitespace-nowrap shrink-0"
          >
            Paste a real posting
          </button>
        </div>
      )}

      <div className="space-y-6">
        {/* 1. Role Summary Card */}
        <article className="glass-card p-6 sm:p-8">
          <div className="flex items-center gap-2 text-sm font-bold text-[var(--accent-aqua)] mb-3">
            <span aria-hidden="true">🎯</span>
            <span>Role Summary</span>
          </div>

          <div className="flex flex-wrap items-start justify-between gap-4">
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white [text-wrap:balance]">
              {analysis.roleTitle}
            </h2>

            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center rounded-full border border-[var(--border-glass)] bg-[rgba(155,232,245,0.14)] px-3.5 py-1 text-xs font-bold text-[var(--accent-aqua)] whitespace-nowrap">
                {analysis.roleType}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1 text-xs font-bold whitespace-nowrap ${difficultyMeta.container}`}
              >
                <DifficultyIcon className={`h-3.5 w-3.5 ${difficultyMeta.iconColor}`} />
                <span>{analysis.difficultyLevel}</span>
              </span>
            </div>
          </div>

          <p className="mt-2.5 text-sm text-[var(--text-muted)]">
            <span className="font-semibold text-[var(--text-secondary)]">Why this level:</span>{" "}
            {analysis.difficultyReason}
          </p>

          <div className="mt-5 border-t border-[var(--border-subtle)] pt-5">
            <p className="text-base sm:text-[17px] leading-relaxed text-[var(--text-secondary)]">
              {analysis.simpleExplanation}
            </p>
          </div>
        </article>

        {/* 2. A Day in This Role */}
        <article className="glass-card p-6 sm:p-8">
          <h3 className="flex items-center gap-2.5 text-xl font-bold text-white">
            <span aria-hidden="true">🗓️</span>
            <span>A Day in This Role</span>
          </h3>
          <ul className="mt-4 space-y-3">
            {analysis.dayToDay.map((task, idx) => (
              <li
                key={idx}
                className="flex items-start gap-3 text-base text-[var(--text-secondary)] leading-relaxed"
              >
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[rgba(155,232,245,0.16)] font-mono text-xs font-bold text-[var(--accent-aqua)] tabular-nums">
                  {idx + 1}
                </span>
                <span>{task}</span>
              </li>
            ))}
          </ul>
        </article>

        {/* 3. Technical Skills */}
        <article className="glass-card p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2.5 text-xl font-bold text-white">
              <span aria-hidden="true">🛠️</span>
              <span>Technical Skills</span>
            </h3>
            <span className="text-xs text-[var(--text-muted)] font-mono tabular-nums">
              {mustHaveSkills.length} must-have · {goodToHaveSkills.length} good-to-have
            </span>
          </div>

          {analysis.technicalSkills.length === 0 ? (
            <p className="mt-4 text-sm text-[var(--text-secondary)]">
              No specific technical tools or programming languages were listed in this description.
            </p>
          ) : (
            <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              {analysis.technicalSkills.map((skill, idx) => {
                const isMustHave = skill.importance === "Must-have";
                return (
                  <div
                    key={`${skill.name}-${idx}`}
                    className={`rounded-2xl border p-4 transition-colors ${
                      isMustHave
                        ? "border-[var(--border-glass)] bg-[rgba(155,232,245,0.1)]"
                        : "border-[var(--border-subtle)] bg-white/5"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-base font-bold text-white">
                        {skill.name}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-bold whitespace-nowrap shrink-0 ${
                          isMustHave
                            ? "bg-gradient-to-r from-[var(--accent-aqua)] to-[var(--accent-sky)] text-[var(--bg-dark-ink)]"
                            : "bg-white/12 text-[var(--text-secondary)]"
                        }`}
                      >
                        {skill.importance}
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-[var(--text-secondary)] leading-relaxed">
                      {skill.whatItMeans}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </article>

        {/* 4. Soft Skills & 5. Qualifications Required */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <article className="glass-card p-6 sm:p-7">
            <h3 className="flex items-center gap-2.5 text-xl font-bold text-white">
              <span aria-hidden="true">🤝</span>
              <span>Soft Skills</span>
            </h3>
            {analysis.softSkills.length === 0 ? (
              <p className="mt-4 text-sm text-[var(--text-secondary)]">
                No specific soft skills were highlighted in this posting.
              </p>
            ) : (
              <div className="mt-4 divide-y divide-[var(--border-subtle)]">
                {analysis.softSkills.map((skill, idx) => (
                  <div key={`${skill.name}-${idx}`} className="py-3.5 first:pt-1 last:pb-1">
                    <div className="text-base font-bold text-[var(--accent-aqua)]">
                      {skill.name}
                    </div>
                    <p className="mt-1 text-sm text-[var(--text-secondary)] leading-relaxed">
                      {skill.whyItMatters}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </article>

          <article className="glass-card p-6 sm:p-7">
            <h3 className="flex items-center gap-2.5 text-xl font-bold text-white">
              <span aria-hidden="true">✅</span>
              <span>Qualifications Required</span>
            </h3>
            {analysis.qualifications.length === 0 ? (
              <p className="mt-4 text-sm text-[var(--text-secondary)]">
                No formal degree, GPA, or prior experience requirements were specified.
              </p>
            ) : (
              <ul className="mt-4 space-y-3">
                {analysis.qualifications.map((qual, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 text-base text-[var(--text-secondary)] leading-relaxed"
                  >
                    <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-[var(--accent-mint)]" />
                    <span>{qual}</span>
                  </li>
                ))}
              </ul>
            )}
          </article>
        </div>

        {/* 6. Learn These First */}
        <article className="glass-card border-[var(--border-glass)] p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2.5 text-xl font-bold text-white">
              <span aria-hidden="true">🚀</span>
              <span>Learn These First</span>
            </h3>
            <span className="text-xs font-bold text-[var(--accent-aqua)]">
              Start with these top priorities
            </span>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
            {analysis.learnFirst.slice(0, 3).map((item, idx) => (
              <div
                key={`${item.skill}-${idx}`}
                className="glass-panel flex flex-col p-5"
              >
                <div className="mb-3 flex items-center gap-2.5">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[var(--accent-aqua)] to-[var(--accent-sky)] font-mono text-sm font-extrabold text-[var(--bg-dark-ink)] tabular-nums">
                    {idx + 1}
                  </span>
                  <h4 className="text-base font-bold text-white leading-snug">
                    {item.skill}
                  </h4>
                </div>
                <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                  {item.reason}
                </p>
              </div>
            ))}
          </div>
        </article>

        {/* 7. Beginner Learning Checklist */}
        <article className="glass-card p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <h3 className="flex items-center gap-2.5 text-xl font-bold text-white">
              <span aria-hidden="true">📚</span>
              <span>Beginner Learning Checklist</span>
            </h3>
            <div className="font-mono text-sm font-bold text-[var(--accent-aqua)] tabular-nums">
              {completedChecklistItems} of {totalChecklistItems} completed –{" "}
              {completionPercentage}%
            </div>
          </div>

          <div
            className="mt-4 h-3 w-full overflow-hidden rounded-full bg-[var(--chart-track)]"
            role="progressbar"
            aria-valuenow={completionPercentage}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Learning checklist progress"
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-[var(--accent-aqua)] to-[var(--accent-sky)] transition-all duration-300 ease-out"
              style={{ width: `${completionPercentage}%` }}
            />
          </div>

          <div className="mt-6 space-y-4">
            {analysis.learningChecklist.map((phase, phaseIndex) => {
              const isOpen = openPhases[phaseIndex] ?? true;
              const phaseDoneCount = phase.items.filter((_, itemIndex) =>
                Boolean(checkedItems[getChecklistItemKey(phaseIndex, itemIndex)])
              ).length;

              return (
                <div
                  key={`${phase.phase}-${phaseIndex}`}
                  className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-white/5"
                >
                  <button
                    type="button"
                    onClick={() => togglePhase(phaseIndex)}
                    aria-expanded={isOpen}
                    className="flex w-full items-center justify-between gap-4 bg-white/6 px-5 py-4 text-left hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <div>
                      <div className="text-base font-bold text-white">
                        {phase.phase}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)] font-mono tabular-nums">
                        <span>Estimated time: {phase.estimatedTime}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {phaseDoneCount}/{phase.items.length} done
                        </span>
                      </div>
                    </div>
                    {isOpen ? (
                      <ChevronUp className="h-5 w-5 shrink-0 text-[var(--accent-aqua)]" />
                    ) : (
                      <ChevronDown className="h-5 w-5 shrink-0 text-[var(--text-muted)]" />
                    )}
                  </button>

                  {isOpen && (
                    <ul className="divide-y divide-[var(--border-subtle)]">
                      {phase.items.map((item, itemIndex) => {
                        const key = getChecklistItemKey(phaseIndex, itemIndex);
                        const isChecked = Boolean(checkedItems[key]);
                        const inputId = `checklist-${key}`;

                        return (
                          <li key={key}>
                            <label
                              htmlFor={inputId}
                              className="flex min-h-[48px] cursor-pointer items-start gap-3.5 px-5 py-3.5 hover:bg-white/5 transition-colors"
                            >
                              <input
                                id={inputId}
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => onToggleItem(key)}
                                className="mt-1 h-4 w-4 shrink-0 rounded border-[var(--border-glass)] accent-[var(--accent-aqua)] cursor-pointer"
                              />
                              <div className="min-w-0 flex-1">
                                <div
                                  className={`text-sm sm:text-base font-medium leading-snug transition-colors ${
                                    isChecked
                                      ? "line-through text-[var(--text-muted)] opacity-60"
                                      : "text-white"
                                  }`}
                                >
                                  {item.task}
                                </div>
                                <div className="mt-1.5 flex items-center gap-1.5 text-xs text-[var(--accent-aqua)]">
                                  <BookOpen className="h-3.5 w-3.5 shrink-0" />
                                  <span>Try searching: {item.resourceHint}</span>
                                </div>
                              </div>
                            </label>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        </article>

        {/* 8. Readiness Tip */}
        <article className="glass-card border-[var(--accent-pink)]/35 bg-[rgba(232,143,168,0.12)] p-6 sm:p-8">
          <h3 className="flex items-center gap-2.5 text-lg font-bold text-[var(--accent-yellow)]">
            <span aria-hidden="true">💡</span>
            <span>Readiness Tip</span>
          </h3>
          <p className="mt-2.5 text-base leading-relaxed text-white">
            {analysis.readinessTip}
          </p>
        </article>
      </div>
    </section>
  );
}
