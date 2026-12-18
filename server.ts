import "dotenv/config";
import http from "http";
import express from "express";
import type { Request, Response } from "express";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";
import { createCareerRouter } from "./server/careerRoutes.ts";
import { createMentorAndGrowthRouter } from "./server/mentorAndGrowthRoutes.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MAX_INPUT_CHARS = 8000;
const MIN_INPUT_CHARS = 50;

const SYSTEM_INSTRUCTION =
  "You are a friendly career mentor who explains job descriptions to college students and beginners with no industry experience. Analyze the job description provided and respond ONLY with JSON matching the schema. Use simple English (about 8th-grade reading level), avoid corporate jargon, and explain any technical term in brackets the first time it appears. Be realistic and encouraging. Do not invent requirements that are not in or strongly implied by the description.";

const JOB_DECODER_SCHEMA = {
  type: "object",
  properties: {
    isValidJobPosting: {
      type: "boolean",
      description:
        "True if the input appears to be a real job, internship, or volunteer role description. False if it is clearly unrelated text (like a recipe, random sentences, essay, or gibberish).",
    },
    nonJobNotice: {
      type: "string",
      description:
        "If isValidJobPosting is false, a friendly 1-2 sentence message explaining that this does not look like a job posting and inviting the student to paste a real job or internship description. Empty string if isValidJobPosting is true.",
    },
    roleTitle: {
      type: "string",
      description: "Plain-English title of the job or internship role.",
    },
    roleType: {
      type: "string",
      description: 'Type of role such as "Internship", "Full-time", "Part-time", or "Contract".',
    },
    simpleExplanation: {
      type: "string",
      description:
        "3-5 sentences in simple 8th-grade English explaining what this person actually does day to day, with technical terms explained in brackets on first mention.",
    },
    dayToDay: {
      type: "array",
      items: { type: "string" },
      description: "4-6 simple bullet points describing typical daily tasks.",
    },
    technicalSkills: {
      type: "array",
      items: {
        type: "object",
        properties: {
          name: { type: "string" },
          importance: {
            type: "string",
            enum: ["Must-have", "Good-to-have"],
          },
          whatItMeans: {
            type: "string",
            description: "A friendly one-line plain-English explanation of what this skill means.",
          },
        },
        required: ["name", "importance", "whatItMeans"],
      },
      description: "Technical skills, tools, or languages mentioned or strongly implied.",
    },
    softSkills: {
      type: "array",
      items: {
        type: "object",
        properties: {
          name: { type: "string" },
          whyItMatters: {
            type: "string",
            description: "Simple explanation of why this soft skill matters on the job.",
          },
        },
        required: ["name", "whyItMatters"],
      },
      description: "Workplace and people skills mentioned in the posting.",
    },
    qualifications: {
      type: "array",
      items: { type: "string" },
      description: "Degrees, years of experience, or certifications mentioned.",
    },
    learningChecklist: {
      type: "array",
      items: {
        type: "object",
        properties: {
          phase: {
            type: "string",
            description: 'Phase title, e.g. "Phase 1: Foundations".',
          },
          estimatedTime: {
            type: "string",
            description: 'Estimated beginner study duration, e.g. "2 weeks".',
          },
          items: {
            type: "array",
            items: {
              type: "object",
              properties: {
                task: {
                  type: "string",
                  description: "Specific, beginner-friendly learning step.",
                },
                resourceHint: {
                  type: "string",
                  description:
                    'Type of free resource to search for, e.g. "freeCodeCamp HTML course", "MDN Web Docs", "YouTube: Git for beginners".',
                },
              },
              required: ["task", "resourceHint"],
            },
          },
        },
        required: ["phase", "estimatedTime", "items"],
      },
      description: "Step-by-step beginner learning phases ordered from basics to role-specific skills.",
    },
    learnFirst: {
      type: "array",
      items: {
        type: "object",
        properties: {
          skill: { type: "string" },
          reason: { type: "string" },
        },
        required: ["skill", "reason"],
      },
      description: "Top 3 skills a beginner should start learning first and why.",
    },
    difficultyLevel: {
      type: "string",
      enum: ["Beginner-friendly", "Intermediate", "Advanced"],
    },
    difficultyReason: {
      type: "string",
      description: "Brief plain-English reason for the difficulty level rating.",
    },
    readinessTip: {
      type: "string",
      description: "One encouraging, actionable closing tip for the student.",
    },
  },
  required: [
    "isValidJobPosting",
    "nonJobNotice",
    "roleTitle",
    "roleType",
    "simpleExplanation",
    "dayToDay",
    "technicalSkills",
    "softSkills",
    "qualifications",
    "learningChecklist",
    "learnFirst",
    "difficultyLevel",
    "difficultyReason",
    "readinessTip",
  ],
};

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

async function analyzeWithRetry(description: string, attempts = 2) {
  const ai = getGeminiClient();
  let lastError: unknown;

  for (let i = 0; i < attempts; i++) {
    try {
      const interaction = await ai.interactions.create({
        model: "gemini-4-hydrogen",
        system_instruction: SYSTEM_INSTRUCTION,
        input: `Analyze this pasted text and return structured JSON. Remember: if this text is clearly not a job or internship description, set isValidJobPosting to false, fill nonJobNotice with a friendly note asking for a real job posting, and still provide safe placeholder values for the remaining fields.\n\n---\n${description}`,
        generation_config: { thinking_level: "low" },
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: JOB_DECODER_SCHEMA,
        },
      });

      const rawOutput = interaction.output_text;
      if (!rawOutput) {
        throw new Error("EMPTY_MODEL_RESPONSE");
      }

      const parsed = JSON.parse(cleanJsonText(rawOutput));
      return parsed;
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

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.use((req, res, next) => {
    if (req.path === "/api/extract-resume") {
      next();
      return;
    }
    express.json({ limit: "150kb" })(req, res, next);
  });
  app.use("/api", createCareerRouter());
  app.use("/api", createMentorAndGrowthRouter());

  app.post("/api/analyze", async (req: Request, res: Response) => {
    try {
      const rawText = typeof req.body?.description === "string" ? req.body.description.trim() : "";

      if (rawText.length < MIN_INPUT_CHARS) {
        res.status(400).json({
          error: "Please paste a longer job description so I can analyze it properly.",
        });
        return;
      }

      const wasTruncated = rawText.length > MAX_INPUT_CHARS;
      const descriptionToAnalyze = wasTruncated ? rawText.slice(0, MAX_INPUT_CHARS) : rawText;

      const analysis = await analyzeWithRetry(descriptionToAnalyze);

      res.json({
        analysis,
        wasTruncated,
        analyzedCharCount: descriptionToAnalyze.length,
      });
    } catch (error) {
      console.error("Error analyzing job description:", error);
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
            "Gemini AI is a bit busy right now. Please wait a few seconds and click Try again.",
        });
        return;
      }

      res.status(502).json({
        error:
          "We couldn't decode this job description right now due to a temporary connection issue. Please try again.",
      });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const isHmrDisabled = process.env.DISABLE_HMR === "true";
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: !isHmrDisabled,
        ws: { server: httpServer },
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`JobDecoder server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
