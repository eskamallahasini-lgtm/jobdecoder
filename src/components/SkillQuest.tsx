import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Award,
  CheckCircle2,
  Flame,
  Loader2,
  Lock,
  RefreshCw,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  XCircle,
  Zap,
} from "lucide-react";
import type {
  BadgeDefinition,
  ProgressState,
  ProjectDifficulty,
  QuizQuestion,
} from "../types/growthTools";
import {
  awardXP,
  BADGE_CATALOG,
  getIsoWeekString,
  getLevelInfo,
  getLocalDateString,
  getProgressState,
  PROGRESS_UPDATED_EVENT,
  recordQuizCompletion,
  setSoundPreference,
} from "../utils/progressStore";

const PRESET_SKILLS = [
  "HTML & CSS",
  "JavaScript",
  "React",
  "Git & GitHub",
  "REST APIs",
  "Python",
  "SQL",
  "TypeScript",
];

const DEMO_RIVALS = [
  { name: "Samira K. (Demo)", xp: 1120, level: 5 },
  { name: "Leo T. (Demo)", xp: 640, level: 4 },
  { name: "Priya M. (Demo)", xp: 310, level: 3 },
  { name: "Alex R. (Demo)", xp: 120, level: 2 },
];

function playTone(enabled: boolean, kind: "correct" | "wrong" | "levelup") {
  if (!enabled || typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    const now = ctx.currentTime;
    if (kind === "correct") {
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.setValueAtTime(659.25, now + 0.08);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.start(now);
      osc.stop(now + 0.23);
    } else if (kind === "wrong") {
      osc.frequency.setValueAtTime(240, now);
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.start(now);
      osc.stop(now + 0.19);
    } else {
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.setValueAtTime(659.25, now + 0.09);
      osc.frequency.setValueAtTime(783.99, now + 0.18);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      osc.start(now);
      osc.stop(now + 0.38);
    }
  } catch {
    // ignore audio errors
  }
}

