import type { BadgeDefinition, ProgressState } from "../types/growthTools";

const PROGRESS_STORAGE_KEY = "jobdecoder_progress_v1";
export const PROGRESS_UPDATED_EVENT = "jobdecoder-progress-updated";

export interface LevelInfo {
  level: number;
  title: string;
  minXp: number;
  nextLevelXp: number | null;
  progressPercent: number;
}

const LEVELS = [
  { level: 1, title: "Novice", minXp: 0 },
  { level: 2, title: "Explorer", minXp: 100 },
  { level: 3, title: "Builder", minXp: 250 },
  { level: 4, title: "Achiever", minXp: 500 },
  { level: 5, title: "Expert", minXp: 900 },
  { level: 6, title: "Master", minXp: 1500 },
];

export const BADGE_CATALOG: BadgeDefinition[] = [
  {
    id: "first_steps",
    name: "First Steps",
    description: "Started your career quest by earning your first XP.",
    condition: "Earn any XP",
    emoji: "🌱",
  },
  {
    id: "streak_3",
    name: "3-Day Streak",
    description: "Showed up consistently for 3 days in a row.",
    condition: "Reach a 3-day streak",
    emoji: "🔥",
  },
  {
    id: "streak_7",
    name: "7-Day Streak",
    description: "Built an unstoppable 7-day learning habit.",
    condition: "Reach a 7-day streak",
    emoji: "⚡",
  },
  {
    id: "quiz_master",
    name: "Quiz Master",
    description: "Completed 3 skill practice quizzes.",
    condition: "Complete 3 skill quizzes",
    emoji: "🧠",
  },
  {
    id: "perfect_score",
    name: "Perfect Score",
    description: "Answered every question right on a 5-question quiz.",
    condition: "Score 5/5 on any quiz",
    emoji: "🏆",
  },
  {
    id: "skill_collector",
    name: "Skill Collector",
    description: "Completed quizzes across 3 different skills.",
    condition: "Practice 3 distinct skills",
    emoji: "💎",
  },
];

const DEFAULT_PROGRESS: ProgressState = {
  xp: 0,
  streak: 0,
  lastActiveDate: null,
  activeDates: [],
  unlockedBadges: [],
  claimedRewardKeys: [],
  quizzesCompleted: 0,
  perfectQuizzes: 0,
  skillProgress: {},
  soundEnabled: false,
};

let memoryFallbackState: ProgressState = { ...DEFAULT_PROGRESS };

