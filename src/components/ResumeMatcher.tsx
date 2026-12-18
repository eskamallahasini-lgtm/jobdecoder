import { useRef, useState } from "react";
import {
  AlertCircle,
  Briefcase,
  Check,
  CheckCircle2,
  Copy,
  FileText,
  Info,
  Loader2,
  RefreshCw,
  Sparkles,
  Trash2,
  Upload,
  XCircle,
} from "lucide-react";
import { SAMPLE_JOB_POSTING } from "../data/samplePosting";
import type { ResumeMatchResult } from "../types/careerTools";

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_RECOMMENDED_CHARS = 8000;

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== "string") {
        reject(new Error("Could not read file."));
        return;
      }
      const commaIndex = result.indexOf(",");
      resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : result);
    };
    reader.onerror = () => reject(new Error("Failed to read file."));
    reader.readAsDataURL(file);
  });
}

function getMatchGaugeColors(score: number) {
  if (score >= 75) {
    return {
      label: "Strong match",
      textClass: "text-[var(--accent-mint)]",
      strokeColor: "var(--accent-mint)",
    };
  }
  if (score >= 50) {
    return {
      label: "Moderate match",
      textClass: "text-[var(--accent-aqua)]",
      strokeColor: "var(--accent-aqua)",
    };
  }
  return {
    label: "Needs tailoring",
    textClass: "text-[var(--accent-coral)]",
    strokeColor: "var(--accent-coral)",
  };
}

