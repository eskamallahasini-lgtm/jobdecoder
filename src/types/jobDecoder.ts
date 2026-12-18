export type SkillImportance = "Must-have" | "Good-to-have";

export type DifficultyLevel = "Beginner-friendly" | "Intermediate" | "Advanced";

export interface TechnicalSkill {
  name: string;
  importance: SkillImportance;
  whatItMeans: string;
}

export interface SoftSkill {
  name: string;
  whyItMatters: string;
}

export interface LearningChecklistItem {
  task: string;
  resourceHint: string;
}

export interface LearningChecklistPhase {
  phase: string;
  estimatedTime: string;
  items: LearningChecklistItem[];
}

export interface LearnFirstSkill {
  skill: string;
  reason: string;
}

export interface JobAnalysisResult {
  isValidJobPosting: boolean;
  nonJobNotice?: string;
  roleTitle: string;
  roleType: string;
  simpleExplanation: string;
  dayToDay: string[];
  technicalSkills: TechnicalSkill[];
  softSkills: SoftSkill[];
  qualifications: string[];
  learningChecklist: LearningChecklistPhase[];
  learnFirst: LearnFirstSkill[];
  difficultyLevel: DifficultyLevel;
  difficultyReason: string;
  readinessTip: string;
}
