import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Bot,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  User,
} from "lucide-react";
import type { ChatMessage } from "../types/growthTools";
import { EmptyStateIllustration } from "./ThemeIllustrations";

const CHAT_STORAGE_KEY = "jobdecoder_mentor_chat_v1";
const MAX_STORED_MESSAGES = 50;
const MAX_MESSAGE_CHARS = 2000;

function loadChatHistory(): ChatMessage[] {
  try {
    const raw = window.localStorage.getItem(CHAT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (m): m is ChatMessage =>
          Boolean(m) &&
          typeof m.id === "string" &&
          (m.role === "user" || m.role === "assistant") &&
          typeof m.content === "string"
      )
      .slice(-MAX_STORED_MESSAGES);
  } catch {
    return [];
  }
}

function saveChatHistory(messages: ChatMessage[]): void {
  try {
    window.localStorage.setItem(
      CHAT_STORAGE_KEY,
      JSON.stringify(messages.slice(-MAX_STORED_MESSAGES))
    );
  } catch {
    // Ignore storage errors safely
  }
}

function buildSilentUserContext(): { summary: string; targetRole: string | null } {
  const parts: string[] = [];
  let targetRole: string | null = null;

  try {
    const gapRaw = window.localStorage.getItem("jobdecoder_skill_gap_v1");
    if (gapRaw) {
      const gap = JSON.parse(gapRaw) as {
        targetRole?: string;
        currentSkills?: string[];
        readinessScore?: number;
        missingSkills?: Array<{ name: string }>;
      };
      if (gap.targetRole) {
        targetRole = gap.targetRole;
        parts.push(`Target role: ${gap.targetRole}`);
      }
      if (Array.isArray(gap.currentSkills) && gap.currentSkills.length > 0) {
        parts.push(`Current skills: ${gap.currentSkills.slice(0, 12).join(", ")}`);
      }
      if (typeof gap.readinessScore === "number") {
        parts.push(`Skill readiness score: ${gap.readinessScore}%`);
      }
      if (Array.isArray(gap.missingSkills) && gap.missingSkills.length > 0) {
        parts.push(
          `Skills to learn: ${gap.missingSkills
            .slice(0, 8)
            .map((s) => s.name)
            .join(", ")}`
        );
      }
    }
  } catch {
    // ignore
  }

  try {
    const roadmapRaw = window.localStorage.getItem("jobdecoder_learning_roadmap_v1");
    if (roadmapRaw) {
      const rm = JSON.parse(roadmapRaw) as {
        targetRole?: string;
        roadmap?: { totalWeeks?: number; hoursPerWeek?: number; phases?: Array<{ title: string }> };
      };
      if (!targetRole && rm.targetRole) {
        targetRole = rm.targetRole;
        parts.push(`Target role: ${rm.targetRole}`);
      }
      if (rm.roadmap?.totalWeeks) {
        parts.push(
          `Active study plan: ${rm.roadmap.totalWeeks} weeks (${rm.roadmap.hoursPerWeek ?? 8} hrs/wk)`
        );
      }
    }
  } catch {
    // ignore
  }

  return {
    summary: parts.join(" | "),
    targetRole,
  };
}

