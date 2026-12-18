export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
}

export type ProjectDifficulty = "Beginner" | "Intermediate" | "Advanced";
export type ProjectStatus = "saved" | "started" | "completed";

export interface ProjectIdea {
  id: string;
  title: string;
  description: string;
  difficulty: ProjectDifficulty;
  estimatedTime: string;
  skillsPracticed: string[];
  suggestedTechStack: string[];
  keyFeatures: string[];
  stretchGoals: string[];
  whyThisProject: string;
}

export interface SavedProject extends ProjectIdea {
  status: ProjectStatus;
  updatedAt: string;
}

export interface QuizQuestion {
  question: string;
  options: string[];
  correctAnswerIndex: number;
  explanation: string;
}

export interface SkillQuiz {
  id: string;
  skill: string;
  difficulty: ProjectDifficulty;
  questions: QuizQuestion[];
}

export interface BadgeDefinition {
  id: string;
  name: string;
  description: string;
  condition: string;
  emoji: string;
}

export interface ProgressState {
  xp: number;
  streak: number;
  lastActiveDate: string | null;
  activeDates: string[];
  unlockedBadges: string[];
  claimedRewardKeys: string[];
  quizzesCompleted: number;
  perfectQuizzes: number;
  skillProgress: Record<string, { quizzesPassed: number; bestScore: number }>;
  soundEnabled: boolean;
}

export interface ReadinessSnapshot {
  date: string;
  score: number;
}

export interface NextBestAction {
  title: string;
  reason: string;
  targetPage: "skill-gap" | "roadmap" | "resume-matcher" | "projects" | "skill-quest";
}
