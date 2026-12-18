import express from "express";
import type { Request, Response, Router } from "express";
import { GoogleGenAI } from "@google/genai";
import mammoth from "mammoth";

const MAX_TEXT_CHARS = 8000;
const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("MISSING_API_KEY");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

function cleanJsonText(rawText: string): string {
  const trimmed = rawText.trim();
  if (trimmed.startsWith("```")) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();
  }
  return trimmed;
}

async function runStructuredInteraction<T>(
  systemInstruction: string,
  input: string,
  schema: Record<string, unknown>,
  attempts = 2
): Promise<T> {
  const ai = getGeminiClient();
  let lastError: unknown;

  for (let i = 0; i < attempts; i++) {
    try {
      const interaction = await ai.interactions.create({
        model: "gemini-4-hydrogen",
        system_instruction: systemInstruction,
        input,
        generation_config: { thinking_level: "low" },
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema,
        },
      });

      const rawOutput = interaction.output_text;
      if (!rawOutput) {
        throw new Error("EMPTY_MODEL_RESPONSE");
      }

      return JSON.parse(cleanJsonText(rawOutput)) as T;
    } catch (error) {
      lastError = error;
      const errMsg = error instanceof Error ? error.message : String(error);
      const isRetryable =
        errMsg.includes("429") ||
        errMsg.includes("503") ||
        errMsg.includes("500") ||
        errMsg.includes("RESOURCE_EXHAUSTED") ||
        errMsg.includes("network");

      if (!isRetryable || i === attempts - 1) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, 600 * (i + 1)));
    }
  }

  throw lastError;
}

function handleApiError(res: Response, error: unknown, fallbackMessage: string) {
  const message = error instanceof Error ? error.message : "Unknown error";

  if (message === "MISSING_API_KEY") {
    res.status(500).json({
      error:
        "The Gemini API key is not configured yet. Please check your environment secrets and try again.",
    });
    return;
  }

  if (message.includes("API_KEY_INVALID") || message.includes("PERMISSION_DENIED")) {
    res.status(500).json({
      error:
        "There was an issue authenticating with Gemini AI. Please verify the API key in Settings > Secrets.",
    });
    return;
  }

  if (message.includes("RESOURCE_EXHAUSTED") || message.includes("429")) {
    res.status(429).json({
      error:
        "Gemini AI is a bit busy right now. Please wait a few seconds and try again.",
    });
    return;
  }

  res.status(502).json({ error: fallbackMessage });
}

const SKILL_GAP_SCHEMA = {
  type: "object",
  properties: {
    matchedSkills: {
      type: "array",
      items: { type: "string" },
      description:
        "Skills the candidate already has that directly match or help toward the target job role.",
    },
    missingSkills: {
      type: "array",
      items: {
        type: "object",
        properties: {
          name: { type: "string" },
          importance: {
            type: "string",
            enum: ["High", "Medium", "Low"],
          },
          reason: {
            type: "string",
            description: "One-line plain-English reason why this skill matters for the role.",
          },
        },
        required: ["name", "importance", "reason"],
      },
      description: "Important skills the candidate still needs to learn for the target role.",
    },
    readinessScore: {
      type: "integer",
      description: "Realistic readiness percentage from 0 to 100 based on current skills vs role expectations.",
    },
    summary: {
      type: "string",
      description:
        "Encouraging, plain-English 2-4 sentence summary of where the student stands and what to focus on next.",
    },
  },
  required: ["matchedSkills", "missingSkills", "readinessScore", "summary"],
};

const ROADMAP_SCHEMA = {
  type: "object",
  properties: {
    targetRole: { type: "string" },
    totalWeeks: { type: "integer" },
    hoursPerWeek: { type: "integer" },
    learningStyle: { type: "string" },
    overview: {
      type: "string",
      description: "2-3 sentence friendly overview of how this study plan builds toward the target role.",
    },
    phases: {
      type: "array",
      items: {
        type: "object",
        properties: {
          weekLabel: {
            type: "string",
            description: 'e.g. "Week 1" or "Weeks 1–2".',
          },
          title: {
            type: "string",
            description: "Clear milestone title for this phase.",
          },
          estimatedHours: {
            type: "integer",
            description: "Realistic total study hours for this phase.",
          },
          topics: {
            type: "array",
            items: { type: "string" },
            description: "3-5 concrete study topics or tasks to complete in this phase.",
          },
          recommendedResourceTypes: {
            type: "array",
            items: { type: "string" },
            description:
              'Generic well-known platforms or resource types only (e.g., "freeCodeCamp Responsive Web Design", "MDN Web Docs", "official React documentation", "YouTube tutorials"). Never invent specific URLs.',
          },
          miniProject: {
            type: "string",
            description: "One practical hands-on mini project to solidify what was learned in this phase.",
          },
        },
        required: [
          "weekLabel",
          "title",
          "estimatedHours",
          "topics",
          "recommendedResourceTypes",
          "miniProject",
        ],
      },
    },
  },
  required: [
    "targetRole",
    "totalWeeks",
    "hoursPerWeek",
    "learningStyle",
    "overview",
    "phases",
  ],
};

