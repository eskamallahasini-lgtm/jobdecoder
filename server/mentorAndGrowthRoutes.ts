import express from "express";
import type { Request, Response, Router } from "express";
import { GoogleGenAI } from "@google/genai";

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

const PROJECTS_SCHEMA = {
  type: "object",
  properties: {
    projects: {
      type: "array",
      items: {
        type: "object",
        properties: {
          title: { type: "string" },
          description: { type: "string" },
          difficulty: {
            type: "string",
            enum: ["Beginner", "Intermediate", "Advanced"],
          },
          estimatedTime: { type: "string" },
          skillsPracticed: { type: "array", items: { type: "string" } },
          suggestedTechStack: { type: "array", items: { type: "string" } },
          keyFeatures: { type: "array", items: { type: "string" } },
          stretchGoals: { type: "array", items: { type: "string" } },
          whyThisProject: { type: "string" },
        },
        required: [
          "title",
          "description",
          "difficulty",
          "estimatedTime",
          "skillsPracticed",
          "suggestedTechStack",
          "keyFeatures",
          "stretchGoals",
          "whyThisProject",
        ],
      },
    },
  },
  required: ["projects"],
};

const SKILL_QUIZ_SCHEMA = {
  type: "object",
  properties: {
    questions: {
      type: "array",
      items: {
        type: "object",
        properties: {
          question: { type: "string" },
          options: {
            type: "array",
            items: { type: "string" },
            description: "Exactly 4 concise answer options.",
          },
          correctAnswerIndex: {
            type: "integer",
            description: "0-based index (0, 1, 2, or 3) of the correct option.",
          },
          explanation: {
            type: "string",
            description: "Short beginner-friendly explanation of why the answer is right.",
          },
        },
        required: ["question", "options", "correctAnswerIndex", "explanation"],
      },
    },
  },
  required: ["questions"],
};

const READINESS_ACTIONS_SCHEMA = {
  type: "object",
  properties: {
    actions: {
      type: "array",
      items: {
        type: "object",
        properties: {
          title: { type: "string" },
          reason: { type: "string" },
          targetPage: {
            type: "string",
            enum: [
              "skill-gap",
              "roadmap",
              "resume-matcher",
              "projects",
              "skill-quest",
            ],
          },
        },
        required: ["title", "reason", "targetPage"],
      },
    },
  },
  required: ["actions"],
};