export function ResumeMatcher() {
  const [resumeText, setResumeText] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [isParsingFile, setIsParsingFile] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);

  const [validationError, setValidationError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const [result, setResult] = useState<ResumeMatchResult | null>(null);
  const [truncationNotice, setTruncationNotice] = useState<string | null>(null);
  const [copiedSuggestions, setCopiedSuggestions] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const resultsRef = useRef<HTMLDivElement | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileError(null);
    setValidationError(null);

    const lowerName = file.name.toLowerCase();
    const isValidExt =
      lowerName.endsWith(".pdf") ||
      lowerName.endsWith(".docx") ||
      lowerName.endsWith(".txt");

    if (!isValidExt) {
      setFileError(
        "Invalid file type. Please upload a PDF, DOCX, or TXT file (or paste your resume text below)."
      );
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setFileError(
        "File is larger than 5 MB. Please upload a smaller file or paste your resume text directly."
      );
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    setIsParsingFile(true);
    try {
      if (lowerName.endsWith(".txt")) {
        const text = await file.text();
        if (text.trim().length < 30) {
          throw new Error(
            "That text file appears empty. Please paste your resume text directly."
          );
        }
        setResumeText(text);
        setUploadedFileName(file.name);
      } else {
        const base64Data = await readFileAsBase64(file);
        const response = await fetch("/api/extract-resume", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fileName: file.name,
            mimeType: file.type,
            base64Data,
          }),
        });

        const payload = (await response.json()) as {
          text?: string;
          wasTruncated?: boolean;
          error?: string;
        };

        if (!response.ok || !payload.text) {
          throw new Error(
            payload.error ||
              "We couldn't extract text from that file. Please paste your resume text below instead."
          );
        }

        setResumeText(payload.text);
        setUploadedFileName(
          payload.wasTruncated
            ? `${file.name} (trimmed to 8,000 characters)`
            : file.name
        );
      }
    } catch (err) {
      setFileError(
        err instanceof Error
          ? err.message
          : "Could not read that file. Please paste your resume text in the box below."
      );
    } finally {
      setIsParsingFile(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleMatch = async () => {
    const trimmedResume = resumeText.trim();
    const trimmedJob = jobDescription.trim();

    if (trimmedResume.length < 40) {
      setValidationError(
        "Please paste or upload your resume (at least 40 characters) before matching."
      );
      return;
    }

    if (trimmedJob.length < 50) {
      setValidationError(
        "Please paste a longer job description (at least 50 characters) to compare against."
      );
      return;
    }

    setValidationError(null);
    setApiError(null);
    setIsLoading(true);
    setResult(null);
    setTruncationNotice(null);

    try {
      const response = await fetch("/api/match-resume", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resumeText: trimmedResume,
          jobDescription: trimmedJob,
        }),
      });

      const payload = (await response.json()) as {
        result?: ResumeMatchResult;
        wasResumeTruncated?: boolean;
        wasJobTruncated?: boolean;
        error?: string;
      };

      if (!response.ok || !payload.result) {
        throw new Error(
          payload.error || "We couldn't match your resume right now. Please try again."
        );
      }

      setResult(payload.result);
      try {
        window.localStorage.setItem(
          "jobdecoder_resume_match_metric_v1",
          JSON.stringify({
            matchPercentage: payload.result.matchPercentage,
            updatedAt: new Date().toISOString(),
          })
        );
      } catch {
        // ignore storage errors
      }
      if (payload.wasResumeTruncated || payload.wasJobTruncated) {
        const parts: string[] = [];
        if (payload.wasResumeTruncated) parts.push("resume");
        if (payload.wasJobTruncated) parts.push("job description");
        setTruncationNotice(
          `Your ${parts.join(" and ")} exceeded 8,000 characters, so the first 8,000 characters were analyzed.`
        );
      }

      window.setTimeout(() => {
        resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 80);
    } catch (err) {
      setApiError(
        err instanceof Error
          ? err.message
          : "Something went wrong while comparing your resume."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleClear = () => {
    setResumeText("");
    setJobDescription("");
    setUploadedFileName(null);
    setFileError(null);
    setValidationError(null);
    setApiError(null);
    setResult(null);
    setTruncationNotice(null);
  };

  const handleCopySuggestions = async () => {
    if (!result) return;
    const lines: string[] = [];
    lines.push(`Resume Match Score: ${result.matchPercentage}%`);
    lines.push("");
    lines.push("Suggested Resume Bullet Improvements:");
    result.suggestedImprovements.forEach((item, idx) => {
      lines.push(`${idx + 1}. [${item.section}] ${item.rewrittenBullet}`);
      lines.push(`   Why: ${item.whyItHelps}`);
    });
    const text = lines.join("\n");

    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
    }
    setCopiedSuggestions(true);
    window.setTimeout(() => setCopiedSuggestions(false), 2500);
  };

  const score = result?.matchPercentage ?? 0;
  const gauge = getMatchGaugeColors(score);
  const radius = 48;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (score / 100) * circumference;

  const isResumeOverLimit = resumeText.length > MAX_RECOMMENDED_CHARS;
  const isJobOverLimit = jobDescription.length > MAX_RECOMMENDED_CHARS;

  return (
    <section className="mx-auto max-w-5xl pt-8 pb-16 sm:pt-10">
      <div className="mb-7">
        <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl [text-wrap:balance]">
          Resume vs Job <span className="text-gradient-aqua">Match Analyzer</span>
        </h1>
        <p className="mt-2.5 text-sm sm:text-base text-[var(--text-secondary)] max-w-2xl leading-relaxed">
          See how well your resume matches a posting, spot missing keywords, and get tailored bullet-point rewrites.
        </p>
      </div>

      {/* Inputs Card */}
      <div className="glass-card p-5 sm:p-7 space-y-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <label
                htmlFor="resume-text-input"
                className="flex items-center gap-2 text-sm font-semibold text-white"
              >
                <FileText className="h-4 w-4 text-[var(--accent-aqua)]" />
                <span>Your resume</span>
              </label>
              <span className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
                {resumeText.length.toLocaleString()} chars
              </span>
            </div>

            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-dashed border-[var(--border-glass)] bg-white/5 px-3.5 py-2.5">
              <div className="min-w-0 flex-1 text-xs text-[var(--text-secondary)]">
                {isParsingFile ? (
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--accent-aqua)]">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Reading file...
                  </span>
                ) : uploadedFileName ? (
                  <span className="truncate block font-semibold text-white">
                    Loaded: {uploadedFileName}
                  </span>
                ) : (
                  <span>Upload PDF, DOCX, or TXT (max 5 MB)</span>
                )}
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
                onChange={handleFileChange}
                className="sr-only"
                id="resume-file-upload"
                disabled={isLoading || isParsingFile}
              />
              <label
                htmlFor="resume-file-upload"
                className="btn-secondary-pill inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs cursor-pointer whitespace-nowrap shrink-0"
              >
                <Upload className="h-3.5 w-3.5 text-[var(--accent-aqua)]" />
                <span>Upload file</span>
              </label>
            </div>

            {fileError && (
              <div
                role="alert"
                className="mb-3 flex items-start gap-2 rounded-2xl border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] px-3.5 py-2.5 text-xs text-[var(--status-warn-text)]"
              >
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent-yellow)]" />
                <span>{fileError}</span>
              </div>
            )}

            <textarea
              id="resume-text-input"
              rows={9}
              value={resumeText}
              onChange={(e) => {
                setResumeText(e.target.value);
                setValidationError(null);
              }}
              disabled={isLoading || isParsingFile}
              placeholder="Paste your resume text here (or upload a PDF, DOCX, or TXT file above)..."
              className="input-glass w-full min-h-[210px] resize-y px-3.5 py-3 text-sm leading-relaxed"
            />
            {isResumeOverLimit && (
              <p className="mt-1.5 text-xs text-[var(--accent-yellow)]">
                Long resume detected — first 8,000 characters will be analyzed.
              </p>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <label
                htmlFor="matcher-job-input"
                className="flex items-center gap-2 text-sm font-semibold text-white"
              >
                <Briefcase className="h-4 w-4 text-[var(--accent-coral)]" />
                <span>Target job description</span>
              </label>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setJobDescription(SAMPLE_JOB_POSTING);
                    setValidationError(null);
                  }}
                  disabled={isLoading}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[var(--accent-aqua)] hover:underline cursor-pointer"
                >
                  <FileText className="h-3.5 w-3.5" />
                  <span>Use sample posting</span>
                </button>
                <span className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
                  {jobDescription.length.toLocaleString()} chars
                </span>
              </div>
            </div>

            <textarea
              id="matcher-job-input"
              rows={11}
              value={jobDescription}
              onChange={(e) => {
                setJobDescription(e.target.value);
                setValidationError(null);
              }}
              disabled={isLoading}
              placeholder="Paste the target job or internship description here..."
              className="input-glass w-full min-h-[268px] resize-y px-3.5 py-3 text-sm leading-relaxed"
            />
            {isJobOverLimit && (
              <p className="mt-1.5 text-xs text-[var(--accent-yellow)]">
                Long job description detected — first 8,000 characters will be analyzed.
              </p>
            )}
          </div>
        </div>

        <p className="text-xs text-[var(--text-muted)]">
          Privacy note: Your resume text is kept only in memory for this browser session and is never saved or logged.
        </p>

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
            onClick={handleMatch}
            disabled={isLoading || isParsingFile}
            className="btn-primary-pill inline-flex min-h-[44px] items-center justify-center gap-2 px-6 py-2.5 text-sm cursor-pointer whitespace-nowrap"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Matching resume...</span>
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                <span>Match</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleClear}
            disabled={isLoading || (!resumeText && !jobDescription && !result)}
            className="btn-ghost-pill inline-flex min-h-[44px] items-center gap-1.5 px-4 py-2.5 text-sm font-semibold cursor-pointer whitespace-nowrap"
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
              <h2 className="text-base font-bold text-white">Unable to match right now</h2>
              <p className="mt-1 text-sm">{apiError}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleMatch}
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
          {truncationNotice && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] px-5 py-3.5 text-sm text-[var(--status-warn-text)]">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-yellow)]" />
              <span>{truncationNotice}</span>
            </div>
          )}

          <article className="glass-card p-6 sm:p-8">
            <div className="flex flex-col sm:flex-row sm:items-center gap-6">
              <div className="relative flex h-32 w-32 shrink-0 items-center justify-center">
                <svg className="h-32 w-32 -rotate-90" viewBox="0 0 120 120" aria-hidden="true">
                  <circle
                    cx="60"
                    cy="60"
                    r={radius}
                    fill="none"
                    strokeWidth="11"
                    style={{ stroke: "var(--chart-track)" }}
                  />
                  <circle
                    cx="60"
                    cy="60"
                    r={radius}
                    fill="none"
                    strokeWidth="11"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={dashOffset}
                    style={{ stroke: gauge.strokeColor }}
                    className="transition-all duration-500"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-mono text-2xl font-bold text-white tabular-nums">
                    {score}%
                  </span>
                  <span className="text-[11px] font-medium text-[var(--text-muted)]">
                    Match score
                  </span>
                </div>
              </div>

              <div className="flex-1 grid grid-cols-1 gap-5 md:grid-cols-2">
                <div>
                  <div className={`text-sm font-bold mb-2 ${gauge.textClass}`}>
                    {gauge.label} · Strengths
                  </div>
                  <ul className="space-y-2 text-sm text-[var(--text-secondary)]">
                    {result.strengths.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-mint)]" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <div className="text-sm font-bold text-[var(--accent-yellow)] mb-2">
                    Gaps &amp; Weaknesses
                  </div>
                  <ul className="space-y-2 text-sm text-[var(--text-secondary)]">
                    {result.weaknesses.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-yellow)]" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </article>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <article className="glass-card border-[var(--status-success-border)] bg-[var(--status-success-bg)] p-6">
              <div className="flex items-center justify-between gap-2 mb-4">
                <h2 className="flex items-center gap-2 text-lg font-bold text-white">
                  <CheckCircle2 className="h-5 w-5 text-[var(--accent-mint)]" />
                  <span>Matched Keywords</span>
                </h2>
                <span className="font-mono text-xs font-bold text-[var(--accent-mint)] tabular-nums">
                  {result.matchedKeywords.length} found
                </span>
              </div>

              {result.matchedKeywords.length === 0 ? (
                <p className="text-sm text-[var(--text-secondary)]">
                  No direct keyword overlaps were detected yet.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {result.matchedKeywords.map((kw, idx) => (
                    <span
                      key={`${kw}-${idx}`}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[var(--status-success-border)] bg-white/10 px-3.5 py-1 text-sm font-semibold text-white"
                    >
                      <Check className="h-3.5 w-3.5 text-[var(--accent-mint)]" />
                      <span>{kw}</span>
                    </span>
                  ))}
                </div>
              )}
            </article>

            <article className="glass-card border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-6">
              <div className="flex items-center justify-between gap-2 mb-4">
                <h2 className="flex items-center gap-2 text-lg font-bold text-white">
                  <XCircle className="h-5 w-5 text-[var(--accent-coral)]" />
                  <span>Missing Keywords</span>
                </h2>
                <span className="font-mono text-xs font-bold text-[var(--accent-coral)] tabular-nums">
                  {result.missingKeywords.length} missing
                </span>
              </div>

              {result.missingKeywords.length === 0 ? (
                <p className="text-sm text-[var(--text-secondary)]">
                  Great job—all major keywords from the posting are already covered!
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {result.missingKeywords.map((kw, idx) => (
                    <span
                      key={`${kw}-${idx}`}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[var(--status-danger-border)] bg-white/10 px-3.5 py-1 text-sm font-semibold text-white"
                    >
                      <XCircle className="h-3.5 w-3.5 text-[var(--accent-coral)]" />
                      <span>{kw}</span>
                    </span>
                  ))}
                </div>
              )}
            </article>
          </div>

          <article className="glass-card p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <div>
                <h2 className="text-xl font-bold text-white">
                  <span aria-hidden="true" className="mr-2">
                    ✍️
                  </span>
                  Suggested Bullet Improvements
                </h2>
                <p className="mt-1 text-sm text-[var(--text-secondary)]">
                  Specific ways to rewrite or sharpen your resume for this posting.
                </p>
              </div>

              <button
                type="button"
                onClick={handleCopySuggestions}
                className="btn-secondary-pill inline-flex min-h-[40px] items-center gap-1.5 px-4 py-2 text-xs sm:text-sm cursor-pointer whitespace-nowrap shrink-0"
              >
                {copiedSuggestions ? (
                  <>
                    <Check className="h-4 w-4 text-[var(--accent-mint)]" />
                    <span className="text-[var(--accent-mint)] font-bold">Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4 text-[var(--accent-aqua)]" />
                    <span>Copy suggestions</span>
                  </>
                )}
              </button>
            </div>

            <div className="space-y-4">
              {result.suggestedImprovements.map((item, idx) => (
                <div key={idx} className="glass-panel p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <span className="rounded-full bg-[rgba(155,232,245,0.16)] border border-[var(--border-glass)] px-3 py-0.5 text-xs font-bold text-[var(--accent-aqua)]">
                      {item.section}
                    </span>
                    <span className="text-xs text-[var(--text-muted)]">
                      {item.originalFocus}
                    </span>
                  </div>
                  <p className="text-sm sm:text-base font-bold text-white leading-relaxed">
                    “{item.rewrittenBullet}”
                  </p>
                  <p className="mt-2 text-xs sm:text-sm text-[var(--text-secondary)]">
                    <span className="font-semibold text-[var(--accent-aqua)]">
                      Why it helps:
                    </span>{" "}
                    {item.whyItHelps}
                  </p>
                </div>
              ))}
            </div>
          </article>
        </div>
      )}
    </section>
  );
}
