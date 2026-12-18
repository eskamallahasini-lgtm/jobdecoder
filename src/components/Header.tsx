import { useEffect, useState } from "react";
import {
  Award,
  Bot,
  ChevronLeft,
  ChevronRight,
  FileCheck2,
  FileSearch,
  Flame,
  FolderGit2,
  LayoutDashboard,
  LogOut,
  Map,
  Menu,
  Sparkles,
  Target,
  Trophy,
  UserCircle,
  X,
  Zap,
} from "lucide-react";
import {
  getLevelInfo,
  getLocalDateString,
  getProgressState,
  PROGRESS_UPDATED_EVENT,
} from "../utils/progressStore";

export type AppPage =
  | "decoder"
  | "skill-gap"
  | "roadmap"
  | "resume-matcher"
  | "mentor"
  | "projects"
  | "skill-quest"
  | "readiness"
  | "profile";

interface HeaderProps {
  activePage: AppPage;
  onSelectPage: (page: AppPage) => void;
  onJumpToInput?: () => void;
  userName: string;
  onLogout: () => void;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

interface TopGreetingBarProps {
  userName: string;
  onOpenMobileMenu: () => void;
  onSelectPage: (page: AppPage) => void;
}

const MAIN_MENU_ITEMS: Array<{
  id: AppPage;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: "readiness", label: "Dashboard", icon: LayoutDashboard },
  { id: "decoder", label: "Job Decoder", icon: FileSearch },
  { id: "skill-gap", label: "Skill Gap Analyzer", icon: Target },
  { id: "roadmap", label: "Learning Roadmap", icon: Map },
  { id: "resume-matcher", label: "Resume Matcher", icon: FileCheck2 },
  { id: "projects", label: "Projects", icon: FolderGit2 },
];

const TOOLS_MENU_ITEMS: Array<{
  id: AppPage;
  label: string;
  icon: typeof Trophy;
  onlineDot?: boolean;
}> = [
  { id: "skill-quest", label: "Skill Quest", icon: Trophy },
  { id: "mentor", label: "AI Career Mentor", icon: Bot, onlineDot: true },
  { id: "profile", label: "Profile", icon: UserCircle },
];

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function readTargetRoleReadOnly(): string {
  try {
    const gapRaw = window.localStorage.getItem("jobdecoder_skill_gap_v1");
    if (gapRaw) {
      const gap = JSON.parse(gapRaw) as { targetRole?: string };
      if (gap.targetRole && gap.targetRole.trim()) return gap.targetRole.trim();
    }
  } catch {
    // ignore storage read errors
  }
  try {
    const rmRaw = window.localStorage.getItem("jobdecoder_learning_roadmap_v1");
    if (rmRaw) {
      const rm = JSON.parse(rmRaw) as { targetRole?: string };
      if (rm.targetRole && rm.targetRole.trim()) return rm.targetRole.trim();
    }
  } catch {
    // ignore storage read errors
  }
  return "Career Explorer";
}