export function createMentorAndGrowthRouter(): Router {
  const router = express.Router();

  // Feature 1: AI Career Mentor (streaming SSE)
  router.post("/career-mentor", async (req: Request, res: Response) => {
    const rawMessages = Array.isArray(req.body?.messages) ? req.body.messages : [];
    const contextSummary =
      typeof req.body?.userContextSummary === "string"
        ? req.body.userContextSummary.trim().slice(0, 1500)
        : "";

    const validMessages = rawMessages
      .filter(
        (m: unknown): m is { role: "user" | "assistant"; content: string } =>
          Boolean(m) &&
          typeof m === "object" &&
          ((m as { role?: unknown }).role === "user" ||
            (m as { role?: unknown }).role === "assistant") &&
          typeof (m as { content?: unknown }).content === "string" &&
          (m as { content: string }).content.trim().length > 0
      )
      .slice(-10)
      .map((m: { role: "user" | "assistant"; content: string }) => ({
        role: m.role,
        content: m.content.trim().slice(0, 2000),
      }));

    if (validMessages.length === 0) {
      res.status(400).json({ error: "Please enter a message for your career mentor." });
      return;
    }

    const systemInstruction = `You are a friendly, practical career mentor for students and early-career job seekers. Give concise, actionable, honest advice on career paths, interview prep, technical skills, resumes, projects, and job search strategy. Ask a helpful clarifying question when needed. Never guarantee job offers, salaries, or hiring outcomes, and never invent URLs, fake certificates, or fake statistics. Stay focused on career and learning topics—if asked about unrelated topics, politely steer the conversation back to career preparation.${
      contextSummary
        ? `\n\nSilent student context from their session (use naturally without awkwardly reciting raw JSON):\n${contextSummary}`
        : ""
    }`;

    const transcript = validMessages
      .map((m: { role: "user" | "assistant"; content: string }) =>
        `${m.role === "user" ? "Student" : "Career Mentor"}: ${m.content}`
      )
      .join("\n\n");

    const promptInput = `${transcript}\n\nCareer Mentor:`;

    try {
      const ai = getGeminiClient();
      const stream = await ai.interactions.create({
        model: "gemini-4-hydrogen",
        system_instruction: systemInstruction,
        input: promptInput,
        generation_config: { thinking_level: "low" },
        stream: true,
        store: false,
      });

      res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
      res.setHeader("Cache-Control", "no-cache, no-transform");
      res.setHeader("Connection", "keep-alive");

      for await (const event of stream) {
        if (event.event_type === "step.delta" && event.delta.type === "text") {
          if (event.delta.text) {
            res.write(`data: ${JSON.stringify({ delta: event.delta.text })}\n\n`);
          }
        }
      }

      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    } catch (error) {
      console.error(
        "Error in /api/career-mentor:",
        error instanceof Error ? error.message : "mentor_error"
      );
      if (res.headersSent) {
        res.write(
          `data: ${JSON.stringify({
            error: "The mentor lost connection mid-reply. Please click Retry.",
          })}\n\n`
        );
        res.end();
      } else {
        handleApiError(
          res,
          error,
          "Unable to reach the Career Mentor right now. Please try again."
        );
      }
    }
  });

  // Feature 2: Project Recommendation Engine
  router.post("/project-recommendations", async (req: Request, res: Response) => {
    try {
      const skills = Array.isArray(req.body?.skills)
        ? req.body.skills
            .map((s: unknown) => (typeof s === "string" ? s.trim() : ""))
            .filter(Boolean)
            .slice(0, 25)
        : [];
      const targetRole =
        typeof req.body?.targetRole === "string" ? req.body.targetRole.trim() : "";
      const difficulty =
        typeof req.body?.difficulty === "string"
          ? req.body.difficulty.trim()
          : "Beginner";
      const timeAvailable =
        typeof req.body?.timeAvailable === "string"
          ? req.body.timeAvailable.trim()
          : "2 weeks";
      const interests =
        typeof req.body?.interests === "string"
          ? req.body.interests.trim().slice(0, 200)
          : "";
      const excludeTitles = Array.isArray(req.body?.excludeTitles)
        ? req.body.excludeTitles
            .map((t: unknown) => (typeof t === "string" ? t.trim() : ""))
            .filter(Boolean)
            .slice(0, 20)
        : [];

      if (skills.length === 0) {
        res.status(400).json({ error: "Please enter at least one skill." });
        return;
      }

      if (!targetRole || targetRole.length < 2) {
        res.status(400).json({ error: "Please enter a target job role." });
        return;
      }

      const systemInstruction =
        "You are a senior software/career mentor recommending realistic, portfolio-worthy coding or domain projects for students. Respond ONLY with JSON matching the schema. Never invent URLs, fake APIs, or fake job statistics. Make every project specific, practical, and genuinely achievable within the requested timeframe.";

      const input = `Recommend 5 distinct, practical portfolio projects for a student.
Target role: ${targetRole.slice(0, 200)}
Skills to practice: ${skills.join(", ").slice(0, 1500)}
Difficulty level: ${difficulty}
Time available: ${timeAvailable}
${interests ? `Optional domain interests: ${interests}` : ""}
${excludeTitles.length > 0 ? `Avoid repeating these titles: ${excludeTitles.join("; ")}` : ""}

For each project, return title, description, difficulty ("${difficulty}"), estimatedTime, skillsPracticed[], suggestedTechStack[], keyFeatures[], stretchGoals[], and whyThisProject (explaining clearly how it helps their target role and portfolio).`;

      const data = await runStructuredInteraction<{ projects: unknown[] }>(
        systemInstruction,
        input,
        PROJECTS_SCHEMA
      );

      res.json({ projects: Array.isArray(data.projects) ? data.projects.slice(0, 5) : [] });
    } catch (error) {
      console.error(
        "Error in /api/project-recommendations:",
        error instanceof Error ? error.message : "projects_error"
      );
      handleApiError(
        res,
        error,
        "We couldn't generate project ideas right now. Please try again."
      );
    }
  });

  // Feature 3: Skill Quest AI Quiz Generator
  router.post("/skill-quiz", async (req: Request, res: Response) => {
    try {
      const skill =
        typeof req.body?.skill === "string" ? req.body.skill.trim().slice(0, 120) : "";
      const difficulty =
        typeof req.body?.difficulty === "string"
          ? req.body.difficulty.trim()
          : "Beginner";

      if (!skill || skill.length < 2) {
        res.status(400).json({ error: "Please select or type a skill to practice." });
        return;
      }

      const systemInstruction =
        "You are an encouraging technical tutor creating short multiple-choice skill check quizzes for students. Respond ONLY with JSON matching the schema. Create exactly 5 clear, unambiguous questions with exactly 4 options each and an accurate 0-based correctAnswerIndex (0 to 3). Never invent URLs or fake statistics.";

      const input = `Generate a 5-question multiple-choice quiz on "${skill}" at the "${difficulty}" level. Make questions practical and clear for students preparing for internships or entry-level roles.`;

      const data = await runStructuredInteraction<{
        questions: Array<{
          question: string;
          options: string[];
          correctAnswerIndex: number;
          explanation: string;
        }>;
      }>(systemInstruction, input, SKILL_QUIZ_SCHEMA);

      const sanitized = (Array.isArray(data.questions) ? data.questions : [])
        .slice(0, 5)
        .filter(
          (q) =>
            typeof q.question === "string" &&
            Array.isArray(q.options) &&
            q.options.length === 4 &&
            Number.isInteger(q.correctAnswerIndex) &&
            q.correctAnswerIndex >= 0 &&
            q.correctAnswerIndex <= 3
        );

      if (sanitized.length === 0) {
        throw new Error("MALFORMED_QUIZ");
      }

      res.json({ questions: sanitized });
    } catch (error) {
      console.error(
        "Error in /api/skill-quiz:",
        error instanceof Error ? error.message : "quiz_error"
      );
      handleApiError(
        res,
        error,
        "We couldn't create that quiz right now. Please try again."
      );
    }
  });

  // Feature 4: Career Readiness Next Best Actions
  router.post("/readiness-actions", async (req: Request, res: Response) => {
    try {
      const overallScore = Number(req.body?.overallScore) || 0;
      const categories = Array.isArray(req.body?.categories)
        ? req.body.categories.slice(0, 6)
        : [];
      const targetRole =
        typeof req.body?.targetRole === "string"
          ? req.body.targetRole.trim().slice(0, 150)
          : "";

      const systemInstruction =
        "You are a practical career coach reviewing a student's readiness dashboard. Respond ONLY with JSON matching the schema containing exactly 3 specific, actionable next steps based strictly on their current category scores. Never invent URLs, certificates, or fake statistics.";

      const input = `Student overall readiness score: ${overallScore}%
${targetRole ? `Target role: ${targetRole}` : ""}
Category breakdown: ${JSON.stringify(categories)}

Return exactly 3 prioritized "Next best actions" that point to the most helpful tool ("skill-gap", "roadmap", "resume-matcher", "projects", or "skill-quest").`;

      const data = await runStructuredInteraction<{ actions: unknown[] }>(
        systemInstruction,
        input,
        READINESS_ACTIONS_SCHEMA
      );

      res.json({ actions: Array.isArray(data.actions) ? data.actions.slice(0, 3) : [] });
    } catch (error) {
      console.error(
        "Error in /api/readiness-actions:",
        error instanceof Error ? error.message : "readiness_error"
      );
      handleApiError(
        res,
        error,
        "Could not refresh AI next steps right now."
      );
    }
  });

  return router;
}