const RESUME_MATCH_SCHEMA = {
  type: "object",
  properties: {
    matchPercentage: {
      type: "integer",
      description: "Realistic resume-to-job match score from 0 to 100.",
    },
    matchedKeywords: {
      type: "array",
      items: { type: "string" },
      description: "Important skills, tools, and qualifications found in both the resume and job description.",
    },
    missingKeywords: {
      type: "array",
      items: { type: "string" },
      description: "Important skills or requirements from the job description missing or unclear in the resume.",
    },
    strengths: {
      type: "array",
      items: { type: "string" },
      description: "3-5 clear strengths in the resume for this specific role.",
    },
    weaknesses: {
      type: "array",
      items: { type: "string" },
      description: "3-5 honest, constructive gaps or areas where the resume could be clearer.",
    },
    suggestedImprovements: {
      type: "array",
      items: {
        type: "object",
        properties: {
          section: {
            type: "string",
            description: 'Where in the resume to apply this change, e.g. "Projects", "Experience", or "Skills".',
          },
          originalFocus: {
            type: "string",
            description: "Brief description of what is currently weak or missing in the resume.",
          },
          rewrittenBullet: {
            type: "string",
            description: "A concrete, realistic sample resume bullet rewrite tailored to the job description without inventing fake metrics.",
          },
          whyItHelps: {
            type: "string",
            description: "One-line explanation of why this improvement helps.",
          },
        },
        required: ["section", "originalFocus", "rewrittenBullet", "whyItHelps"],
      },
      description: "4-6 specific, actionable resume bullet rewrites and improvements.",
    },
  },
  required: [
    "matchPercentage",
    "matchedKeywords",
    "missingKeywords",
    "strengths",
    "weaknesses",
    "suggestedImprovements",
  ],
};

