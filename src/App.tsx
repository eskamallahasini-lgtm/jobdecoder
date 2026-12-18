import { useEffect, useRef, useState } from "react";
import { AlertCircle, RefreshCw } from "lucide-react";
import { Header, TopGreetingBar } from "./components/Header";
import type { AppPage } from "./components/Header";
import {
  InputSection,
  MIN_CHAR_REQUIRED,
} from "./components/InputSection";
import { LoadingSkeleton } from "./components/LoadingSkeleton";
import { ResultsSection } from "./components/ResultsSection";
import { SkillGapAnalyzer } from "./components/SkillGapAnalyzer";
import { LearningRoadmap } from "./components/LearningRoadmap";
import { ResumeMatcher } from "./components/ResumeMatcher";
import { CareerMentor } from "./components/CareerMentor";
import { ProjectRecommendations } from "./components/ProjectRecommendations";
import { SkillQuest } from "./components/SkillQuest";
import { CareerReadiness } from "./components/CareerReadiness";
import { AuthPage } from "./components/AuthPage";
import { ProfileSection } from "./components/ProfileSection";
import { SAMPLE_JOB_POSTING } from "./data/samplePosting";
import type { JobAnalysisResult } from "./types/jobDecoder";
import type { RoadmapPrefill } from "./types/careerTools";
import { getCurrentSession, logoutUser } from "./utils/authService";
import type { AuthSession } from "./utils/authService";

const PAGE_TO_PATH: Record<AppPage, string> = {
  decoder: "/",
  "skill-gap": "/skill-gap",
  roadmap: "/roadmap",
  "resume-matcher": "/resume-matcher",
  mentor: "/mentor",
  projects: "/projects",
  "skill-quest": "/skill-quest",
  readiness: "/readiness",
  profile: "/profile",
};

function pathToPage(pathname: string): AppPage {
  const clean = pathname.replace(/\/+$/, "") || "/";
  const found = (Object.keys(PAGE_TO_PATH) as AppPage[]).find(
    (k) => PAGE_TO_PATH[k] === clean
  );
  return found ?? "decoder";
}

interface AnalyzeApiResponse {
  analysis: JobAnalysisResult;
  wasTruncated: boolean;
  analyzedCharCount: number;
  error?: string;
}

