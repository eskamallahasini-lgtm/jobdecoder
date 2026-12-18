import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Compass,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Sparkles,
  Trophy,
  User,
} from "lucide-react";
import { loginUser, signUpUser } from "../utils/authService";
import type { AuthSession } from "../utils/authService";
import { AuthHeroIllustration } from "./ThemeIllustrations";

interface AuthPageProps {
  mode: "login" | "signup";
  onSwitchMode: (mode: "login" | "signup") => void;
  onAuthSuccess: (session: AuthSession) => void;
}

export function AuthPage({ mode, onSwitchMode, onAuthSuccess }: AuthPageProps) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleTabSwitch = (nextMode: "login" | "signup") => {
    setErrorMessage(null);
    onSwitchMode(nextMode);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting) return;

    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      const session =
        mode === "signup"
          ? await signUpUser({
              name,
              email,
              password,
              confirmPassword,
              rememberMe,
            })
          : await loginUser({
              email,
              password,
              rememberMe,
            });
      onAuthSuccess(session);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Authentication failed. Please check your details and try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen flex flex-col overflow-x-clip text-white">
      {/* Decorative Flat Blobs */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 -left-24 h-80 w-80 rounded-full bg-[var(--accent-sky)]/12 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -right-20 h-96 w-96 rounded-full bg-[var(--accent-pink)]/14 blur-3xl"
      />

      {/* Minimal Top Bar */}
      <header className="relative z-10 border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/65 backdrop-blur-md px-4 py-4 sm:px-8">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[var(--accent-aqua)] to-[var(--accent-sky)] text-[var(--bg-dark-ink)]">
              <Sparkles className="h-5 w-5" />
            </div>
            <span className="text-xl font-extrabold tracking-tight text-white">
              Job<span className="text-[var(--accent-aqua)]">Decoder</span>
            </span>
          </div>
          <span className="text-xs sm:text-sm font-semibold text-[var(--text-secondary)]">
            Student Career Toolkit
          </span>
        </div>
      </header>

      {/* Reference 1 Split Layout */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-10 lg:grid-cols-12">
          {/* Left Column: Hero Messaging */}
          <div className="lg:col-span-6 space-y-6 text-center lg:text-left">
            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight leading-[1.12] [text-wrap:balance]">
              <span className="text-[var(--accent-aqua)]">Level up</span>{" "}
              <span className="text-white">your career with AI</span>
            </h1>

            <p className="text-base sm:text-lg text-[var(--text-secondary)] max-w-xl mx-auto lg:mx-0 leading-relaxed">
              Decode confusing internship postings, pinpoint missing skills, build custom roadmaps, and track your readiness in one personal workspace.
            </p>

            <ul className="space-y-3.5 max-w-md mx-auto lg:mx-0 text-left pt-2">
              <li className="flex items-center gap-3.5 rounded-2xl border border-[var(--border-subtle)] bg-white/6 px-4 py-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-aqua)]/20 text-[var(--accent-aqua)]">
                  <Compass className="h-5 w-5" />
                </span>
                <span className="text-sm sm:text-base text-[var(--text-secondary)]">
                  <strong className="text-white">Plain-English Decoding</strong> &amp; personalized weekly roadmaps
                </span>
              </li>
              <li className="flex items-center gap-3.5 rounded-2xl border border-[var(--border-subtle)] bg-white/6 px-4 py-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-coral)]/20 text-[var(--accent-coral)]">
                  <CheckCircle2 className="h-5 w-5" />
                </span>
                <span className="text-sm sm:text-base text-[var(--text-secondary)]">
                  <strong className="text-white">Resume Match &amp; Projects</strong> tailored to real postings
                </span>
              </li>
              <li className="flex items-center gap-3.5 rounded-2xl border border-[var(--border-subtle)] bg-white/6 px-4 py-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-yellow)]/20 text-[var(--accent-yellow)]">
                  <Trophy className="h-5 w-5" />
                </span>
                <span className="text-sm sm:text-base text-[var(--text-secondary)]">
                  <strong className="text-white">Skill Quest XP &amp; Mentor</strong> saved privately to your account
                </span>
              </li>
            </ul>
          </div>

          {/* Right Column: Illustration + Glass Login/Signup Card */}
          <div className="lg:col-span-6 space-y-4">
            <div className="hidden sm:block">
              <AuthHeroIllustration />
            </div>

            <div className="glass-card mx-auto w-full max-w-md p-6 sm:p-8">
              <div className="text-center mb-5">
                <h2 className="text-2xl font-extrabold text-white">
                  {mode === "login" ? "Welcome back" : "Create your account"}
                </h2>
                <p className="mt-1 text-sm text-[var(--text-secondary)]">
                  {mode === "login"
                    ? "Sign in to open your personal career dashboard."
                    : "Start tracking roadmaps, projects, and XP today."}
                </p>
              </div>

              {/* Login / Sign Up Pill Toggle */}
              <div className="grid grid-cols-2 gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-input)] p-1 mb-6">
                <button
                  type="button"
                  onClick={() => handleTabSwitch("login")}
                  className={`rounded-full py-2 text-sm font-bold transition-all cursor-pointer ${
                    mode === "login"
                      ? "bg-gradient-to-r from-[var(--accent-aqua)] to-[var(--accent-sky)] text-[var(--bg-dark-ink)] shadow-sm"
                      : "text-[var(--text-secondary)] hover:text-white"
                  }`}
                >
                  Log in
                </button>
                <button
                  type="button"
                  onClick={() => handleTabSwitch("signup")}
                  className={`rounded-full py-2 text-sm font-bold transition-all cursor-pointer ${
                    mode === "signup"
                      ? "bg-gradient-to-r from-[var(--accent-aqua)] to-[var(--accent-sky)] text-[var(--bg-dark-ink)] shadow-sm"
                      : "text-[var(--text-secondary)] hover:text-white"
                  }`}
                >
                  Sign up
                </button>
              </div>

              <form onSubmit={handleSubmit} noValidate className="space-y-4">
                {mode === "signup" && (
                  <div>
                    <label
                      htmlFor="auth-name"
                      className="flex items-center gap-1.5 text-sm font-semibold text-[var(--text-secondary)] mb-1.5"
                    >
                      <User className="h-3.5 w-3.5 text-[var(--accent-aqua)]" />
                      <span>Full name</span>
                    </label>
                    <div className="relative">
                      <User className="pointer-events-none absolute left-4 top-3.5 h-4 w-4 text-[var(--text-muted)]" />
                      <input
                        id="auth-name"
                        type="text"
                        autoComplete="name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        disabled={isSubmitting}
                        placeholder="e.g. Ananya Sharma"
                        className="input-pill w-full pl-11 pr-4 py-2.5 text-sm"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="auth-email"
                    className="flex items-center gap-1.5 text-sm font-semibold text-[var(--text-secondary)] mb-1.5"
                  >
                    <Mail className="h-3.5 w-3.5 text-[var(--accent-aqua)]" />
                    <span>Email address</span>
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-4 top-3.5 h-4 w-4 text-[var(--text-muted)]" />
                    <input
                      id="auth-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      disabled={isSubmitting}
                      placeholder="you@example.com"
                      className="input-pill w-full pl-11 pr-4 py-2.5 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="auth-password"
                    className="flex items-center gap-1.5 text-sm font-semibold text-[var(--text-secondary)] mb-1.5"
                  >
                    <Lock className="h-3.5 w-3.5 text-[var(--accent-aqua)]" />
                    <span>Password</span>
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-4 top-3.5 h-4 w-4 text-[var(--text-muted)]" />
                    <input
                      id="auth-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete={mode === "login" ? "current-password" : "new-password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      disabled={isSubmitting}
                      placeholder={
                        mode === "signup" ? "At least 8 characters" : "Enter your password"
                      }
                      className="input-pill w-full pl-11 pr-11 py-2.5 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-2.5 top-1.5 rounded-full p-2 text-[var(--text-muted)] hover:bg-white/10 hover:text-white cursor-pointer"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                {mode === "signup" && (
                  <div>
                    <label
                      htmlFor="auth-confirm-password"
                      className="flex items-center gap-1.5 text-sm font-semibold text-[var(--text-secondary)] mb-1.5"
                    >
                      <Lock className="h-3.5 w-3.5 text-[var(--accent-aqua)]" />
                      <span>Confirm password</span>
                    </label>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-4 top-3.5 h-4 w-4 text-[var(--text-muted)]" />
                      <input
                        id="auth-confirm-password"
                        type={showConfirmPassword ? "text" : "password"}
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        disabled={isSubmitting}
                        placeholder="Re-enter your password"
                        className="input-pill w-full pl-11 pr-11 py-2.5 text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword((v) => !v)}
                        aria-label={
                          showConfirmPassword ? "Hide confirm password" : "Show confirm password"
                        }
                        className="absolute right-2.5 top-1.5 rounded-full p-2 text-[var(--text-muted)] hover:bg-white/10 hover:text-white cursor-pointer"
                      >
                        {showConfirmPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>
                )}

                <label className="flex items-center gap-2.5 text-sm text-[var(--text-secondary)] cursor-pointer select-none pt-1">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    disabled={isSubmitting}
                    className="h-4 w-4 rounded border-[var(--border-glass)] accent-[var(--accent-aqua)] cursor-pointer"
                  />
                  <span>Remember me on this device</span>
                </label>

                {errorMessage && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-2xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-4 py-3 text-sm text-[var(--status-danger-text)]"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-coral)]" />
                    <span>{errorMessage}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="btn-primary-pill mt-2 inline-flex min-h-[46px] w-full items-center justify-center gap-2 px-6 py-2.5 text-sm cursor-pointer"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>{mode === "login" ? "Signing in..." : "Creating account..."}</span>
                    </>
                  ) : (
                    <span>{mode === "login" ? "Log in" : "Create account"}</span>
                  )}
                </button>
              </form>

              <p className="mt-5 text-center text-xs text-[var(--text-muted)]">
                Local browser demo authentication — each user gets isolated progress storage.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
