import type { RefObject } from "react";
import { AlertCircle, FileText, Loader2, Sparkles, Trash2 } from "lucide-react";

export const MAX_CHAR_RECOMMENDED = 8000;
export const MIN_CHAR_REQUIRED = 50;

interface InputSectionProps {
  jobText: string;
  onChangeText: (value: string) => void;
  onAnalyze: () => void;
  onLoadSample: () => void;
  onClear: () => void;
  isLoading: boolean;
  validationError: string | null;
  textareaRef: RefObject<HTMLTextAreaElement | null>;
}

export function InputSection({
  jobText,
  onChangeText,
  onAnalyze,
  onLoadSample,
  onClear,
  isLoading,
  validationError,
  textareaRef,
}: InputSectionProps) {
  const charCount = jobText.length;
  const trimmedCount = jobText.trim().length;
  const isOverLimit = charCount > MAX_CHAR_RECOMMENDED;

  return (
    <section id="input-section" className="pt-8 pb-6 sm:pt-10 sm:pb-8">
      <div className="mx-auto max-w-5xl">
        <div className="mb-7">
          <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl leading-[1.15] [text-wrap:balance]">
            Decode Any Job Posting in{" "}
            <span className="text-gradient-aqua">Plain English</span>
          </h1>
          <p className="mt-2.5 text-sm sm:text-base text-[var(--text-secondary)] max-w-2xl leading-relaxed">
            Stop guessing what corporate buzzwords mean. Paste any posting below to get a clear summary of daily tasks, must-have skills, and a step-by-step beginner learning checklist.
          </p>
        </div>

        <div className="glass-card p-5 sm:p-7">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="job-description-input"
              className="flex items-center gap-2 text-sm font-semibold text-white"
            >
              <FileText className="h-4 w-4 text-[var(--accent-aqua)]" />
              <span>Job or internship description</span>
            </label>
            <span className="text-xs font-medium text-[var(--text-muted)]">
              Minimum {MIN_CHAR_REQUIRED} characters
            </span>
          </div>

          <textarea
            ref={textareaRef}
            id="job-description-input"
            value={jobText}
            onChange={(e) => onChangeText(e.target.value)}
            disabled={isLoading}
            rows={9}
            placeholder="Paste a job or internship description here..."
            className="input-glass w-full min-h-[210px] resize-y px-4 py-3.5 text-sm sm:text-base leading-relaxed disabled:cursor-not-allowed disabled:opacity-70"
          />

          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
            <div className="font-mono tabular-nums">
              {charCount.toLocaleString()} characters
              {trimmedCount > 0 && trimmedCount < MIN_CHAR_REQUIRED && (
                <span className="ml-2 font-sans text-[var(--accent-aqua)]">
                  ({MIN_CHAR_REQUIRED - trimmedCount} more needed)
                </span>
              )}
            </div>
            {isOverLimit && (
              <span className="text-[var(--accent-yellow)] font-semibold">
                Long description detected — the first {MAX_CHAR_RECOMMENDED.toLocaleString()} characters will be analyzed.
              </span>
            )}
          </div>

          {validationError && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2.5 rounded-2xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-4 py-3 text-sm text-[var(--status-danger-text)]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-coral)]" />
              <span>{validationError}</span>
            </div>
          )}

          <div className="mt-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onAnalyze}
                disabled={isLoading}
                className="btn-primary-pill inline-flex min-h-[44px] items-center justify-center gap-2 px-6 py-2.5 text-sm cursor-pointer whitespace-nowrap shrink-0"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Decoding the job description...</span>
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
                onClick={onLoadSample}
                disabled={isLoading}
                className="btn-secondary-pill inline-flex min-h-[44px] items-center justify-center gap-2 px-5 py-2.5 text-sm cursor-pointer whitespace-nowrap shrink-0"
              >
                <FileText className="h-4 w-4 text-[var(--accent-aqua)]" />
                <span>Try a sample</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onClear}
              disabled={isLoading || charCount === 0}
              className="btn-ghost-pill inline-flex min-h-[44px] items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-semibold cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
            >
              <Trash2 className="h-4 w-4" />
              <span>Clear</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