export function SkillQuest() {
  const [progress, setProgress] = useState<ProgressState>(() => getProgressState());

  const [selectedSkill, setSelectedSkill] = useState("JavaScript");
  const [customSkill, setCustomSkill] = useState("");
  const [difficulty, setDifficulty] = useState<ProjectDifficulty>("Beginner");
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[] | null>(null);
  const [quizSessionKey, setQuizSessionKey] = useState<string>("");
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [quizFinished, setQuizFinished] = useState(false);
  const [lastQuizXp, setLastQuizXp] = useState<number | null>(null);
  const [quizLoading, setQuizLoading] = useState(false);
  const [quizError, setQuizError] = useState<string | null>(null);

  const [levelUpModal, setLevelUpModal] = useState<{ level: number; title: string } | null>(
    null
  );
  const [badgePopup, setBadgePopup] = useState<BadgeDefinition | null>(null);
  const [questMessage, setQuestMessage] = useState<string | null>(null);

  useEffect(() => {
    const sync = () => setProgress(getProgressState());
    window.addEventListener(PROGRESS_UPDATED_EVENT, sync);
    return () => window.removeEventListener(PROGRESS_UPDATED_EVENT, sync);
  }, []);

  const levelInfo = getLevelInfo(progress.xp);
  const todayKey = getLocalDateString();
  const weekKey = getIsoWeekString();

  const last7Days = useMemo(() => {
    const days: Array<{ dateStr: string; label: string; active: boolean; isToday: boolean }> =
      [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = getLocalDateString(d);
      const label = d.toLocaleDateString(undefined, { weekday: "short" }).slice(0, 2);
      days.push({
        dateStr,
        label,
        active: progress.activeDates.includes(dateStr),
        isToday: i === 0,
      });
    }
    return days;
  }, [progress.activeDates]);

  const handleCelebration = (res: ReturnType<typeof awardXP>) => {
    setProgress(res.state);
    if (res.leveledUp) {
      playTone(res.state.soundEnabled, "levelup");
      setLevelUpModal({ level: res.newLevel.level, title: res.newLevel.title });
    }
    if (res.newlyUnlockedBadges.length > 0) {
      setBadgePopup(res.newlyUnlockedBadges[0]);
      window.setTimeout(() => setBadgePopup(null), 4500);
    }
  };

  const activeQuizSkill = customSkill.trim() || selectedSkill;

  const handleStartQuiz = async () => {
    if (!activeQuizSkill || activeQuizSkill.length < 2) {
      setQuizError("Please pick or enter a skill to practice.");
      return;
    }

    setQuizError(null);
    setQuizLoading(true);
    setQuizQuestions(null);
    setCurrentIdx(0);
    setSelectedOption(null);
    setCorrectCount(0);
    setQuizFinished(false);
    setLastQuizXp(null);

    try {
      const response = await fetch("/api/skill-quiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          skill: activeQuizSkill,
          difficulty,
        }),
      });

      const data = (await response.json()) as {
        questions?: QuizQuestion[];
        error?: string;
      };

      if (!response.ok || !Array.isArray(data.questions) || data.questions.length === 0) {
        throw new Error(
          data.error || "Could not generate a quiz right now. Please try again."
        );
      }

      setQuizQuestions(data.questions);
      setQuizSessionKey(
        `quiz:${activeQuizSkill.toLowerCase()}:${difficulty}:${Date.now()}`
      );
    } catch (err) {
      setQuizError(
        err instanceof Error ? err.message : "Failed to generate quiz."
      );
    } finally {
      setQuizLoading(false);
    }
  };

  const handleChooseOption = (optIdx: number) => {
    if (selectedOption !== null || !quizQuestions) return;
    setSelectedOption(optIdx);
    const isCorrect = optIdx === quizQuestions[currentIdx].correctAnswerIndex;
    if (isCorrect) {
      setCorrectCount((c) => c + 1);
      playTone(progress.soundEnabled, "correct");
    } else {
      playTone(progress.soundEnabled, "wrong");
    }
  };

  const handleNextQuestion = () => {
    if (!quizQuestions) return;
    if (currentIdx < quizQuestions.length - 1) {
      setCurrentIdx((idx) => idx + 1);
      setSelectedOption(null);
    } else {
      setQuizFinished(true);
      const result = recordQuizCompletion(
        activeQuizSkill,
        correctCount,
        quizQuestions.length,
        quizSessionKey
      );
      setLastQuizXp(result.xpEarned);
      handleCelebration(result);
    }
  };

  const dailyQuests = [
    {
      id: `daily_quiz:${todayKey}`,
      title: "Complete a skill quiz",
      xp: 40,
      ready: progress.lastActiveDate === todayKey && progress.quizzesCompleted > 0,
      hint: "Finish any 5-question quiz above to unlock",
    },
    {
      id: `daily_skill:${todayKey}`,
      title: "Learn one new concept or skill",
      xp: 25,
      ready: true,
      hint: "Read documentation or practice a new concept today",
    },
    {
      id: `daily_20min:${todayKey}`,
      title: "Spend 20 minutes focused learning",
      xp: 30,
      ready: true,
      hint: "Complete a 20-minute study sprint",
    },
  ];

  const weeklyChallenges = [
    {
      id: `weekly_3quizzes:${weekKey}`,
      title: "Complete 3 skill quizzes",
      xp: 100,
      ready: progress.quizzesCompleted >= 3,
      progressText: `${Math.min(3, progress.quizzesCompleted)} / 3 quizzes`,
    },
    {
      id: `weekly_perfect:${weekKey}`,
      title: "Achieve a 5/5 perfect quiz score",
      xp: 120,
      ready: progress.perfectQuizzes >= 1,
      progressText: progress.perfectQuizzes >= 1 ? "Achieved!" : "0 / 1 perfect score",
    },
  ];

  const handleClaimQuest = (questId: string, title: string, xp: number) => {
    const res = awardXP(xp, title, questId);
    if (!res.awarded) {
      setQuestMessage("You already claimed XP for this quest!");
      window.setTimeout(() => setQuestMessage(null), 2500);
      return;
    }
    setQuestMessage(`+${res.xpEarned} XP earned for "${title}"!`);
    window.setTimeout(() => setQuestMessage(null), 3000);
    handleCelebration(res);
  };

  const skillTreeNodes = useMemo(() => {
    const names = Array.from(
      new Set([...PRESET_SKILLS, ...Object.keys(progress.skillProgress)])
    );
    return names.map((name) => {
      const stats = progress.skillProgress[name] || { quizzesPassed: 0, bestScore: 0 };
      const fillPercent = Math.min(
        100,
        Math.round((stats.bestScore / 5) * 60 + Math.min(2, stats.quizzesPassed) * 20)
      );
      return {
        name,
        quizzesPassed: stats.quizzesPassed,
        bestScore: stats.bestScore,
        fillPercent,
      };
    });
  }, [progress.skillProgress]);

  const leaderboard = useMemo(() => {
    const entries = [
      ...DEMO_RIVALS.map((r) => ({ ...r, isUser: false })),
      {
        name: "You",
        xp: progress.xp,
        level: levelInfo.level,
        isUser: true,
      },
    ];
    return entries.sort((a, b) => b.xp - a.xp);
  }, [progress.xp, levelInfo.level]);

  return (
    <section className="mx-auto max-w-5xl pt-8 pb-16 sm:pt-10 space-y-8">
      {/* Badge Unlock Toast */}
      {badgePopup && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-3 rounded-2xl border border-[var(--accent-yellow)] bg-[var(--bg-sidebar)] px-5 py-3.5 text-white shadow-xl animate-fade-slide-up"
        >
          <span className="text-2xl" aria-hidden="true">
            {badgePopup.emoji}
          </span>
          <div>
            <div className="text-xs font-bold text-[var(--accent-yellow)]">
              Badge Unlocked!
            </div>
            <div className="text-sm font-bold">{badgePopup.name}</div>
          </div>
        </div>
      )}

      {/* Level-Up Modal with CSS-Variable Recolored Confetti */}
      {levelUpModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Level up celebration"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#18123c]/75 p-4 backdrop-blur-sm"
        >
          <div className="glass-card relative w-full max-w-md overflow-hidden border-[var(--border-active)] bg-[var(--bg-sidebar)] p-7 text-center text-white shadow-2xl">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 flex justify-around opacity-90 motion-reduce:hidden"
            >
              <span
                className="h-3 w-2 rotate-12 rounded-xs animate-bounce"
                style={{ backgroundColor: "var(--confetti-1)" }}
              />
              <span
                className="h-3 w-2 -rotate-12 rounded-xs animate-bounce"
                style={{ backgroundColor: "var(--confetti-2)", animationDelay: "120ms" }}
              />
              <span
                className="h-3 w-2 rotate-45 rounded-xs animate-bounce"
                style={{ backgroundColor: "var(--confetti-3)", animationDelay: "220ms" }}
              />
              <span
                className="h-3 w-2 -rotate-45 rounded-xs animate-bounce"
                style={{ backgroundColor: "var(--confetti-4)", animationDelay: "80ms" }}
              />
            </div>

            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[rgba(246,193,119,0.2)] border border-[var(--accent-yellow)]/50 text-[var(--accent-yellow)] mb-4">
              <Trophy className="h-8 w-8" />
            </div>
            <div className="text-xs font-bold tracking-wider text-[var(--accent-aqua)]">
              LEVEL UP!
            </div>
            <h2 className="mt-1 text-3xl font-extrabold text-white">
              Level {levelUpModal.level} · {levelUpModal.title}
            </h2>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">
              Keep building momentum—your consistency is paying off!
            </p>
            <button
              type="button"
              onClick={() => setLevelUpModal(null)}
              className="btn-primary-pill mt-6 inline-flex items-center justify-center px-6 py-2.5 text-sm cursor-pointer"
            >
              Keep Going
            </button>
          </div>
        </div>
      )}

      {/* Top Gamified Hero */}
      <div className="glass-card border-[var(--border-glass)] bg-gradient-to-br from-[var(--bg-sidebar)]/95 via-[var(--bg-base)]/90 to-[var(--bg-sidebar)]/95 p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-bold text-[var(--accent-aqua)]">
              <Sparkles className="h-4 w-4" />
              <span>Skill Quest Arena</span>
            </div>
            <h1 className="mt-1 text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
              Level {levelInfo.level}:{" "}
              <span className="text-gradient-aqua">{levelInfo.title}</span>
            </h1>
          </div>

          <button
            type="button"
            onClick={() => {
              const next = setSoundPreference(!progress.soundEnabled);
              setProgress(next);
            }}
            className="btn-secondary-pill inline-flex items-center gap-2 self-start sm:self-auto px-4 py-2 text-xs cursor-pointer"
          >
            {progress.soundEnabled ? (
              <>
                <Volume2 className="h-4 w-4 text-[var(--accent-mint)]" />
                <span>Sound: On</span>
              </>
            ) : (
              <>
                <VolumeX className="h-4 w-4 text-[var(--text-muted)]" />
                <span>Sound: Off</span>
              </>
            )}
          </button>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="glass-panel p-4">
            <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
              <span>Total XP</span>
              <Zap className="h-4 w-4 text-[var(--accent-yellow)]" />
            </div>
            <div className="mt-1 font-mono text-2xl font-bold text-white tabular-nums">
              {progress.xp.toLocaleString()} XP
            </div>
            <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[var(--chart-track)]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[var(--accent-aqua)] to-[var(--accent-sky)] transition-all duration-500"
                style={{ width: `${levelInfo.progressPercent}%` }}
              />
            </div>
            <div className="mt-1.5 font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
              {levelInfo.nextLevelXp
                ? `${progress.xp - levelInfo.minXp} / ${
                    levelInfo.nextLevelXp - levelInfo.minXp
                  } XP to Level ${levelInfo.level + 1}`
                : "Max level reached!"}
            </div>
          </div>

          <div className="glass-panel p-4">
            <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
              <span>Daily Streak</span>
              <Flame className="h-4 w-4 text-[var(--accent-coral)]" />
            </div>
            <div className="mt-1 font-mono text-2xl font-bold text-white tabular-nums">
              {progress.streak} {progress.streak === 1 ? "day" : "days"}
            </div>
            <div className="mt-2.5 grid grid-cols-7 gap-1">
              {last7Days.map((day) => (
                <div key={day.dateStr} className="flex flex-col items-center gap-1">
                  <div
                    title={day.dateStr}
                    className={`flex h-6 w-6 items-center justify-center rounded-lg text-[10px] font-bold ${
                      day.active
                        ? "bg-[var(--accent-coral)] text-[var(--bg-dark-ink)]"
                        : day.isToday
                        ? "border border-[var(--accent-aqua)] text-[var(--accent-aqua)]"
                        : "bg-white/10 text-[var(--text-muted)]"
                    }`}
                  >
                    {day.active ? "✓" : day.label}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="glass-panel p-4">
            <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
              <span>Achievements</span>
              <Award className="h-4 w-4 text-[var(--accent-pink)]" />
            </div>
            <div className="mt-1 font-mono text-2xl font-bold text-white tabular-nums">
              {progress.unlockedBadges.length} / {BADGE_CATALOG.length} Badges
            </div>
            <div className="mt-2 font-mono text-xs text-[var(--text-muted)] tabular-nums">
              {progress.quizzesCompleted} quizzes completed · {progress.perfectQuizzes} perfect
            </div>
          </div>
        </div>
      </div>

      {/* Interactive AI Skill Quiz */}
      <div className="glass-card p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="text-xl font-bold text-white">
              <span aria-hidden="true" className="mr-2">
                ⚡
              </span>
              AI Skill Practice Quiz
            </h2>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Pick any skill to take a quick 5-question quiz and earn XP (+25 bonus XP for 5/5).
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {PRESET_SKILLS.map((skill) => {
              const active = !customSkill.trim() && selectedSkill === skill;
              return (
                <button
                  key={skill}
                  type="button"
                  onClick={() => {
                    setSelectedSkill(skill);
                    setCustomSkill("");
                  }}
                  disabled={quizLoading}
                  className={`rounded-full border px-4 py-1.5 text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                    active
                      ? "border-transparent bg-gradient-to-r from-[var(--accent-aqua)] to-[var(--accent-sky)] text-[var(--bg-dark-ink)] shadow-sm"
                      : "border-[var(--border-subtle)] bg-white/6 text-[var(--text-secondary)] hover:text-white"
                  }`}
                >
                  {skill}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <input
                type="text"
                value={customSkill}
                onChange={(e) => setCustomSkill(e.target.value)}
                disabled={quizLoading}
                placeholder="Or type any custom skill (e.g. Docker, Tailwind CSS, Pandas)..."
                className="input-pill w-full px-4 py-2.5 text-sm"
              />
            </div>

            <div className="grid grid-cols-3 gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-input)] p-1">
              {(["Beginner", "Intermediate", "Advanced"] as ProjectDifficulty[]).map(
                (lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setDifficulty(lvl)}
                    disabled={quizLoading}
                    className={`rounded-full py-1.5 px-1 text-xs font-bold transition-all cursor-pointer ${
                      difficulty === lvl
                        ? "bg-gradient-to-r from-[var(--accent-aqua)] to-[var(--accent-sky)] text-[var(--bg-dark-ink)] shadow-xs"
                        : "text-[var(--text-secondary)] hover:text-white"
                    }`}
                  >
                    {lvl}
                  </button>
                )
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleStartQuiz()}
            disabled={quizLoading}
            className="btn-primary-pill inline-flex min-h-[44px] items-center gap-2 px-6 py-2.5 text-sm cursor-pointer"
          >
            {quizLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Generating {activeQuizSkill} quiz...</span>
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                <span>Start 5-Question Quiz ({activeQuizSkill})</span>
              </>
            )}
          </button>
        </div>

        {quizError && (
          <div
            role="alert"
            className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-4 py-3 text-sm text-[var(--status-danger-text)]"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-[var(--accent-coral)]" />
              <span>{quizError}</span>
            </div>
            <button
              type="button"
              onClick={() => void handleStartQuiz()}
              className="btn-primary-pill inline-flex items-center gap-1.5 px-4 py-1.5 text-xs cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Retry</span>
            </button>
          </div>
        )}

        {quizQuestions && !quizFinished && (
          <div className="mt-6 rounded-2xl border border-[var(--border-glass)] bg-[rgba(155,232,245,0.08)] p-5 sm:p-6">
            <div className="flex items-center justify-between text-xs font-mono font-bold text-[var(--accent-aqua)] tabular-nums mb-3">
              <span>
                Question {currentIdx + 1} of {quizQuestions.length}
              </span>
              <span>Score: {correctCount}</span>
            </div>

            <h3 className="text-base sm:text-lg font-bold text-white mb-4">
              {quizQuestions[currentIdx].question}
            </h3>

            <div className="space-y-2.5">
              {quizQuestions[currentIdx].options.map((opt, idx) => {
                const isSelected = selectedOption === idx;
                const isCorrectOpt = idx === quizQuestions[currentIdx].correctAnswerIndex;
                const showResult = selectedOption !== null;

                let btnStyle =
                  "border-[var(--border-subtle)] bg-white/6 text-white hover:border-[var(--border-glass)] hover:bg-white/12";
                if (showResult) {
                  if (isCorrectOpt) {
                    btnStyle =
                      "border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success-text)] font-bold";
                  } else if (isSelected) {
                    btnStyle =
                      "border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger-text)]";
                  } else {
                    btnStyle =
                      "border-[var(--border-subtle)] bg-white/4 text-[var(--text-muted)] opacity-70";
                  }
                }

                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={showResult}
                    onClick={() => handleChooseOption(idx)}
                    className={`flex w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left text-sm sm:text-base transition-colors cursor-pointer disabled:cursor-default ${btnStyle}`}
                  >
                    <span>{opt}</span>
                    {showResult && isCorrectOpt && (
                      <CheckCircle2 className="h-5 w-5 shrink-0 text-[var(--accent-mint)]" />
                    )}
                    {showResult && isSelected && !isCorrectOpt && (
                      <XCircle className="h-5 w-5 shrink-0 text-[var(--accent-coral)]" />
                    )}
                  </button>
                );
              })}
            </div>

            {selectedOption !== null && (
              <div className="glass-panel mt-4 p-4">
                <div className="text-sm text-[var(--text-secondary)] leading-relaxed">
                  <span className="font-bold text-[var(--accent-aqua)]">
                    Explanation:{" "}
                  </span>
                  {quizQuestions[currentIdx].explanation}
                </div>
                <div className="mt-3 flex justify-end">
                  <button
                    type="button"
                    onClick={handleNextQuestion}
                    className="btn-primary-pill px-5 py-2 text-sm cursor-pointer"
                  >
                    {currentIdx < quizQuestions.length - 1 ? "Next Question" : "Finish Quiz"}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {quizQuestions && quizFinished && (
          <div className="mt-6 rounded-2xl border border-[var(--status-success-border)] bg-[var(--status-success-bg)] p-6 text-center">
            <div className="text-2xl font-extrabold text-white font-mono tabular-nums">
              You scored {correctCount} / {quizQuestions.length}!
            </div>
            <p className="mt-1.5 text-sm text-[var(--status-success-text)]">
              {lastQuizXp !== null && lastQuizXp > 0
                ? `You earned +${lastQuizXp} XP${
                    correctCount === quizQuestions.length
                      ? " (includes +25 Perfect Score bonus!)"
                      : "!"
                  }`
                : "Quiz completed!"}
            </p>
            <button
              type="button"
              onClick={() => void handleStartQuiz()}
              className="btn-primary-pill mt-4 inline-flex items-center gap-2 px-6 py-2.5 text-sm cursor-pointer"
            >
              <RefreshCw className="h-4 w-4" />
              <span>Try a New Quiz</span>
            </button>
          </div>
        )}
      </div>

      {/* Quests & Challenges */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="glass-card p-6">
          <h2 className="text-lg font-bold text-white mb-1">
            <span aria-hidden="true" className="mr-2">
              🎯
            </span>
            Daily Quests
          </h2>
          <p className="text-xs text-[var(--text-muted)] mb-4">
            Resets daily · Each quest can only be claimed once per day
          </p>

          {questMessage && (
            <div className="mb-3 rounded-2xl border border-[var(--border-glass)] bg-[rgba(155,232,245,0.14)] px-3.5 py-2 text-xs font-bold text-[var(--accent-aqua)]">
              {questMessage}
            </div>
          )}

          <div className="space-y-3">
            {dailyQuests.map((q) => {
              const claimed = progress.claimedRewardKeys.includes(q.id);
              return (
                <div
                  key={q.id}
                  className="glass-panel flex items-center justify-between gap-3 p-3.5"
                >
                  <div>
                    <div className="text-sm font-bold text-white">{q.title}</div>
                    <div className="text-xs text-[var(--text-muted)]">{q.hint}</div>
                  </div>
                  <button
                    type="button"
                    disabled={claimed || !q.ready}
                    onClick={() => handleClaimQuest(q.id, q.title, q.xp)}
                    className={`rounded-full px-3.5 py-1.5 font-mono text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                      claimed
                        ? "bg-[var(--status-success-bg)] text-[var(--accent-mint)] cursor-default"
                        : q.ready
                        ? "btn-primary-pill"
                        : "bg-white/10 text-[var(--text-muted)] cursor-not-allowed"
                    }`}
                  >
                    {claimed ? "Claimed ✓" : `+${q.xp} XP`}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <div className="glass-card p-6">
          <h2 className="text-lg font-bold text-white mb-1">
            <span aria-hidden="true" className="mr-2">
              🏅
            </span>
            Weekly Challenges
          </h2>
          <p className="text-xs text-[var(--text-muted)] mb-4">
            Resets weekly · Complete skill milestones to unlock bonus XP
          </p>

          <div className="space-y-3">
            {weeklyChallenges.map((c) => {
              const claimed = progress.claimedRewardKeys.includes(c.id);
              return (
                <div
                  key={c.id}
                  className="glass-panel flex items-center justify-between gap-3 p-3.5"
                >
                  <div>
                    <div className="text-sm font-bold text-white">{c.title}</div>
                    <div className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
                      {c.progressText}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={claimed || !c.ready}
                    onClick={() => handleClaimQuest(c.id, c.title, c.xp)}
                    className={`rounded-full px-3.5 py-1.5 font-mono text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                      claimed
                        ? "bg-[var(--status-success-bg)] text-[var(--accent-mint)] cursor-default"
                        : c.ready
                        ? "btn-primary-pill"
                        : "bg-white/10 text-[var(--text-muted)] cursor-not-allowed"
                    }`}
                  >
                    {claimed ? "Claimed ✓" : `+${c.xp} XP`}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Badges Collection */}
      <div className="glass-card p-6 sm:p-7">
        <h2 className="text-lg font-bold text-white mb-4">
          <span aria-hidden="true" className="mr-2">
            🎖️
          </span>
          Badges Collection
        </h2>
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {BADGE_CATALOG.map((badge) => {
            const isUnlocked = progress.unlockedBadges.includes(badge.id);
            return (
              <div
                key={badge.id}
                className={`rounded-2xl border p-4 transition-all ${
                  isUnlocked
                    ? "border-[var(--border-active)] bg-[rgba(155,232,245,0.14)] shadow-[var(--glow-aqua)]"
                    : "border-[var(--border-subtle)] bg-white/4 opacity-70"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-2xl" aria-hidden="true">
                    {badge.emoji}
                  </span>
                  {isUnlocked ? (
                    <span className="rounded-full bg-gradient-to-r from-[var(--accent-aqua)] to-[var(--accent-sky)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--bg-dark-ink)]">
                      Unlocked
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--text-muted)]">
                      <Lock className="h-3 w-3" />
                      Locked
                    </span>
                  )}
                </div>
                <div className="mt-2.5 text-base font-bold text-white">
                  {badge.name}
                </div>
                <p className="mt-1 text-xs text-[var(--text-secondary)] leading-relaxed">
                  {isUnlocked ? badge.description : `Unlock condition: ${badge.condition}`}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Skill Tree & Practice Leaderboard */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="glass-card p-6">
          <h2 className="text-lg font-bold text-white mb-1">
            <span aria-hidden="true" className="mr-2">
              🌳
            </span>
            Skill Tree
          </h2>
          <p className="text-xs text-[var(--text-muted)] mb-4">
            Nodes fill up as you complete quizzes for each skill
          </p>
          <div className="grid grid-cols-2 gap-3">
            {skillTreeNodes.map((node) => (
              <div key={node.name} className="glass-panel p-3.5">
                <div className="flex items-center justify-between gap-2 text-sm font-bold text-white">
                  <span className="truncate">{node.name}</span>
                  <span className="font-mono text-xs text-[var(--accent-aqua)] tabular-nums">
                    {node.fillPercent}%
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--chart-track)]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[var(--accent-aqua)] to-[var(--accent-sky)] transition-all duration-300"
                    style={{ width: `${node.fillPercent}%` }}
                  />
                </div>
                <div className="mt-1.5 font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                  Best: {node.bestScore}/5 · {node.quizzesPassed} passed
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="glass-card p-6">
          <div className="flex items-center justify-between gap-2 mb-1">
            <h2 className="text-lg font-bold text-white">
              <span aria-hidden="true" className="mr-2">
                📊
              </span>
              Practice Leaderboard
            </h2>
            <span className="text-[11px] font-semibold text-[var(--text-muted)]">
              Sample demo rivals
            </span>
          </div>
          <p className="text-xs text-[var(--text-muted)] mb-4">
            Compare your XP against sample student rivals for motivation (demo profiles, not live users).
          </p>

          <div className="space-y-2.5">
            {leaderboard.map((entry, idx) => (
              <div
                key={entry.name}
                className={`flex items-center justify-between rounded-2xl border px-4 py-3 ${
                  entry.isUser
                    ? "border-[var(--border-active)] bg-[rgba(155,232,245,0.16)]"
                    : "border-[var(--border-subtle)] bg-white/5"
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="font-mono text-sm font-bold text-[var(--accent-yellow)] tabular-nums w-6">
                    #{idx + 1}
                  </span>
                  <div>
                    <div
                      className={`text-sm font-bold ${
                        entry.isUser ? "text-[var(--accent-aqua)]" : "text-white"
                      }`}
                    >
                      {entry.name}
                    </div>
                    <div className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                      Level {entry.level}
                    </div>
                  </div>
                </div>
                <div className="font-mono text-sm font-bold text-[var(--accent-aqua)] tabular-nums">
                  {entry.xp.toLocaleString()} XP
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