export function getLocalDateString(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getIsoWeekString(date = new Date()): string {
  const copy = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = copy.getUTCDay() || 7;
  copy.setUTCDate(copy.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(copy.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((copy.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${copy.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

function getYesterdayDateString(today = new Date()): string {
  const y = new Date(today);
  y.setDate(y.getDate() - 1);
  return getLocalDateString(y);
}

function normalizeState(raw: Partial<ProgressState> | null): ProgressState {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_PROGRESS };
  }
  const today = getLocalDateString();
  const yesterday = getYesterdayDateString();
  const lastActive = typeof raw.lastActiveDate === "string" ? raw.lastActiveDate : null;

  // Reset streak if a full day has been missed
  const validStreak =
    lastActive === today || lastActive === yesterday ? Number(raw.streak) || 0 : 0;

  return {
    xp: typeof raw.xp === "number" && Number.isFinite(raw.xp) ? Math.max(0, raw.xp) : 0,
    streak: validStreak,
    lastActiveDate: lastActive,
    activeDates: Array.isArray(raw.activeDates)
      ? raw.activeDates.filter((d): d is string => typeof d === "string").slice(-30)
      : [],
    unlockedBadges: Array.isArray(raw.unlockedBadges)
      ? raw.unlockedBadges.filter((b): b is string => typeof b === "string")
      : [],
    claimedRewardKeys: Array.isArray(raw.claimedRewardKeys)
      ? raw.claimedRewardKeys.filter((k): k is string => typeof k === "string").slice(-200)
      : [],
    quizzesCompleted: Number(raw.quizzesCompleted) || 0,
    perfectQuizzes: Number(raw.perfectQuizzes) || 0,
    skillProgress:
      raw.skillProgress && typeof raw.skillProgress === "object"
        ? raw.skillProgress
        : {},
    soundEnabled: Boolean(raw.soundEnabled),
  };
}

export function getProgressState(): ProgressState {
  try {
    const raw = window.localStorage.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) return normalizeState(memoryFallbackState);
    const parsed = JSON.parse(raw) as Partial<ProgressState>;
    const normalized = normalizeState(parsed);
    memoryFallbackState = normalized;
    return normalized;
  } catch {
    return normalizeState(memoryFallbackState);
  }
}

function saveProgressState(state: ProgressState): void {
  memoryFallbackState = state;
  try {
    window.localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private browsing errors
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(PROGRESS_UPDATED_EVENT));
  }
}

export function getLevelInfo(xp: number): LevelInfo {
  let current = LEVELS[0];
  let next: (typeof LEVELS)[number] | null = LEVELS[1];

  for (let i = 0; i < LEVELS.length; i++) {
    if (xp >= LEVELS[i].minXp) {
      current = LEVELS[i];
      next = LEVELS[i + 1] ?? null;
    }
  }

  if (!next) {
    return {
      level: current.level,
      title: current.title,
      minXp: current.minXp,
      nextLevelXp: null,
      progressPercent: 100,
    };
  }

  const span = next.minXp - current.minXp;
  const gained = xp - current.minXp;
  const progressPercent = Math.max(0, Math.min(100, Math.round((gained / span) * 100)));

  return {
    level: current.level,
    title: current.title,
    minXp: current.minXp,
    nextLevelXp: next.minXp,
    progressPercent,
  };
}

export interface AwardResult {
  awarded: boolean;
  xpEarned: number;
  leveledUp: boolean;
  newLevel: LevelInfo;
  newlyUnlockedBadges: BadgeDefinition[];
  state: ProgressState;
}

export function unlockBadge(id: string): { unlocked: boolean; badge?: BadgeDefinition; state: ProgressState } {
  const state = getProgressState();
  const badge = BADGE_CATALOG.find((b) => b.id === id);
  if (!badge || state.unlockedBadges.includes(id)) {
    return { unlocked: false, state };
  }
  const updated: ProgressState = {
    ...state,
    unlockedBadges: [...state.unlockedBadges, id],
  };
  saveProgressState(updated);
  return { unlocked: true, badge, state: updated };
}

function evaluateAutoBadges(state: ProgressState): {
  nextBadges: string[];
  newlyUnlocked: BadgeDefinition[];
} {
  const unlocked = new Set(state.unlockedBadges);
  const newlyUnlocked: BadgeDefinition[] = [];

  const check = (id: string, condition: boolean) => {
    if (condition && !unlocked.has(id)) {
      unlocked.add(id);
      const def = BADGE_CATALOG.find((b) => b.id === id);
      if (def) newlyUnlocked.push(def);
    }
  };

  check("first_steps", state.xp > 0);
  check("streak_3", state.streak >= 3);
  check("streak_7", state.streak >= 7);
  check("quiz_master", state.quizzesCompleted >= 3);
  check("perfect_score", state.perfectQuizzes >= 1);
  check("skill_collector", Object.keys(state.skillProgress).length >= 3);

  return {
    nextBadges: Array.from(unlocked),
    newlyUnlocked,
  };
}

export function awardXP(
  amount: number,
  _reason: string,
  uniqueKey?: string
): AwardResult {
  const safeAmount = Math.max(0, Math.round(amount));
  const current = getProgressState();
  const prevLevel = getLevelInfo(current.xp);

  if (safeAmount === 0 || (uniqueKey && current.claimedRewardKeys.includes(uniqueKey))) {
    return {
      awarded: false,
      xpEarned: 0,
      leveledUp: false,
      newLevel: prevLevel,
      newlyUnlockedBadges: [],
      state: current,
    };
  }

  const today = getLocalDateString();
  const yesterday = getYesterdayDateString();

  let nextStreak = current.streak;
  if (current.lastActiveDate !== today) {
    nextStreak = current.lastActiveDate === yesterday ? current.streak + 1 : 1;
  }

  const nextActiveDates = current.activeDates.includes(today)
    ? current.activeDates
    : [...current.activeDates, today].slice(-30);

  const nextClaimed = uniqueKey
    ? [...current.claimedRewardKeys, uniqueKey].slice(-200)
    : current.claimedRewardKeys;

  const candidate: ProgressState = {
    ...current,
    xp: current.xp + safeAmount,
    streak: nextStreak,
    lastActiveDate: today,
    activeDates: nextActiveDates,
    claimedRewardKeys: nextClaimed,
  };

  const { nextBadges, newlyUnlocked } = evaluateAutoBadges(candidate);
  const finalState: ProgressState = {
    ...candidate,
    unlockedBadges: nextBadges,
  };

  saveProgressState(finalState);

  const newLevel = getLevelInfo(finalState.xp);
  return {
    awarded: true,
    xpEarned: safeAmount,
    leveledUp: newLevel.level > prevLevel.level,
    newLevel,
    newlyUnlockedBadges: newlyUnlocked,
    state: finalState,
  };
}

export function recordQuizCompletion(
  skill: string,
  score: number,
  totalQuestions: number,
  quizUniqueKey: string
): AwardResult {
  const current = getProgressState();
  if (current.claimedRewardKeys.includes(quizUniqueKey)) {
    return {
      awarded: false,
      xpEarned: 0,
      leveledUp: false,
      newLevel: getLevelInfo(current.xp),
      newlyUnlockedBadges: [],
      state: current,
    };
  }

  const normalizedSkill = skill.trim() || "General";
  const prevSkill = current.skillProgress[normalizedSkill] || {
    quizzesPassed: 0,
    bestScore: 0,
  };

  const isPerfect = score === totalQuestions && totalQuestions > 0;
  const baseXp = 20 + score * 10;
  const bonusXp = isPerfect ? 25 : 0;

  const updatedSkillProgress = {
    ...current.skillProgress,
    [normalizedSkill]: {
      quizzesPassed: prevSkill.quizzesPassed + (score >= Math.ceil(totalQuestions * 0.6) ? 1 : 0),
      bestScore: Math.max(prevSkill.bestScore, score),
    },
  };

  const preAwardState: ProgressState = {
    ...current,
    quizzesCompleted: current.quizzesCompleted + 1,
    perfectQuizzes: current.perfectQuizzes + (isPerfect ? 1 : 0),
    skillProgress: updatedSkillProgress,
  };
  saveProgressState(preAwardState);

  return awardXP(baseXp + bonusXp, `Completed ${normalizedSkill} quiz`, quizUniqueKey);
}

export function setSoundPreference(enabled: boolean): ProgressState {
  const current = getProgressState();
  const next = { ...current, soundEnabled: enabled };
  saveProgressState(next);
  return next;
}
