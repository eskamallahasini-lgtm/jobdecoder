export type ExperienceLevel = "Beginner" | "Intermediate" | "Advanced";

export type SkillGapImportance = "High" | "Medium" | "Low";

export interface MissingSkillItem {
  name: string;
  importance: SkillGapImportance;
  reason: string;
}

export interface SkillGapResult {
  matchedSkills: string[];
  missingSkills: MissingSkillItem[];
  readinessScore: number;
  summary: string;
}

export type LearningStyle = "Videos" | "Reading" | "Projects" | "Mixed";

export interface RoadmapPhase {
  weekLabel: string;
  title: string;
  estimatedHours: number;
  topics: string[];
  recommendedResourceTypes: string[];
  miniProject: string;
}

export interface LearningRoadmapResult {
  targetRole: string;
  totalWeeks: number;
  hoursPerWeek: number;
  learningStyle: string;
  overview: string;
  phases: RoadmapPhase[];
}

export interface RoadmapPrefill {
  targetRole: string;
  missingSkills: string[];
}

export interface ResumeSuggestion {
  section: string;
  originalFocus: string;
  rewrittenBullet: string;
  whyItHelps: string;
}

export interface ResumeMatchResult {
  matchPercentage: number;
  matchedKeywords: string[];
  missingKeywords: string[];
  strengths: string[];
  weaknesses: string[];
  suggestedImprovements: ResumeSuggestion[];
}