export function CareerMentor() {
  const [messages, setMessages] = useState<ChatMessage[]>(() => loadChatHistory());
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  const { summary: contextSummary, targetRole } = buildSilentUserContext();

  const suggestedPrompts = [
    targetRole
      ? `Mock interview me for ${targetRole}`
      : "Mock interview me for my target role",
    "What should I learn next to stand out as a beginner?",
    "How do I explain class projects on a resume without work experience?",
    "How should I prepare for a first 30-minute technical screen?",
    "What makes a strong student portfolio for internships?",
  ];

  useEffect(() => {
    saveChatHistory(messages);
  }, [messages]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isStreaming]);

  const sendPrompt = async (promptText: string, appendUserBubble = true) => {
    const trimmed = promptText.trim();
    if (!trimmed || isStreaming) return;

    if (trimmed.length > MAX_MESSAGE_CHARS) {
      setErrorMsg(`Please keep your message under ${MAX_MESSAGE_CHARS.toLocaleString()} characters.`);
      return;
    }

    setErrorMsg(null);
    setLastFailedPrompt(null);

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: trimmed,
      timestamp: new Date().toISOString(),
    };

    const assistantId = `a-${Date.now() + 1}`;
    const baseMessages = appendUserBubble ? [...messages, userMsg] : [...messages];

    if (appendUserBubble) {
      setInput("");
    }

    const assistantPlaceholder: ChatMessage = {
      id: assistantId,
      role: "assistant",
      content: "",
      timestamp: new Date().toISOString(),
    };

    setMessages([...baseMessages, assistantPlaceholder]);
    setIsStreaming(true);

    try {
      const recentContext = baseMessages.slice(-10).map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const response = await fetch("/api/career-mentor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: recentContext,
          userContextSummary: contextSummary,
        }),
      });

      const contentType = response.headers.get("content-type") || "";
      if (!response.ok || !contentType.includes("text/event-stream") || !response.body) {
        let serverError = "Unable to reach the Career Mentor right now.";
        try {
          const errJson = (await response.json()) as { error?: string };
          if (errJson.error) serverError = errJson.error;
        } catch {
          // ignore
        }
        throw new Error(serverError);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let accumulated = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split("\n\n");
        buffer = events.pop() || "";

        for (const evt of events) {
          const line = evt
            .split("\n")
            .find((l) => l.startsWith("data: "));
          if (!line) continue;

          try {
            const payload = JSON.parse(line.slice(6)) as {
              delta?: string;
              done?: boolean;
              error?: string;
            };
            if (payload.error) {
              throw new Error(payload.error);
            }
            if (payload.delta) {
              accumulated += payload.delta;
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId ? { ...m, content: accumulated } : m
                )
              );
            }
          } catch (parseErr) {
            if (parseErr instanceof Error && parseErr.message.includes("lost connection")) {
              throw parseErr;
            }
          }
        }
      }

      if (!accumulated.trim()) {
        throw new Error("The mentor sent an empty response. Please try again.");
      }
    } catch (err) {
      setMessages((prev) =>
        prev.filter((m) => !(m.id === assistantId && !m.content.trim()))
      );
      setLastFailedPrompt(trimmed);
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Something went wrong while contacting the Career Mentor."
      );
    } finally {
      setIsStreaming(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void sendPrompt(input, true);
    }
  };

  const handleClearChat = () => {
    if (isStreaming) return;
    setMessages([]);
    setErrorMsg(null);
    setLastFailedPrompt(null);
    try {
      window.localStorage.removeItem(CHAT_STORAGE_KEY);
    } catch {
      // ignore
    }
    inputRef.current?.focus();
  };

  const handleRetry = () => {
    if (!lastFailedPrompt || isStreaming) return;
    void sendPrompt(lastFailedPrompt, false);
  };

  return (
    <section className="mx-auto max-w-5xl pt-8 pb-14 sm:pt-10">
      <div className="mb-6 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            AI Career <span className="text-gradient-aqua">Mentor</span>
          </h1>
          <p className="mt-2 text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
            Ask anything about career paths, interview prep, resumes, or what skills to focus on next.
          </p>
        </div>

        {messages.length > 0 && (
          <button
            type="button"
            onClick={handleClearChat}
            disabled={isStreaming}
            className="btn-secondary-pill inline-flex min-h-[40px] items-center gap-1.5 px-4 py-2 text-sm cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <Trash2 className="h-4 w-4 text-[var(--accent-coral)]" />
            <span>Clear chat</span>
          </button>
        )}
      </div>

      <div className="glass-card flex flex-col overflow-hidden">
        <div className="h-[460px] sm:h-[520px] overflow-y-auto bg-white/4 p-4 sm:p-6 space-y-4">
          {messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center px-2">
              <EmptyStateIllustration accent="aqua" />
              <h2 className="mt-3 text-lg font-bold text-white">
                Start a conversation with your Career Mentor
              </h2>
              <p className="mt-1.5 max-w-md text-sm text-[var(--text-secondary)]">
                {targetRole
                  ? `Tailored to your target role (${targetRole}). Pick a starter question or ask your own below.`
                  : "Pick a starter question below or ask anything about internships, skills, and interviews."}
              </p>

              <div className="mt-5 flex flex-wrap justify-center gap-2.5 max-w-2xl">
                {suggestedPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void sendPrompt(prompt, true)}
                    className="btn-secondary-pill px-4 py-2 text-left text-xs sm:text-sm cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === "user";
              const isEmptyStreaming = !isUser && msg.content.length === 0 && isStreaming;

              return (
                <div
                  key={msg.id}
                  className={`flex items-start gap-3 ${
                    isUser ? "flex-row-reverse" : "flex-row"
                  }`}
                >
                  <div
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border ${
                      isUser
                        ? "border-transparent bg-gradient-to-br from-[var(--accent-aqua)] to-[var(--accent-sky)] text-[var(--bg-dark-ink)]"
                        : "border-[var(--border-glass)] bg-[var(--bg-sidebar)] text-[var(--accent-aqua)]"
                    }`}
                    aria-hidden="true"
                  >
                    {isUser ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
                  </div>

                  <div
                    className={`max-w-[85%] sm:max-w-[78%] rounded-2xl px-4 py-3 text-sm sm:text-[15px] leading-relaxed whitespace-pre-wrap ${
                      isUser
                        ? "bg-gradient-to-br from-[var(--accent-aqua)] to-[var(--accent-sky)] text-[var(--bg-dark-ink)] font-semibold"
                        : "border border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/85 text-white"
                    }`}
                  >
                    {isEmptyStreaming ? (
                      <div className="flex items-center gap-1.5 py-1 text-[var(--text-secondary)]">
                        <span className="h-2 w-2 rounded-full bg-[var(--accent-aqua)] animate-bounce" />
                        <span
                          className="h-2 w-2 rounded-full bg-[var(--accent-sky)] animate-bounce"
                          style={{ animationDelay: "150ms" }}
                        />
                        <span
                          className="h-2 w-2 rounded-full bg-[var(--accent-pink)] animate-bounce"
                          style={{ animationDelay: "300ms" }}
                        />
                        <span className="ml-1.5 text-xs font-semibold">Mentor is typing...</span>
                      </div>
                    ) : (
                      msg.content
                    )}
                  </div>
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-4 py-3 text-sm text-[var(--status-danger-text)]"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-[var(--accent-coral)]" />
              <span>{errorMsg}</span>
            </div>
            {lastFailedPrompt && (
              <button
                type="button"
                onClick={handleRetry}
                className="btn-primary-pill inline-flex items-center gap-1.5 px-4 py-1.5 text-xs cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Retry</span>
              </button>
            )}
          </div>
        )}

        <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/70 p-4">
          <div className="flex items-end gap-2.5">
            <textarea
              ref={inputRef}
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={isStreaming}
              maxLength={MAX_MESSAGE_CHARS}
              placeholder="Ask your career mentor anything... (Press Enter to send, Shift+Enter for new line)"
              className="input-glass flex-1 resize-none px-4 py-2.5 text-sm sm:text-base disabled:opacity-60"
            />
            <button
              type="button"
              onClick={() => void sendPrompt(input, true)}
              disabled={isStreaming || input.trim().length === 0}
              aria-label="Send message"
              className="btn-primary-pill inline-flex h-[46px] items-center justify-center gap-2 px-5 text-sm cursor-pointer shrink-0"
            >
              {isStreaming ? (
                <Sparkles className="h-4 w-4 animate-pulse" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              <span className="hidden sm:inline">Send</span>
            </button>
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>History saves up to 50 messages locally in your browser.</span>
            <span className="font-mono tabular-nums">
              {input.length} / {MAX_MESSAGE_CHARS}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
