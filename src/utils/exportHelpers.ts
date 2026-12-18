import type { JobAnalysisResult } from "../types/jobDecoder";

export function getChecklistItemKey(phaseIndex: number, itemIndex: number): string {
  return `${phaseIndex}-${itemIndex}`;
}

export function formatChecklistAsText(
  analysis: JobAnalysisResult,
  checkedItems: Record<string, boolean>
): string {
  const lines: string[] = [];
  lines.push(`Learning Checklist for: ${analysis.roleTitle} (${analysis.roleType})`);
  lines.push("=".repeat(50));
  lines.push("");

  analysis.learningChecklist.forEach((phase, phaseIndex) => {
    lines.push(`${phase.phase} (Estimated time: ${phase.estimatedTime})`);
    phase.items.forEach((item, itemIndex) => {
      const key = getChecklistItemKey(phaseIndex, itemIndex);
      const box = checkedItems[key] ? "[x]" : "[ ]";
      lines.push(`  ${box} ${item.task}`);
      lines.push(`      Resource hint: ${item.resourceHint}`);
    });
    lines.push("");
  });

  return lines.join("\n").trim();
}

export function formatFullAnalysisAsText(
  analysis: JobAnalysisResult,
  checkedItems: Record<string, boolean>
): string {
  const lines: string[] = [];

  lines.push(`JOBDECODER ANALYSIS: ${analysis.roleTitle}`);
  lines.push(`Role Type: ${analysis.roleType} | Difficulty: ${analysis.difficultyLevel}`);
  lines.push(`Difficulty Note: ${analysis.difficultyReason}`);
  lines.push("=".repeat(60));
  lines.push("");

  lines.push("ROLE SUMMARY");
  lines.push(analysis.simpleExplanation);
  lines.push("");

  lines.push("A DAY IN THIS ROLE");
  analysis.dayToDay.forEach((task) => {
    lines.push(`- ${task}`);
  });
  lines.push("");

  lines.push("TECHNICAL SKILLS");
  analysis.technicalSkills.forEach((skill) => {
    lines.push(`- [${skill.importance}] ${skill.name}: ${skill.whatItMeans}`);
  });
  lines.push("");

  lines.push("SOFT SKILLS");
  analysis.softSkills.forEach((skill) => {
    lines.push(`- ${skill.name}: ${skill.whyItMatters}`);
  });
  lines.push("");

  lines.push("QUALIFICATIONS REQUIRED");
  if (analysis.qualifications.length === 0) {
    lines.push("- No formal degree or certification requirements specified.");
  } else {
    analysis.qualifications.forEach((qual) => {
      lines.push(`- ${qual}`);
    });
  }
  lines.push("");

  lines.push("LEARN THESE FIRST (TOP 3)");
  analysis.learnFirst.forEach((item, idx) => {
    lines.push(`${idx + 1}. ${item.skill} — ${item.reason}`);
  });
  lines.push("");

  lines.push(formatChecklistAsText(analysis, checkedItems));
  lines.push("");

  lines.push("READINESS TIP");
  lines.push(analysis.readinessTip);

  return lines.join("\n");
}

export function downloadTextFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