export function createCareerRouter(): Router {
  const router = express.Router();

  // Feature 1: Skill Gap Analyzer
  router.post("/skill-gap", async (req: Request, res: Response) => {
    try {
      const rawSkills = Array.isArray(req.body?.currentSkills)
        ? req.body.currentSkills
            .map((s: unknown) => (typeof s === "string" ? s.trim() : ""))
            .filter(Boolean)
        : [];
      const targetRole =
        typeof req.body?.targetRole === "string" ? req.body.targetRole.trim() : "";
      const experienceLevel =
        typeof req.body?.experienceLevel === "string"
          ? req.body.experienceLevel.trim()
          : "Beginner";

      if (rawSkills.length === 0) {
        res.status(400).json({
          error: "Please add at least one current skill so we can analyze your gap.",
        });
        return;
      }

      if (!targetRole || targetRole.length < 2) {
        res.status(400).json({
          error: "Please enter or select a target job role.",
        });
        return;
      }

      const trimmedSkills = rawSkills.slice(0, 40).join(", ").slice(0, 2000);
      const safeRole = targetRole.slice(0, 200);

      const systemInstruction =
        "You are a friendly career mentor helping students and job seekers identify skill gaps. Respond ONLY with JSON matching the schema. Use clear, simple English, be realistic and encouraging, and base your readiness score on how well the listed skills cover core expectations for the target role and experience level.";

      const input = `Current skills: ${trimmedSkills}
Target job role: ${safeRole}
Candidate's current experience level: ${experienceLevel}

Compare their current skills against realistic requirements for "${safeRole}" at an entry/student-appropriate bar (considering they identify as ${experienceLevel}). Return matchedSkills, missingSkills (High/Medium/Low importance + one-line reason), readinessScore (0-100), and a short encouraging summary.`;

      const result = await runStructuredInteraction<{
        matchedSkills: string[];
        missingSkills: Array<{ name: string; importance: string; reason: string }>;
        readinessScore: number;
        summary: string;
      }>(systemInstruction, input, SKILL_GAP_SCHEMA);

      result.readinessScore = Math.max(0, Math.min(100, Math.round(result.readinessScore)));

      res.json({ result });
    } catch (error) {
      console.error("Error in /api/skill-gap:", error instanceof Error ? error.message : error);
      handleApiError(
        res,
        error,
        "We couldn't analyze your skill gap right now. Please try again."
      );
    }
  });

  // Feature 2: Personalized Learning Roadmap
  router.post("/learning-roadmap", async (req: Request, res: Response) => {
    try {
      const targetRole =
        typeof req.body?.targetRole === "string" ? req.body.targetRole.trim() : "";
      const missingSkills = Array.isArray(req.body?.missingSkills)
        ? req.body.missingSkills
            .map((s: unknown) => (typeof s === "string" ? s.trim() : ""))
            .filter(Boolean)
        : [];
      const hoursPerWeekRaw = Number(req.body?.hoursPerWeek);
      const totalWeeksRaw = Number(req.body?.totalWeeks);
      const learningStyle =
        typeof req.body?.learningStyle === "string"
          ? req.body.learningStyle.trim()
          : "Mixed";

      if (!targetRole || targetRole.length < 2) {
        res.status(400).json({
          error: "Please enter a target role to generate a learning roadmap.",
        });
        return;
      }

      if (missingSkills.length === 0) {
        res.status(400).json({
          error: "Please add at least one skill you want to learn.",
        });
        return;
      }

      const hoursPerWeek = Number.isFinite(hoursPerWeekRaw)
        ? Math.max(1, Math.min(60, Math.round(hoursPerWeekRaw)))
        : 8;
      const totalWeeks = Number.isFinite(totalWeeksRaw)
        ? Math.max(1, Math.min(24, Math.round(totalWeeksRaw)))
        : 8;

      const safeRole = targetRole.slice(0, 200);
      const safeSkills = missingSkills.slice(0, 30).join(", ").slice(0, 2000);

      const systemInstruction =
        "You are a friendly technical learning coach creating realistic study plans for students. Respond ONLY with JSON matching the schema. Do NOT invent specific URLs or fake links—only name well-known learning platforms or resource types generically (e.g., 'freeCodeCamp', 'MDN Web Docs', 'official documentation', 'YouTube beginner tutorials'). Keep weekly workloads realistic for the student's available hours.";

      const input = `Create a personalized ${totalWeeks}-week learning roadmap for someone aiming for the role "${safeRole}".
Skills to learn: ${safeSkills}
Available study time: ${hoursPerWeek} hours per week
Preferred learning style: ${learningStyle}

Break the ${totalWeeks} weeks into clear, logical phases (either week-by-week or 2-week blocks so there are 4 to 8 well-paced phases). Each phase must include weekLabel, title, estimatedHours (aligned with ${hoursPerWeek} hrs/week), 3-5 actionable topics, recommendedResourceTypes tailored to "${learningStyle}" learners (no URLs), and one practical hands-on miniProject.`;

      const roadmap = await runStructuredInteraction(
        systemInstruction,
        input,
        ROADMAP_SCHEMA
      );

      res.json({ roadmap });
    } catch (error) {
      console.error(
        "Error in /api/learning-roadmap:",
        error instanceof Error ? error.message : error
      );
      handleApiError(
        res,
        error,
        "We couldn't generate your learning roadmap right now. Please try again."
      );
    }
  });

  // Feature 3 helper: In-memory file extraction for TXT / DOCX / PDF (max 5 MB, zero logging/storage)
  router.post(
    "/extract-resume",
    express.json({ limit: "8mb" }),
    async (req: Request, res: Response) => {
      try {
        const fileName =
          typeof req.body?.fileName === "string" ? req.body.fileName.toLowerCase() : "";
        const mimeType =
          typeof req.body?.mimeType === "string" ? req.body.mimeType.toLowerCase() : "";
        const base64Data =
          typeof req.body?.base64Data === "string" ? req.body.base64Data : "";

        if (!base64Data) {
          res.status(400).json({
            error: "No file data received. Please upload a valid file or paste your resume text.",
          });
          return;
        }

        const buffer = Buffer.from(base64Data, "base64");
        if (buffer.length === 0 || buffer.length > MAX_FILE_BYTES) {
          res.status(400).json({
            error: "File must be smaller than 5 MB. Please upload a smaller file or paste text.",
          });
          return;
        }

        const isTxt = fileName.endsWith(".txt") || mimeType === "text/plain";
        const isDocx =
          fileName.endsWith(".docx") ||
          mimeType ===
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
        const isPdf = fileName.endsWith(".pdf") || mimeType === "application/pdf";

        if (!isTxt && !isDocx && !isPdf) {
          res.status(400).json({
            error:
              "Unsupported file format. Please upload a PDF, DOCX, or TXT file, or paste your resume text directly.",
          });
          return;
        }

        let extractedText = "";

        if (isTxt) {
          extractedText = buffer.toString("utf8");
        } else if (isDocx) {
          const result = await mammoth.extractRawText({ buffer });
          extractedText = result.value || "";
        } else if (isPdf) {
          const ai = getGeminiClient();
          const interaction = await ai.interactions.create({
            model: "gemini-4-hydrogen",
            system_instruction:
              "Extract all readable resume text verbatim in clean plain text. Do not summarize or add commentary. If the PDF contains no readable text, return an empty string.",
            input: [
              {
                type: "document",
                mime_type: "application/pdf",
                data: base64Data,
              },
              {
                type: "text",
                text: "Extract the full plain text of this resume.",
              },
            ],
            generation_config: { thinking_level: "low" },
            store: false,
          });
          extractedText = interaction.output_text || "";
        }

        const cleaned = extractedText.trim();
        if (cleaned.length < 30) {
          res.status(422).json({
            error:
              "We couldn't extract readable text from that file (it may be a scanned image). Please paste your resume text directly instead.",
          });
          return;
        }

        const wasTruncated = cleaned.length > MAX_TEXT_CHARS;
        res.json({
          text: wasTruncated ? cleaned.slice(0, MAX_TEXT_CHARS) : cleaned,
          wasTruncated,
        });
      } catch (error) {
        console.error(
          "Error extracting resume file:",
          error instanceof Error ? error.message : "parse_failed"
        );
        res.status(422).json({
          error:
            "We couldn't read that file automatically. Please copy and paste your resume text into the box instead.",
        });
      }
    }
  );

  // Feature 3: Resume vs Job Description Matcher (never logs or stores resume content)
  router.post("/match-resume", async (req: Request, res: Response) => {
    try {
      const rawResume =
        typeof req.body?.resumeText === "string" ? req.body.resumeText.trim() : "";
      const rawJob =
        typeof req.body?.jobDescription === "string"
          ? req.body.jobDescription.trim()
          : "";

      if (rawResume.length < 40) {
        res.status(400).json({
          error:
            "Please paste or upload a longer resume (at least 40 characters) so we can compare it properly.",
        });
        return;
      }

      if (rawJob.length < 50) {
        res.status(400).json({
          error:
            "Please paste a longer job description (at least 50 characters) to match against.",
        });
        return;
      }

      const wasResumeTruncated = rawResume.length > MAX_TEXT_CHARS;
      const wasJobTruncated = rawJob.length > MAX_TEXT_CHARS;

      const resumeText = wasResumeTruncated
        ? rawResume.slice(0, MAX_TEXT_CHARS)
        : rawResume;
      const jobDescription = wasJobTruncated
        ? rawJob.slice(0, MAX_TEXT_CHARS)
        : rawJob;

      const systemInstruction =
        "You are a helpful career coach reviewing a student's resume against a specific job description. Respond ONLY with JSON matching the schema. Be honest, constructive, and specific. In suggestedImprovements, provide concrete bullet rewrites based on the candidate's real background without inventing fake degrees, fake companies, or fabricated metrics (use placeholders like [X%] only if suggesting how to quantify real work).";

      const input = `Compare the following resume against the target job description.

RESUME:
${resumeText}

---
JOB DESCRIPTION:
${jobDescription}`;

      const result = await runStructuredInteraction<{
        matchPercentage: number;
        matchedKeywords: string[];
        missingKeywords: string[];
        strengths: string[];
        weaknesses: string[];
        suggestedImprovements: Array<{
          section: string;
          originalFocus: string;
          rewrittenBullet: string;
          whyItHelps: string;
        }>;
      }>(systemInstruction, input, RESUME_MATCH_SCHEMA);

      result.matchPercentage = Math.max(
        0,
        Math.min(100, Math.round(result.matchPercentage))
      );

      res.json({
        result,
        wasResumeTruncated,
        wasJobTruncated,
      });
    } catch (error) {
      console.error(
        "Error in /api/match-resume:",
        error instanceof Error ? error.message : "match_failed"
      );
      handleApiError(
        res,
        error,
        "We couldn't compare your resume and job description right now. Please try again."
      );
    }
  });

  return router;
}
