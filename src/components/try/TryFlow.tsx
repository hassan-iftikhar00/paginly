"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChatPanel } from "@/components/chat/ChatPanel";
import { FileIcon } from "@/components/chat/icons";
import type { PublicConfig } from "@/lib/public-config";
import { putFile } from "@/lib/put-file";

const MAX_BYTES = 5 * 1024 * 1024;
const STORE_KEY = "paginly-trial";

type Phase =
  | { name: "idle" }
  | { name: "uploading"; filename: string; step: "upload" | "read"; pct: number }
  | { name: "chat"; key: string; filename: string; config: PublicConfig };

type Saved = { key: string; filename: string; expiresAt: string };

function timeLeft(expiresAt: string, now: number): string {
  const ms = Date.parse(expiresAt) - now;
  if (ms <= 0) return "very soon";
  const hours = Math.ceil(ms / 3_600_000);
  if (ms < 3_600_000) return "less than an hour";
  return `about ${hours} ${hours === 1 ? "hour" : "hours"}`;
}

export function TryFlow() {
  const [phase, setPhase] = useState<Phase>({ name: "idle" });
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  // Set only in effects and handlers: reading the clock while rendering breaks prerendering.
  const [now, setNow] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const busyRef = useRef(false);
  const chatRef = useRef<HTMLElement>(null);

  const forget = useCallback(() => {
    try {
      localStorage.removeItem(STORE_KEY);
    } catch {
      /* storage blocked */
    }
  }, []);

  const loadConfig = useCallback(async (key: string): Promise<PublicConfig | null> => {
    const res = await fetch(`/api/config?key=${encodeURIComponent(key)}`).catch(() => null);
    if (!res || !res.ok) return null;
    return (await res.json()) as PublicConfig;
  }, []);

  // Come back to a trial that is still alive (page reload, accidental tab close).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      let saved: Saved | null = null;
      try {
        saved = JSON.parse(localStorage.getItem(STORE_KEY) ?? "null") as Saved | null;
      } catch {
        saved = null;
      }
      if (!saved || Date.parse(saved.expiresAt) <= Date.now()) {
        if (saved) forget();
        return;
      }
      const config = await loadConfig(saved.key);
      if (cancelled) return;
      if (!config) {
        forget();
        return;
      }
      setExpiresAt(saved.expiresAt);
      setNow(Date.now());
      setPhase({ name: "chat", key: saved.key, filename: saved.filename, config });
    })();
    return () => {
      cancelled = true;
    };
  }, [forget, loadConfig]);

  // On a phone the intro text pushes the chat below the fold, so bring it into view.
  useEffect(() => {
    if (phase.name === "chat") chatRef.current?.scrollIntoView({ block: "start" });
  }, [phase.name]);

  useEffect(() => {
    if (phase.name !== "chat") return;
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, [phase.name]);

  const start = useCallback(
    async (file: File) => {
      if (busyRef.current) return;
      setError(null);
      setNotice(null);

      if (!/\.pdf$/i.test(file.name) && file.type !== "application/pdf") {
        setError("That file is not a PDF. Please choose a PDF.");
        return;
      }
      if (file.size === 0) {
        setError("That file looks empty. Please choose another one.");
        return;
      }
      if (file.size > MAX_BYTES) {
        setError(`That file is ${(file.size / 1024 / 1024).toFixed(1)} MB. The limit is 5 MB.`);
        return;
      }

      busyRef.current = true;
      setPhase({ name: "uploading", filename: file.name, step: "upload", pct: 0 });
      try {
        const startRes = await fetch("/api/try/start", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ filename: file.name, size: file.size }),
        });
        const start = await startRes.json().catch(() => ({}));
        if (!startRes.ok) throw new Error(start.message ?? "Could not start the upload. Please try again.");

        try {
          await putFile(start.upload.url, file, (pct) =>
            setPhase({ name: "uploading", filename: file.name, step: "upload", pct }),
          );
        } catch {
          // The empty trial would just sit there until it expires, so remove it right away.
          void fetch("/api/try/delete", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ key: start.widgetKey }),
          });
          throw new Error("The upload did not finish. Check your connection and try again.");
        }

        setPhase({ name: "uploading", filename: file.name, step: "read", pct: 100 });
        const finishRes = await fetch("/api/try/finish", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ key: start.widgetKey, documentId: start.documentId }),
        });
        const finish = await finishRes.json().catch(() => ({}));
        if (!finishRes.ok) throw new Error(finish.message ?? "Something went wrong while reading this PDF.");

        const config = await loadConfig(start.widgetKey);
        if (!config) throw new Error("Your chat could not be opened. Please try again.");

        try {
          localStorage.setItem(
            STORE_KEY,
            JSON.stringify({ key: start.widgetKey, filename: start.filename, expiresAt: start.expiresAt } satisfies Saved),
          );
        } catch {
          /* storage blocked: the chat still works, it just will not survive a reload */
        }
        setExpiresAt(start.expiresAt);
        setNow(Date.now());
        setPhase({ name: "chat", key: start.widgetKey, filename: start.filename, config });
      } catch (e) {
        setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
        setPhase({ name: "idle" });
      } finally {
        busyRef.current = false;
        if (inputRef.current) inputRef.current.value = "";
      }
    },
    [loadConfig],
  );

  const reset = useCallback(
    async (key: string, message: string) => {
      forget();
      setExpiresAt(null);
      setPhase({ name: "idle" });
      setNotice(message);
      void fetch("/api/try/delete", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ key }),
      }).catch(() => {});
    },
    [forget],
  );

  if (phase.name === "chat") {
    return (
      <section ref={chatRef} className="mt-8 scroll-mt-4" aria-label="Chat with your PDF">
        <div className="mb-4 grid gap-3 rounded-2xl border border-line bg-white px-4 py-3 sm:flex sm:items-center sm:gap-4">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <FileIcon className="size-5 shrink-0 text-brand" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[15px] font-semibold">{phase.filename}</p>
              <p className="text-[13px] text-muted">
                {expiresAt ? `Deleted automatically in ${timeLeft(expiresAt, now)}.` : "Deleted automatically in 24 hours."}
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void reset(phase.key, "Your file and its data were deleted. You can try another PDF.")}
              className="min-h-10 rounded-full border border-line bg-white px-4 text-[14px] font-semibold text-ink transition-colors hover:bg-brand-mist"
            >
              Delete now
            </button>
            <button
              type="button"
              onClick={() => void reset(phase.key, "Your previous file was deleted. Choose a new PDF below.")}
              className="min-h-10 rounded-full bg-brand px-4 text-[14px] font-semibold text-white transition-colors hover:bg-brand-deep"
            >
              Try another PDF
            </button>
          </div>
        </div>
        <div className="h-[min(680px,calc(100dvh-14rem))] min-h-[480px] overflow-hidden rounded-3xl border border-line bg-white shadow-[0_24px_60px_-30px_rgba(8,63,59,0.35)]">
          <ChatPanel widgetKey={phase.key} config={phase.config} variant="page" />
        </div>
      </section>
    );
  }

  if (phase.name === "uploading") {
    return (
      <section className="mt-8 max-w-2xl rounded-3xl border border-line bg-white p-6 sm:p-8" aria-live="polite">
        <p className="truncate text-[15px] font-semibold">{phase.filename}</p>
        <ol className="mt-5 space-y-4">
          <Step state={phase.step === "upload" ? "active" : "done"} label="Uploading your file" detail={phase.step === "upload" ? `${phase.pct}%` : undefined} />
          <Step state={phase.step === "read" ? "active" : "waiting"} label="Reading the pages and getting ready to answer" />
        </ol>
        <div className="mt-6 h-2 overflow-hidden rounded-full bg-brand-soft" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={phase.step === "upload" ? phase.pct : 100} aria-label="Upload progress">
          <div
            className={`h-full rounded-full bg-brand transition-[width] duration-300 ${phase.step === "read" ? "animate-pulse" : ""}`}
            style={{ width: `${phase.step === "upload" ? phase.pct : 100}%` }}
          />
        </div>
        {phase.step === "read" && (
          <p className="mt-4 text-[14px] text-muted">A 30 page PDF can take around 15 seconds.</p>
        )}
      </section>
    );
  }

  return (
    <section className="mt-8 grid gap-6 lg:grid-cols-[1.35fr_1fr]">
      <div>
        <label
          htmlFor="pdf-input"
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            const f = e.dataTransfer.files?.[0];
            if (f) void start(f);
          }}
          className={`flex cursor-pointer flex-col items-center justify-center gap-3 rounded-3xl border-2 border-dashed px-6 py-14 text-center transition-colors focus-within:outline-3 focus-within:outline-offset-3 focus-within:outline-brand ${
            dragging ? "border-brand bg-brand-soft" : "border-brand/35 bg-white hover:border-brand hover:bg-white"
          }`}
        >
          <span className="grid size-14 place-items-center rounded-2xl bg-brand-soft text-brand">
            <FileIcon className="size-7" />
          </span>
          <span className="font-display text-[22px] font-semibold tracking-[-0.01em]">Choose a PDF</span>
          <span className="text-[15px] text-muted">or drop it here</span>
          <span className="mt-2 inline-flex min-h-12 items-center rounded-full bg-brand px-6 text-[16px] font-semibold text-white">
            Select file
          </span>
          <input
            id="pdf-input"
            ref={inputRef}
            type="file"
            accept="application/pdf,.pdf"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void start(f);
            }}
          />
        </label>
        <div aria-live="polite">
          {error && (
            <p role="alert" className="mt-4 rounded-xl bg-sun-soft px-4 py-3 text-[15px] leading-snug">
              {error}
            </p>
          )}
          {notice && !error && (
            <p className="mt-4 rounded-xl bg-brand-soft px-4 py-3 text-[15px] leading-snug text-brand-deep">{notice}</p>
          )}
        </div>
      </div>

      <aside className="rounded-3xl border border-line bg-white p-6">
        <h2 className="font-display text-[19px] font-semibold tracking-[-0.01em]">What to know</h2>
        <ul className="mt-4 space-y-3 text-[15px] leading-snug">
          <Rule title="One PDF" text="Up to 5 MB and 30 pages." />
          <Rule title="Text, not scans" text="The PDF needs selectable text. Photos of pages cannot be read." />
          <Rule title="Deleted in 24 hours" text="Your file is removed as soon as it is read. The searchable text goes after 24 hours, or when you press Delete now." />
          <Rule title="Daily limits" text="3 uploads and 20 questions per day for each visitor." />
        </ul>
      </aside>
    </section>
  );
}

function Rule({ title, text }: { title: string; text: string }) {
  return (
    <li>
      <span className="font-semibold text-ink">{title}.</span> <span className="text-muted">{text}</span>
    </li>
  );
}

function Step({ state, label, detail }: { state: "waiting" | "active" | "done"; label: string; detail?: string }) {
  return (
    <li className="flex items-center gap-3 text-[16px]">
      <span
        aria-hidden
        className={`grid size-6 shrink-0 place-items-center rounded-full text-[12px] font-bold ${
          state === "done" ? "bg-brand text-white" : state === "active" ? "border-2 border-brand text-brand" : "border-2 border-line text-muted"
        }`}
      >
        {state === "done" ? "✓" : ""}
      </span>
      <span className={state === "waiting" ? "text-muted" : "font-medium text-ink"}>{label}</span>
      {detail && <span className="ml-auto tabular-nums text-muted">{detail}</span>}
    </li>
  );
}