export function Header({
  activePage,
  onSelectPage,
  userName,
  onLogout,
  mobileOpen = false,
  onCloseMobile,
}: HeaderProps) {
  const [progress, setProgress] = useState(() => getProgressState());
  const [collapsed, setCollapsed] = useState(false);
  const [targetRole, setTargetRole] = useState(() => readTargetRoleReadOnly());

  useEffect(() => {
    const sync = () => {
      setProgress(getProgressState());
      setTargetRole(readTargetRoleReadOnly());
    };
    window.addEventListener(PROGRESS_UPDATED_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(PROGRESS_UPDATED_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, [activePage]);

  const levelInfo = getLevelInfo(progress.xp);
  const initial = userName.trim().charAt(0).toUpperCase() || "U";
  const nextXpSpan = levelInfo.nextLevelXp
    ? `${progress.xp} / ${levelInfo.nextLevelXp} XP`
    : `${progress.xp} XP · Max`;

  const handleNavClick = (page: AppPage) => {
    onSelectPage(page);
    onCloseMobile?.();
  };

  return (
    <>
      {/* Mobile Drawer Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#1a143e]/70 backdrop-blur-xs md:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="Sidebar navigation"
        className={`fixed inset-y-0 left-0 z-50 flex flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/95 backdrop-blur-md transition-all duration-200 print:hidden md:sticky md:top-0 md:h-screen shrink-0 ${
          mobileOpen ? "translate-x-0 w-[268px]" : "-translate-x-full md:translate-x-0"
        } ${collapsed ? "md:w-[82px] lg:w-[82px]" : "md:w-[82px] lg:w-[264px]"}`}
      >
        {/* Brand + Collapse Toggle */}
        <div className="flex items-center justify-between gap-2 px-4 py-4 border-b border-[var(--border-subtle)]">
          <button
            type="button"
            onClick={() => handleNavClick("decoder")}
            className="flex items-center gap-2.5 text-left min-w-0 cursor-pointer rounded-xl p-1"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[var(--accent-aqua)] to-[var(--accent-sky)] text-[var(--bg-dark-ink)] shadow-sm">
              <Sparkles className="h-5 w-5" />
            </div>
            <div
              className={`min-w-0 ${
                collapsed ? "md:hidden" : "md:hidden lg:block"
              }`}
            >
              <div className="text-lg font-extrabold tracking-tight text-white leading-tight whitespace-nowrap">
                Job<span className="text-[var(--accent-aqua)]">Decoder</span>
              </div>
              <div className="text-[10px] font-bold tracking-wider text-[var(--text-muted)] uppercase whitespace-nowrap">
                AI Career OS
              </div>
            </div>
          </button>

          {/* Desktop/Tablet collapse button */}
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="hidden lg:inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-white/5 text-[var(--text-secondary)] hover:bg-white/12 hover:text-white transition-colors cursor-pointer"
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>

          {/* Mobile close button */}
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="inline-flex md:hidden h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-white/5 text-[var(--text-secondary)] hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation Sections */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
          <div>
            <div
              className={`px-3 mb-2 text-[11px] font-bold tracking-wider text-[var(--text-muted)] uppercase ${
                collapsed ? "md:hidden" : "md:hidden lg:block"
              }`}
            >
              Main Menu
            </div>
            <div className="space-y-1">
              {MAIN_MENU_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavClick(item.id)}
                    aria-current={isActive ? "page" : undefined}
                    title={item.label}
                    className={`group flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-semibold transition-all duration-200 cursor-pointer ${
                      collapsed ? "md:justify-center lg:justify-center" : "md:justify-center lg:justify-start"
                    } ${
                      isActive
                        ? "border border-[var(--border-active)] bg-[rgba(155,232,245,0.14)] text-white shadow-[var(--glow-aqua)]"
                        : "border border-transparent text-[var(--text-secondary)] hover:bg-white/8 hover:text-white"
                    }`}
                  >
                    <Icon
                      className={`h-4.5 w-4.5 shrink-0 transition-colors ${
                        isActive
                          ? "text-[var(--accent-aqua)]"
                          : "text-[var(--text-muted)] group-hover:text-white"
                      }`}
                    />
                    <span
                      className={`truncate ${
                        collapsed ? "md:hidden" : "md:hidden lg:inline"
                      }`}
                    >
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div
              className={`px-3 mb-2 text-[11px] font-bold tracking-wider text-[var(--text-muted)] uppercase ${
                collapsed ? "md:hidden" : "md:hidden lg:block"
              }`}
            >
              Tools
            </div>
            <div className="space-y-1">
              {TOOLS_MENU_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavClick(item.id)}
                    aria-current={isActive ? "page" : undefined}
                    title={item.label}
                    className={`group flex w-full items-center justify-between gap-2 rounded-2xl px-3 py-2.5 text-sm font-semibold transition-all duration-200 cursor-pointer ${
                      collapsed ? "md:justify-center lg:justify-center" : "md:justify-center lg:justify-between"
                    } ${
                      isActive
                        ? "border border-[var(--border-active)] bg-[rgba(155,232,245,0.14)] text-white shadow-[var(--glow-aqua)]"
                        : "border border-transparent text-[var(--text-secondary)] hover:bg-white/8 hover:text-white"
                    }`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon
                        className={`h-4.5 w-4.5 shrink-0 transition-colors ${
                          isActive
                            ? "text-[var(--accent-aqua)]"
                            : "text-[var(--text-muted)] group-hover:text-white"
                        }`}
                      />
                      <span
                        className={`truncate ${
                          collapsed ? "md:hidden" : "md:hidden lg:inline"
                        }`}
                      >
                        {item.label}
                      </span>
                    </span>

                    {item.onlineDot && (
                      <span
                        aria-label="Online"
                        title="AI Mentor Ready"
                        className={`h-2 w-2 shrink-0 rounded-full bg-[var(--accent-mint)] shadow-[0_0_8px_rgba(110,231,183,0.75)] ${
                          collapsed ? "md:hidden" : "md:hidden lg:inline-block"
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </nav>

        {/* Bottom XP Progress + User Card */}
        <div className="border-t border-[var(--border-subtle)] p-3 space-y-3">
          {/* XP Level Bar */}
          <button
            type="button"
            onClick={() => handleNavClick("skill-quest")}
            title={`Level ${levelInfo.level} · ${levelInfo.title} (${nextXpSpan})`}
            className={`w-full rounded-2xl border border-[var(--border-subtle)] bg-white/6 p-3 text-left hover:border-[var(--border-glass)] transition-colors cursor-pointer ${
              collapsed ? "md:hidden" : "md:hidden lg:block"
            }`}
          >
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="text-[var(--text-secondary)]">XP Level</span>
              <span className="text-[var(--accent-aqua)]">
                Lv.{levelInfo.level} · {levelInfo.title}
              </span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--chart-track)]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[var(--accent-aqua)] via-[var(--accent-sky)] to-[var(--accent-pink)] transition-all duration-300"
                style={{ width: `${levelInfo.progressPercent}%` }}
              />
            </div>
            <div className="mt-1.5 flex items-center justify-between font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
              <span>{progress.xp} XP</span>
              <span>
                {levelInfo.nextLevelXp ? `${levelInfo.nextLevelXp} XP` : "Max"}
              </span>
            </div>
          </button>

          {/* Compact User Card with Logout Icon */}
          <div className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-white/6 p-2">
            <button
              type="button"
              onClick={() => handleNavClick("profile")}
              title={`Profile: ${userName}`}
              className="flex items-center gap-2.5 min-w-0 flex-1 text-left rounded-xl p-1 hover:bg-white/6 transition-colors cursor-pointer"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[var(--accent-aqua)] to-[var(--accent-sky)] text-sm font-extrabold text-[var(--bg-dark-ink)]">
                {initial}
              </span>
              <div
                className={`min-w-0 ${
                  collapsed ? "md:hidden" : "md:hidden lg:block"
                }`}
              >
                <div className="truncate text-sm font-bold text-white leading-tight">
                  {userName}
                </div>
                <div className="truncate text-[11px] text-[var(--text-muted)]">
                  {targetRole}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={onLogout}
              title="Log out"
              aria-label="Log out"
              className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--status-danger-bg)] hover:text-[var(--status-danger-text)] transition-colors cursor-pointer ${
                collapsed ? "md:hidden" : "md:hidden lg:inline-flex"
              }`}
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={onLogout}
            title="Log out"
            aria-label="Log out"
            className={`hidden md:flex ${
              collapsed ? "lg:flex" : "lg:hidden"
            } w-full items-center justify-center rounded-xl border border-[var(--border-subtle)] py-2 text-[var(--text-muted)] hover:bg-[var(--status-danger-bg)] hover:text-[var(--status-danger-text)] transition-colors cursor-pointer`}
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </aside>
    </>
  );
}

export function TopGreetingBar({
  userName,
  onOpenMobileMenu,
  onSelectPage,
}: TopGreetingBarProps) {
  const [progress, setProgress] = useState(() => getProgressState());

  useEffect(() => {
    const sync = () => setProgress(getProgressState());
    window.addEventListener(PROGRESS_UPDATED_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(PROGRESS_UPDATED_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const firstName = userName.trim().split(/\s+/)[0] || userName || "there";
  const today = getLocalDateString();
  const xpDisplay = progress.lastActiveDate === today ? progress.xp : 0;

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/85 backdrop-blur-md px-4 py-3.5 sm:px-6 lg:px-8 print:hidden">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="inline-flex md:hidden h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--border-glass)] bg-white/8 text-white hover:bg-white/15 cursor-pointer"
          >
            <Menu className="h-5 w-5" />
          </button>

          <div className="min-w-0">
            <div className="text-base sm:text-lg font-bold text-white truncate">
              {getTimeGreeting()}, {firstName}!{" "}
              <span aria-hidden="true">👋</span>
            </div>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] truncate">
              Ready to decode roles and level up your skills today?
            </p>
          </div>
        </div>

        {/* 3 Compact Stat Blocks */}
        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onSelectPage("skill-quest")}
            className="flex items-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-white/8 px-3 py-1.5 text-left hover:border-[var(--accent-coral)] transition-colors cursor-pointer"
          >
            <Flame className="h-4 w-4 text-[var(--accent-coral)] shrink-0" />
            <div>
              <div className="font-mono text-sm font-bold text-white tabular-nums leading-tight">
                {progress.streak}
              </div>
              <div className="text-[10px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">
                Streak
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onSelectPage("skill-quest")}
            className="flex items-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-white/8 px-3 py-1.5 text-left hover:border-[var(--accent-aqua)] transition-colors cursor-pointer"
          >
            <Zap className="h-4 w-4 text-[var(--accent-yellow)] shrink-0" />
            <div>
              <div className="font-mono text-sm font-bold text-white tabular-nums leading-tight">
                {xpDisplay}
              </div>
              <div className="text-[10px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">
                XP Today
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onSelectPage("skill-quest")}
            className="flex items-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-white/8 px-3 py-1.5 text-left hover:border-[var(--accent-pink)] transition-colors cursor-pointer"
          >
            <Award className="h-4 w-4 text-[var(--accent-pink)] shrink-0" />
            <div>
              <div className="font-mono text-sm font-bold text-white tabular-nums leading-tight">
                {progress.unlockedBadges.length}
              </div>
              <div className="text-[10px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">
                Badges
              </div>
            </div>
          </button>
        </div>
      </div>
    </header>
  );
}
