import { Loader2 } from "lucide-react";

export function LoadingSkeleton() {
  return (
    <section aria-live="polite" className="mx-auto max-w-5xl pb-16">
      <div className="mb-6 flex items-center justify-center gap-3 rounded-2xl border border-[var(--border-glass)] bg-[rgba(155,232,245,0.12)] px-5 py-4 text-[var(--accent-aqua)]">
        <Loader2 className="h-5 w-5 animate-spin shrink-0" />
        <p className="text-sm sm:text-base font-semibold">
          Decoding the job description into plain English and building your learning roadmap...
        </p>
      </div>

      <div className="space-y-6 animate-pulse">
        <div className="glass-card p-6 sm:p-8">
          <div className="flex flex-wrap items-center gap-3 mb-4">
            <div className="h-7 w-56 rounded-lg bg-white/15" />
            <div className="h-6 w-24 rounded-full bg-white/10" />
            <div className="h-6 w-32 rounded-full bg-white/10" />
          </div>
          <div className="space-y-2.5 mt-4">
            <div className="h-4 w-full rounded bg-white/10" />
            <div className="h-4 w-11/12 rounded bg-white/10" />
            <div className="h-4 w-4/5 rounded bg-white/10" />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="glass-card p-6 space-y-3">
            <div className="h-6 w-40 rounded bg-white/15" />
            <div className="h-4 w-full rounded bg-white/10" />
            <div className="h-4 w-5/6 rounded bg-white/10" />
            <div className="h-4 w-4/6 rounded bg-white/10" />
          </div>
          <div className="glass-card p-6 space-y-3">
            <div className="h-6 w-44 rounded bg-white/15" />
            <div className="h-4 w-full rounded bg-white/10" />
            <div className="h-4 w-5/6 rounded bg-white/10" />
            <div className="h-4 w-3/4 rounded bg-white/10" />
          </div>
        </div>

        <div className="glass-card p-6 sm:p-8 space-y-4">
          <div className="flex items-center justify-between">
            <div className="h-6 w-52 rounded bg-white/15" />
            <div className="h-5 w-36 rounded bg-white/10" />
          </div>
          <div className="h-2.5 w-full rounded-full bg-white/10" />
          <div className="space-y-3 pt-2">
            <div className="h-14 w-full rounded-2xl bg-white/10" />
            <div className="h-14 w-full rounded-2xl bg-white/10" />
          </div>
        </div>
      </div>
    </section>
  );
}
