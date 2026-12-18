import { useState } from "react";
import { Calendar, CheckCircle2, Mail, ShieldCheck, Trash2 } from "lucide-react";
import type { AuthSession } from "../utils/authService";
import { clearUserScopedData } from "../utils/userStorageShim";
import { PROGRESS_UPDATED_EVENT } from "../utils/progressStore";

interface ProfileSectionProps {
  session: AuthSession;
  onDataDeleted: () => void;
}

export function ProfileSection({ session, onDataDeleted }: ProfileSectionProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deletedNotice, setDeletedNotice] = useState(false);

  const initial = session.name.trim().charAt(0).toUpperCase() || "U";
  const formattedDate = (() => {
    try {
      return new Date(session.memberSince).toLocaleDateString(undefined, {
        year: "numeric",
        month: "long",
        day: "numeric",
      });
    } catch {
      return "Today";
    }
  })();

  const handleConfirmDeleteData = () => {
    clearUserScopedData(session.userId);
    window.dispatchEvent(new CustomEvent(PROGRESS_UPDATED_EVENT));
    setConfirmDelete(false);
    setDeletedNotice(true);
    onDataDeleted();
    window.setTimeout(() => setDeletedNotice(false), 4000);
  };

  return (
    <section className="mx-auto max-w-3xl pt-8 pb-16 sm:pt-10">
      <div className="mb-7">
        <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
          Your <span className="text-gradient-aqua">Profile</span>
        </h1>
        <p className="mt-2 text-sm sm:text-base text-[var(--text-secondary)]">
          Manage your account details and saved career progress.
        </p>
      </div>

      <div className="glass-card p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-5 border-b border-[var(--border-subtle)] pb-6">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[var(--accent-aqua)] to-[var(--accent-sky)] text-2xl font-extrabold text-[var(--bg-dark-ink)] shadow-sm">
            {initial}
          </div>

          <div>
            <h2 className="text-2xl font-bold text-white">{session.name}</h2>
            <div className="mt-1.5 flex flex-wrap items-center gap-4 text-sm text-[var(--text-secondary)]">
              <span className="inline-flex items-center gap-1.5">
                <Mail className="h-4 w-4 text-[var(--accent-aqua)]" />
                {session.email || "Demo account"}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-4 w-4 text-[var(--accent-yellow)]" />
                Member since {formattedDate}
              </span>
            </div>
          </div>
        </div>

        {deletedNotice && (
          <div
            role="status"
            className="flex items-center gap-2.5 rounded-2xl border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-4 py-3 text-sm font-semibold text-[var(--status-success-text)]"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--accent-mint)]" />
            <span>
              All your saved roadmaps, skill gaps, projects, mentor history, and Skill Quest XP have been cleared.
            </span>
          </div>
        )}

        <div className="glass-panel p-5">
          <h3 className="flex items-center gap-2 text-base font-bold text-white">
            <ShieldCheck className="h-4 w-4 text-[var(--accent-aqua)]" />
            <span>Data &amp; Privacy</span>
          </h3>
          <p className="mt-1.5 text-sm text-[var(--text-secondary)] leading-relaxed">
            Your learning roadmap, skill gap reports, project tracker, chat history, Skill Quest XP, and readiness snapshots are stored separately for your account.
          </p>

          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="mt-4 inline-flex min-h-[40px] items-center gap-2 rounded-full border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-5 py-2 text-sm font-bold text-[var(--status-danger-text)] hover:brightness-110 transition-all cursor-pointer"
            >
              <Trash2 className="h-4 w-4 text-[var(--accent-coral)]" />
              <span>Delete my data</span>
            </button>
          ) : (
            <div className="mt-4 rounded-2xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-4">
              <p className="text-sm font-semibold text-white">
                Are you sure? This permanently erases all saved progress for {session.name} (your login account stays active).
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleConfirmDeleteData}
                  className="rounded-full bg-[var(--accent-coral)] px-5 py-2 text-sm font-bold text-[var(--bg-dark-ink)] hover:brightness-105 cursor-pointer"
                >
                  Yes, delete all my data
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="btn-secondary-pill px-5 py-2 text-sm cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