export default function App() {
  const [session, setSession] = useState<AuthSession | null>(() => getCurrentSession());
  const [pathname, setPathname] = useState<string>(
    () => window.location.pathname || "/"
  );
  const [dataVersion, setDataVersion] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [activePage, setActivePage] = useState<AppPage>(() =>
    pathToPage(window.location.pathname || "/")
  );
  const [roadmapPrefill, setRoadmapPrefill] = useState<RoadmapPrefill | null>(null);

  // Sync browser back/forward navigation
  useEffect(() => {
    const onPopState = () => {
      const nextPath = window.location.pathname || "/";
      setPathname(nextPath);
      if (nextPath !== "/login" && nextPath !== "/signup") {
        setActivePage(pathToPage(nextPath));
      }
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  // Route guard: unauthenticated -> /login, authenticated on /login or /signup -> /
  useEffect(() => {
    const cleanPath = pathname.replace(/\/+$/, "") || "/";
    if (!session && cleanPath !== "/login" && cleanPath !== "/signup") {
      window.history.replaceState(null, "", "/login");
      setPathname("/login");
    } else if (session && (cleanPath === "/login" || cleanPath === "/signup")) {
      window.history.replaceState(null, "", "/");
      setPathname("/");
      setActivePage("decoder");
    }
  }, [session, pathname]);

  const [jobText, setJobText] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [analysis, setAnalysis] = useState<JobAnalysisResult | null>(null);
  const [wasTruncated, setWasTruncated] = useState(false);
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const resultsRef = useRef<HTMLElement | null>(null);

  const handleTextChange = (value: string) => {
    setJobText(value);
    if (validationError && value.trim().length >= MIN_CHAR_REQUIRED) {
      setValidationError(null);
    }
    if (apiError) {
      setApiError(null);
    }
  };

  const handleLoadSample = () => {
    setJobText(SAMPLE_JOB_POSTING);
    setValidationError(null);
    setApiError(null);
    textareaRef.current?.focus();
    textareaRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const handleClear = () => {
    setJobText("");
    setValidationError(null);
    setApiError(null);
    setAnalysis(null);
    setWasTruncated(false);
    setCheckedItems({});
    window.scrollTo({ top: 0, behavior: "smooth" });
    window.setTimeout(() => {
      textareaRef.current?.focus();
    }, 250);
  };

  const handleAnalyze = async () => {
    const trimmed = jobText.trim();
    if (trimmed.length < MIN_CHAR_REQUIRED) {
      setValidationError(
        "Please paste a longer job description so I can analyze it properly."
      );
      textareaRef.current?.focus();
      return;
    }

    setValidationError(null);
    setApiError(null);
    setIsLoading(true);
    setAnalysis(null);
    setCheckedItems({});

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ description: trimmed }),
      });

      const payload = (await response.json()) as Partial<AnalyzeApiResponse>;

      if (!response.ok || !payload.analysis) {
        throw new Error(
          payload.error ||
            "We couldn't decode this job description right now. Please try again."
        );
      }

      setAnalysis(payload.analysis);
      setWasTruncated(Boolean(payload.wasTruncated));

      window.setTimeout(() => {
        resultsRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      }, 80);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Something went wrong while decoding this posting. Please try again.";
      setApiError(message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleToggleChecklistItem = (key: string) => {
    setCheckedItems((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const scrollToInput = () => {
    window.setTimeout(() => {
      textareaRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      textareaRef.current?.focus();
    }, 120);
  };

  const handleSelectPage = (page: AppPage) => {
    setActivePage(page);
    setMobileMenuOpen(false);
    const targetPath = PAGE_TO_PATH[page] || "/";
    if (window.location.pathname !== targetPath) {
      window.history.pushState(null, "", targetPath);
      setPathname(targetPath);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleCreateRoadmapFromGap = (targetRole: string, missingSkills: string[]) => {
    setRoadmapPrefill({ targetRole, missingSkills });
    handleSelectPage("roadmap");
  };

  const handleLogout = () => {
    logoutUser();
    setSession(null);
    setAnalysis(null);
    setJobText("");
    setCheckedItems({});
    setRoadmapPrefill(null);
    setMobileMenuOpen(false);
    window.history.pushState(null, "", "/login");
    setPathname("/login");
  };

  if (!session) {
    const authMode = pathname.replace(/\/+$/, "") === "/signup" ? "signup" : "login";
    return (
      <AuthPage
        mode={authMode}
        onSwitchMode={(nextMode) => {
          const nextPath = nextMode === "signup" ? "/signup" : "/login";
          window.history.pushState(null, "", nextPath);
          setPathname(nextPath);
        }}
        onAuthSuccess={(newSession) => {
          setSession(newSession);
          setActivePage("decoder");
          window.history.replaceState(null, "", "/");
          setPathname("/");
        }}
      />
    );
  }

  return (
    <div id="top" className="min-h-screen flex bg-transparent text-white overflow-x-clip">
      <Header
        activePage={activePage}
        onSelectPage={handleSelectPage}
        onJumpToInput={scrollToInput}
        userName={session.name}
        onLogout={handleLogout}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopGreetingBar
          userName={session.name}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onSelectPage={handleSelectPage}
        />

        <main
          key={`${session.userId}-${dataVersion}`}
          className="flex-1 px-4 sm:px-6 lg:px-8"
        >
          {activePage === "decoder" && (
            <>
              <InputSection
                jobText={jobText}
                onChangeText={handleTextChange}
                onAnalyze={handleAnalyze}
                onLoadSample={handleLoadSample}
                onClear={handleClear}
                isLoading={isLoading}
                validationError={validationError}
                textareaRef={textareaRef}
              />

              {/* API Error Callout with Retry */}
              {apiError && !isLoading && (
                <section className="mx-auto max-w-5xl pb-12">
                  <div
                    role="alert"
                    className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-2xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-5 text-[var(--status-danger-text)]"
                  >
                    <div className="flex items-start gap-3">
                      <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-coral)]" />
                      <div>
                        <h2 className="text-base font-bold text-white">
                          Unable to analyze right now
                        </h2>
                        <p className="mt-1 text-sm text-[var(--status-danger-text)]">
                          {apiError}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleAnalyze}
                      className="btn-primary-pill inline-flex min-h-[40px] items-center justify-center gap-2 px-5 py-2 text-sm cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <RefreshCw className="h-4 w-4" />
                      <span>Try again</span>
                    </button>
                  </div>
                </section>
              )}

              {/* Loading Skeleton */}
              {isLoading && <LoadingSkeleton />}

              {/* Results */}
              {analysis && !isLoading && (
                <ResultsSection
                  analysis={analysis}
                  wasTruncated={wasTruncated}
                  checkedItems={checkedItems}
                  onToggleItem={handleToggleChecklistItem}
                  onReset={handleClear}
                  resultsRef={resultsRef}
                />
              )}

              {/* Clean pre-analysis overview shown only before first analysis */}
              {!analysis && !isLoading && !apiError && (
                <section id="how-it-works" className="mx-auto max-w-5xl pb-16 pt-2">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div className="glass-card p-5 transition-transform duration-200 hover:-translate-y-0.5">
                      <div className="text-lg font-bold text-[var(--accent-aqua)]">
                        <span aria-hidden="true" className="mr-2">
                          🎯
                        </span>
                        Plain-English Summary
                      </div>
                      <p className="mt-2 text-sm text-[var(--text-secondary)] leading-relaxed">
                        Translates vague buzzwords and corporate titles into what you would actually work on each day.
                      </p>
                    </div>
                    <div className="glass-card p-5 transition-transform duration-200 hover:-translate-y-0.5">
                      <div className="text-lg font-bold text-[var(--accent-coral)]">
                        <span aria-hidden="true" className="mr-2">
                          🛠️
                        </span>
                        Must-Have vs. Bonus
                      </div>
                      <p className="mt-2 text-sm text-[var(--text-secondary)] leading-relaxed">
                        Separates essential tools from nice-to-have skills so you know what really matters before applying.
                      </p>
                    </div>
                    <div className="glass-card p-5 transition-transform duration-200 hover:-translate-y-0.5">
                      <div className="text-lg font-bold text-[var(--accent-yellow)]">
                        <span aria-hidden="true" className="mr-2">
                          📚
                        </span>
                        Step-by-Step Roadmap
                      </div>
                      <p className="mt-2 text-sm text-[var(--text-secondary)] leading-relaxed">
                        Gives you a top-3 starting list and an interactive checklist with free learning resource hints.
                      </p>
                    </div>
                  </div>
                </section>
              )}
            </>
          )}

          {activePage === "skill-gap" && (
            <SkillGapAnalyzer onCreateRoadmap={handleCreateRoadmapFromGap} />
          )}

          {activePage === "roadmap" && (
            <LearningRoadmap
              prefill={roadmapPrefill}
              onConsumePrefill={() => setRoadmapPrefill(null)}
            />
          )}

          {activePage === "resume-matcher" && <ResumeMatcher />}

          {activePage === "mentor" && <CareerMentor />}

          {activePage === "projects" && <ProjectRecommendations />}

          {activePage === "skill-quest" && <SkillQuest />}

          {activePage === "readiness" && (
            <CareerReadiness onNavigate={handleSelectPage} />
          )}

          {activePage === "profile" && (
            <ProfileSection
              session={session}
              onDataDeleted={() => setDataVersion((v) => v + 1)}
            />
          )}
        </main>

        <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/50 py-5 px-4 text-center text-xs sm:text-sm text-[var(--text-muted)] print:hidden">
          JobDecoder • Campus Career Toolkit
        </footer>
      </div>
    </div>
  );
}
